"use client";
/* COPIED from studybond-web/src/features/study/notes/note-molecule.tsx by `npm run notes:sync`. Do not edit it here. */

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import type { NoteBlock } from "./note-types";
import { NoteText } from "./note-blocks";
import s from "./note.module.css";

/* A molecule drawn from its atoms (Chemistry notes: naming, isomers).
   The note gives each atom a grid place and a label; this draws the labels
   (digits as subscripts), the bonds between them (double and triple as
   parallel lines), and the count along the main chain. With tap, the
   student taps "Number the chain" and the carbons count up one by one,
   then the name appears; "Try the other end" shows the wrong count and why.
   The backend's note-content.ts checks every block before it gets here. */

type Molecule = Extract<NoteBlock, { type: "molecule" }>;
type Atom = Molecule["atoms"][number];

const UX = 54; // across, per grid step
const UY = 50; // down, per grid step
const FONT = 18;
const R = 10; // number circle

const INK = { chain: "#f0a24e", branch: "#7ea7dc", group: "#86c79b", plain: "#d4d4d8", h: "#8b8b94" } as const;
const BOND = "#71717a";
const BOND_LIT = "rgba(240, 162, 78, 0.75)";

function inkOf(atom: Atom) {
  if (atom.mark) return INK[atom.mark];
  return atom.t === "H" ? INK.h : INK.plain;
}

/** Half the width and height of a label, for trimming bonds and placing numbers. */
export function labelBox(t: string): { hw: number; hh: number } {
  let w = 0;
  for (const ch of t) w += /\d/.test(ch) ? 7.5 : /[A-Z]/.test(ch) ? 12 : ch === "(" || ch === ")" ? 6 : 9;
  return { hw: w / 2 + 3, hh: 12 };
}

/** How far from a label's centre, along (dx, dy), its box ends. */
function boxReach(box: { hw: number; hh: number }, dx: number, dy: number) {
  const tx = dx === 0 ? Infinity : box.hw / Math.abs(dx);
  const ty = dy === 0 ? Infinity : box.hh / Math.abs(dy);
  return Math.min(tx, ty);
}

const SIDES: Array<[number, number]> = [
  [0, 1], [0, -1], [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71], [1, 0], [-1, 0],
];

/**
 * Where an atom's number goes: below it if that side is clear, else the
 * first clear side away from its bonds and nearby atoms. dirs are the
 * directions (unit vectors) from this atom to what is around it.
 */
export function numberSide(dirs: Array<[number, number]>): [number, number] {
  const clearance = ([x, y]: [number, number]) =>
    dirs.length === 0 ? 180 : Math.min(...dirs.map(([a, b]) => (Math.acos(Math.max(-1, Math.min(1, x * a + y * b))) * 180) / Math.PI));
  const clear = SIDES.find((side) => clearance(side) >= 70);
  if (clear) return clear;
  return SIDES.reduce((best, side) => (clearance(side) > clearance(best) ? side : best));
}

function Label({ atom, x, y }: { atom: Atom; x: number; y: number }) {
  // "CH3" → C H ₃ : a run of digits is smaller and a little lower.
  const runs = atom.t.match(/\d+|[^\d]+/g) ?? [atom.t];
  return (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={inkOf(atom)} fontSize={FONT} className={s.molText}>
      {runs.map((run, i) => {
        const digits = /^\d/.test(run);
        // Runs take turns, so a letter run after the first follows digits.
        const dy = digits ? 5 : i > 0 ? -5 : 0;
        return (
          <tspan key={i} dy={dy || undefined} fontSize={digits ? FONT * 0.7 : undefined}>
            {run}
          </tspan>
        );
      })}
    </text>
  );
}

type Phase = "idle" | "counting" | "done" | "other";

export function MoleculeView({ block }: { block: Molecule }) {
  const still = useReducedMotion();
  const counted = !block.tap;
  const [phase, setPhase] = useState<Phase>(counted ? "done" : "idle");
  const [shown, setShown] = useState(counted ? (block.number?.length ?? 0) : 0);

  const total = block.number?.length ?? 0;

  // Count one carbon at a time, then show the name.
  useEffect(() => {
    if (phase !== "counting") return;
    const timer = window.setTimeout(
      () => (shown >= total ? setPhase("done") : setShown(shown + 1)),
      shown === 0 ? 150 : shown >= total ? 250 : 420,
    );
    return () => window.clearTimeout(timer);
  }, [phase, shown, total]);

  // Reduced motion: all the numbers at once.
  const startCount = () => {
    setShown(still ? total : 0);
    setPhase(still ? "done" : "counting");
  };

  const geo = useMemo(() => {
    const boxes = block.atoms.map((a) => labelBox(a.t));
    const pos = block.atoms.map((a) => [a.x * UX, a.y * UY] as [number, number]);

    // Directions from each atom to its bonds and its near neighbours.
    const dirs = pos.map(([x, y], i) =>
      pos
        .filter((_, j) => j !== i)
        .filter(([px, py]) => Math.hypot(px - x, py - y) <= 1.6 * UX)
        .map(([px, py]) => {
          const d = Math.hypot(px - x, py - y);
          return [(px - x) / d, (py - y) / d] as [number, number];
        }),
    );

    // A straight chain is counted in one tidy row under the drawing, each
    // number under its carbon, clear of any H drawn below. A bent chain
    // puts each number on a clear side of its own atom.
    const counted = [...new Set([...(block.number ?? []), ...(block.other ?? [])])];
    const straight = counted.length > 0 && counted.every((i) => block.atoms[i].y === block.atoms[counted[0]].y);
    let rulerY = 0;
    if (straight) {
      const xs = counted.map((i) => pos[i][0]);
      const lo = Math.min(...xs) - UX / 2, hi = Math.max(...xs) + UX / 2;
      rulerY = Math.max(...pos.map(([x, y], i) => (x >= lo && x <= hi ? y + boxes[i].hh : -Infinity))) + R + 5;
    }
    const spots = new Map<number, [number, number]>();
    for (const i of counted) {
      if (straight) {
        spots.set(i, [pos[i][0], rulerY]);
        continue;
      }
      const [dx, dy] = numberSide(dirs[i]);
      const reach = boxReach(boxes[i], dx, dy) + R + 3;
      spots.set(i, [pos[i][0] + dx * reach, pos[i][1] + dy * reach]);
    }

    // The drawing's edges: every label and every number, plus a margin.
    const edges = [
      ...pos.map(([x, y], i) => [x - boxes[i].hw, y - boxes[i].hh, x + boxes[i].hw, y + boxes[i].hh]),
      ...[...spots.values()].map(([x, y]) => [x - R, y - R, x + R, y + R]),
    ];
    const M = 10;
    const left = Math.min(...edges.map((e) => e[0])) - M, top = Math.min(...edges.map((e) => e[1])) - M;
    const width = Math.max(...edges.map((e) => e[2])) + M - left, height = Math.max(...edges.map((e) => e[3])) + M - top;

    const bonds = block.bonds.map(([a, b, order = 1]) => {
      const [x1, y1] = pos[a], [x2, y2] = pos[b];
      const d = Math.hypot(x2 - x1, y2 - y1);
      const ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      const r1 = boxReach(boxes[a], ux, uy) + 3, r2 = boxReach(boxes[b], ux, uy) + 3;
      return { a, b, order, x1: x1 + ux * r1, y1: y1 + uy * r1, x2: x2 - ux * r2, y2: y2 - uy * r2, nx: -uy, ny: ux };
    });
    return { pos, view: `${left} ${top} ${width} ${height}`, width, bonds, spot: (i: number) => spots.get(i) ?? pos[i] };
  }, [block]);

  const list = phase === "other" ? block.other ?? [] : block.number ?? [];
  const count = phase === "other" ? list.length : Math.min(shown, list.length);
  const lit = new Set<string>();
  for (let i = 1; i < count; i++) lit.add([list[i - 1], list[i]].sort((p, q) => p - q).join("-"));
  const wrong = phase === "other";

  return (
    <figure className={s.mol}>
      <svg
        viewBox={geo.view}
        width="100%"
        style={{ maxWidth: geo.width }}
        role="img"
        aria-label={block.alt}
      >
        {geo.bonds.map((bond, i) => {
          const key = [bond.a, bond.b].sort((p, q) => p - q).join("-");
          const colour = lit.has(key) && !wrong ? BOND_LIT : BOND;
          const offsets = bond.order === 3 ? [-4.5, 0, 4.5] : bond.order === 2 ? [-3, 3] : [0];
          return (
            <g key={i}>
              {offsets.map((o) => (
                <line
                  key={o}
                  x1={bond.x1 + bond.nx * o}
                  y1={bond.y1 + bond.ny * o}
                  x2={bond.x2 + bond.nx * o}
                  y2={bond.y2 + bond.ny * o}
                  stroke={colour}
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  style={{ transition: "stroke 0.3s ease" }}
                />
              ))}
            </g>
          );
        })}
        {block.atoms.map((atom, i) => (
          <Label key={i} atom={atom} x={geo.pos[i][0]} y={geo.pos[i][1]} />
        ))}
        <AnimatePresence>
          {list.slice(0, count).map((atomIndex, k) => {
            const [cx, cy] = geo.spot(atomIndex);
            return (
              <motion.g
                key={`${phase === "other" ? "o" : "n"}${k}`}
                initial={still ? false : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                style={{ transformOrigin: `${cx}px ${cy}px` }}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={R}
                  fill={wrong ? "rgba(248, 113, 113, 0.10)" : "rgba(224, 144, 64, 0.16)"}
                  stroke={wrong ? "rgba(248, 113, 113, 0.7)" : "rgba(224, 144, 64, 0.75)"}
                  strokeWidth={1.2}
                  strokeDasharray={wrong ? "3 2" : undefined}
                />
                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={12} fill={wrong ? "#fca5a5" : "#f0a24e"} className={s.molText}>
                  {k + 1}
                </text>
              </motion.g>
            );
          })}
        </AnimatePresence>
      </svg>

      {block.name && phase === "done" ? (
        <motion.p
          className={s.molName}
          initial={still ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {block.name}
        </motion.p>
      ) : null}
      {wrong && block.why ? <p className={s.molWhy}><NoteText text={block.why} /></p> : null}

      {block.number ? (
        <div className={s.molBtns}>
          {phase === "idle" ? (
            <button type="button" className={s.qbtn} onClick={startCount}>
              Number the chain
            </button>
          ) : null}
          {phase === "done" && block.other ? (
            <button type="button" className={s.molLink} onClick={() => setPhase("other")}>
              Why not from the other end?
            </button>
          ) : null}
          {phase === "other" ? (
            <button type="button" className={s.molLink} onClick={() => { setShown(total); setPhase("done"); }}>
              Back to the right way
            </button>
          ) : null}
        </div>
      ) : null}

      {block.caption ? <figcaption className={s.figCap}><NoteText text={block.caption} /></figcaption> : null}
    </figure>
  );
}
