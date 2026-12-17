"use client";
/* COPIED from studybond-web/src/features/study/notes/note-blocks.tsx by `npm run notes:sync`. Do not edit it here. */

import { Fragment, useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { motion, useReducedMotion } from "framer-motion";

import type { NoteBlock } from "./note-types";
import { cn } from "@/lib/utils/cn";
import { MoleculeView } from "./note-molecule";
import s from "./note.module.css";

/* Satoshi has no Greek letters and few maths signs, so Ω, λ, μ, √ and ∝
   fell back to a font that drew them small and odd. They are drawn in the
   system font instead. */
const SYMBOLS = /([Ͱ-Ͽ∀-⋿])/g;

function Symbols({ text }: { text: string }) {
  const parts = text.split(SYMBOLS);
  return (
    <>
      {parts.map((part, i) => (i % 2 === 1 ? <span key={i} className={s.sym}>{part}</span> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}

/** Maths written between $ signs, drawn by KaTeX inside the line (a root bar over 49 × 2, real fractions).
    Between $$ signs it is a line of working on its own line, as on a board. */
function InlineMath({ latex, line }: { latex: string; line?: boolean }) {
  const html = useMemo(() => katex.renderToString(latex, { throwOnError: false, displayMode: !!line }), [latex, line]);
  // KaTeX's own output from a note file the team wrote.
  return <span className={line ? s.mathLine : s.mathIn} dangerouslySetInnerHTML={{ __html: html }} />;
}

const MATH = /(\$\$[^$]+\$\$|\$[^$]+\$)/g;

/** Plain text with $maths$ and $$lines of working$$ in it. */
function TextAndMath({ text }: { text: string }) {
  const parts = text.split(MATH);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Symbols key={i} text={part} />;
        const line = part.startsWith("$$");
        return <InlineMath key={i} latex={line ? part.slice(2, -2) : part.slice(1, -1)} line={line} />;
      })}
    </>
  );
}

/** Note text: plain, with **bold**, $maths$ and $$working$$ as the only mark-up. Numbers like 3 600 never break across lines. */
export function NoteText({ text }: { text: string }) {
  const kept = text
    .split(MATH)
    .map((part, k) => (k % 2 === 1 ? part : part.replace(/(\d) (?=\d{3}(?!\d))/g, "$1 ")))
    .join("");
  const parts = kept.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**")
          ? <b key={i}><TextAndMath text={part.slice(2, -2)} /></b>
          : <TextAndMath key={i} text={part} />,
      )}
    </>
  );
}

/** Appears a little after the one before it, as if being read out. Off for reduced motion. */
export function Reveal({ i = 0, children, className }: { i?: number; children: React.ReactNode; className?: string }) {
  const still = useReducedMotion();
  if (still) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut", delay: 0.1 + 0.25 * i }}
    >
      {children}
    </motion.div>
  );
}

function Formula({ latex }: { latex: string }) {
  const html = useMemo(() => katex.renderToString(latex, { throwOnError: false, displayMode: true }), [latex]);
  // KaTeX's own output from a note file the team wrote.
  return <div className={s.formula} dangerouslySetInnerHTML={{ __html: html }} />;
}

function Ladder({ block }: { block: Extract<NoteBlock, { type: "ladder" }> }) {
  const still = useReducedMotion();
  const max = Math.max(...block.bars.map((b) => b.value));
  return (
    <div className={s.ml} style={{ alignItems: "start" }}>
      <span className={s.mlK} style={{ paddingTop: 4 }}>{block.label}</span>
      <div
        className={s.ladder}
        role="img"
        aria-label={block.bars.map((b) => `${b.value} at ${b.label}`).join(", ")}
      >
        {block.bars.map((bar, i) => (
          <div key={i}>
            <motion.span
              className={s.ladderVal}
              initial={still ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 + 0.4 * i, duration: 0.3 }}
            >
              {bar.value}
            </motion.span>
            <motion.b
              style={{ height: Math.round((bar.value / max) * 110) }}
              initial={still ? false : { scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.3 + 0.4 * i, duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
            />
            <span className={s.ladderLabel}>{bar.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A string fixed at both ends in n loops: a faint outline and the string itself swinging. */
function loopPaths(n: number, y: number) {
  const W = 220, x0 = 60, a = 15;
  let up = `M${x0},${y}`, dn = `M${x0},${y}`, live = `M${x0},${y}`;
  for (let i = 0; i < n; i++) {
    const st = x0 + (W / n) * i, e = x0 + (W / n) * (i + 1), m = (st + e) / 2;
    up += ` Q${m},${y - 2 * a} ${e},${y}`;
    dn += ` Q${m},${y + 2 * a} ${e},${y}`;
    // next-door loops move opposite ways, as on a real string
    live += ` Q${m},${y + (i % 2 ? 2 : -2) * a} ${e},${y}`;
  }
  return (
    <>
      <path d={up} stroke="#e09040" strokeWidth="1.5" fill="none" opacity=".28" />
      <path d={dn} stroke="#e09040" strokeWidth="1.5" fill="none" opacity=".28" />
      <path className={s.swing} style={{ transformOrigin: `0 ${y}px` }} d={live} stroke="#e09040" strokeWidth="2.2" fill="none" />
      <circle cx={x0} cy={y} r="3.5" fill="#d4d4d8" />
      <circle cx={x0 + W} cy={y} r="3.5" fill="#d4d4d8" />
    </>
  );
}

function Loops({ rows }: { rows: Array<{ loops: number; side: string; caption: string }> }) {
  const h = 32 + 70 * rows.length;
  return (
    <svg
      viewBox={`0 0 340 ${h}`}
      width="100%"
      role="img"
      aria-label={rows.map((r) => `${r.side}: ${r.caption}`).join(". ")}
      style={{ marginTop: 6 }}
    >
      {rows.map((r, i) => {
        const y = 32 + 70 * i;
        return (
          <g key={i}>
            {loopPaths(r.loops, y)}
            <text x="0" y={y - 2} fill="#a1a1aa" fontSize="12">{r.side}</text>
            <text x="60" y={y + 34} fill="#d4d4d8" fontSize="12">{r.caption}</text>
          </g>
        );
      })}
    </svg>
  );
}

function StandingWave() {
  return (
    <svg
      viewBox="0 0 340 100"
      width="100%"
      role="img"
      aria-label="A string fixed at both ends swinging in one loop: a node at each end and an antinode in the middle. One loop is half a wave."
      style={{ margin: "2px 0" }}
    >
      {loopPaths(1, 46)}
      <text x="60" y="80" fill="#d4d4d8" fontSize="12" textAnchor="middle">node</text>
      <text x="280" y="80" fill="#d4d4d8" fontSize="12" textAnchor="middle">node</text>
      <text x="170" y="18" fill="#d4d4d8" fontSize="12" textAnchor="middle">antinode</text>
      <text x="170" y="97" fill="#a1a1aa" fontSize="12" textAnchor="middle">one loop = half a wave</text>
    </svg>
  );
}

/* ---------- Biology pictures ---------- */

/* Drawings come inside the note: the loader checked each one and stored it
   in the figure block (backend note-figures.ts), so there is nothing to
   fetch and a saved note keeps its drawings. They are put in the page (not
   in an <img>) so their labels use the note's own font. As a second guard,
   anything that could run is stripped again here. */
function safeSvg(svg: string | undefined): string | null {
  if (!svg) return null;
  const clean = svg
    .replace(/<\?xml[^>]*>/g, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "")
    .trim();
  return clean.startsWith("<svg") ? clean : null;
}

function Figure({ block }: { block: Extract<NoteBlock, { type: "figure" }> }) {
  const svg = useMemo(() => safeSvg(block.svg), [block.svg]);
  return (
    <figure className={s.fig}>
      {svg === null ? (
        <p className={cn(s.muted, s.small)}>{block.alt}</p>
      ) : (
        // Our own drawing, cleaned above.
        <div role="img" aria-label={block.alt} dangerouslySetInnerHTML={{ __html: svg }} />
      )}
      {block.caption ? <figcaption className={s.figCap}><NoteText text={block.caption} /></figcaption> : null}
    </figure>
  );
}

/* Superscript capitals (ᴬ, ᴴ) count as capitals, so Xᴴ goes before Xʰ. */
const capitals = (gene: string) => [...gene].filter((ch) => /[A-Z]/.test(ch) || (ch >= "ᴬ" && ch <= "ᵂ")).length;

/** One box of a Punnett square: the more dominant gamete first, and Y always last. */
export function crossBox(side: string, top: string): string {
  if (side === "Y") return top + side;
  if (top === "Y") return side + top;
  return capitals(top) > capitals(side) ? top + side : side + top;
}

/**
 * "Mother" → "mother" in the middle of a sentence. Only an ordinary word's
 * first letter is lowered: "F1 plant (Tt)" and "DNA" stay as written, so a
 * genotype is never changed.
 */
export function lowerFirst(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

function Punnett({ block }: { block: Extract<NoteBlock, { type: "punnett" }> }) {
  const still = useReducedMotion();
  const shade = new Set(block.shade ?? []);
  const cols = block.top.length;
  return (
    <div>
      <p className={s.punName}>
        {block.topName} across the top, {lowerFirst(block.sideName)} down the side
      </p>
      <div
        className={s.pun}
        style={{ gridTemplateColumns: `40px repeat(${cols}, minmax(0, 1fr))` }}
        role="table"
        aria-label={`Punnett square. ${block.topName}: ${block.top.join(", ")}. ${block.sideName}: ${block.side.join(", ")}.`}
      >
        <span aria-hidden />
        {block.top.map((g, j) => <span key={`t${j}`} className={s.punHead} role="columnheader"><Symbols text={g} /></span>)}
        {block.side.map((sg, r) => (
          <Fragment key={`r${r}`}>
            <span className={s.punHead} role="rowheader"><Symbols text={sg} /></span>
            {block.top.map((tg, j) => {
              const box = crossBox(sg, tg);
              return (
                <motion.span
                  key={`c${r}-${j}`}
                  role="cell"
                  className={cn(s.punCell, shade.has(box) && s.punShade)}
                  initial={still ? false : { opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.25 + 0.2 * (r * cols + j), duration: 0.3 }}
                >
                  <Symbols text={box} />
                </motion.span>
              );
            })}
          </Fragment>
        ))}
      </div>
      {block.caption ? <p className={s.figCap}><NoteText text={block.caption} /></p> : null}
    </div>
  );
}

function DownArrow() {
  return (
    <svg width="14" height="20" viewBox="0 0 14 20" aria-hidden>
      <path d="M7 2v14M2 11l5 6 5-6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RightArrow() {
  return (
    <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden>
      <path d="M2 6h11M9 2l4 4-4 4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * A long chain of short steps (a blood route) reads as a wrapping row of
 * chips, about two to a row; the rest stack, one step under another.
 */
export function flowAsChips(steps: string[]): boolean {
  const lengths = steps.map((step) => step.replace(/\*\*/g, "").length);
  const average = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  return steps.length >= 5 && lengths.every((n) => n <= 28) && average <= 18;
}

function Flow({ block, i }: { block: Extract<NoteBlock, { type: "flow" }>; i: number }) {
  const still = useReducedMotion();
  const at = (k: number) => (still ? {} : {
    initial: { opacity: 0, y: -4 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: 0.1 + 0.25 * i + 0.3 * k, duration: 0.3 },
  });
  return (
    <div>
      {block.label ? <p className={cn(s.mlK, s.small)} style={{ marginBottom: 6 }}>{block.label}</p> : null}
      {flowAsChips(block.steps) ? (
        <div className={s.flowRow} role="list" aria-label={block.steps.join(", then ")}>
          {block.steps.map((step, k) => (
            <motion.span key={k} role="listitem" className={s.flowUnit} {...at(k * 0.6)}>
              <span className={s.flowChip}><NoteText text={step} /></span>
              {k < block.steps.length - 1 ? <span className={s.flowSide} aria-hidden><RightArrow /></span> : null}
            </motion.span>
          ))}
        </div>
      ) : (
        <div className={s.flow} role="list" aria-label={block.steps.join(", then ")}>
          {block.steps.map((step, k) => (
            <Fragment key={k}>
              {k > 0 ? <motion.span className={s.flowArrow} aria-hidden {...at(k - 0.5)}><DownArrow /></motion.span> : null}
              <motion.div role="listitem" className={s.flowStep} {...at(k)}><NoteText text={step} /></motion.div>
            </Fragment>
          ))}
        </div>
      )}
      {block.loop ? (
        <motion.p className={cn(s.flowBack, flowAsChips(block.steps) && s.flowBackLeft)} {...at(block.steps.length * (flowAsChips(block.steps) ? 0.6 : 1))}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
            <path d="M13 8a5 5 0 1 1-1.5-3.6M13 2v3h-3" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          and back to {lowerFirst(block.steps[0].replace(/\*\*/g, ""))}
        </motion.p>
      ) : null}
      {block.caption ? <p className={s.figCap}><NoteText text={block.caption} /></p> : null}
    </div>
  );
}

export function NoteBlockView({ block, i = 0 }: { block: NoteBlock; i?: number }) {
  switch (block.type) {
    case "text":
      return (
        <Reveal i={i}>
          <p className={cn(block.muted && cn(s.muted, s.small), block.rule && s.rule)}>
            <NoteText text={block.text} />
          </p>
        </Reveal>
      );
    case "step":
      return (
        <Reveal i={i} className={s.ml}>
          <span className={s.mlK}>{block.label}</span>
          <span className={s.mlV}>
            <NoteText text={block.value} />
            {block.why ? <span className={s.mlW}><NoteText text={block.why} /></span> : null}
          </span>
        </Reveal>
      );
    case "formula":
      return <Reveal i={i}><Formula latex={block.latex} /></Reveal>;
    case "ladder":
      return <Ladder block={block} />;
    case "loops":
      return <Loops rows={block.rows} />;
    case "standingWave":
      return <StandingWave />;
    case "figure":
      return <Reveal i={i}><Figure block={block} /></Reveal>;
    case "punnett":
      return <Punnett block={block} />;
    case "flow":
      return <Flow block={block} i={i} />;
    case "molecule":
      return <Reveal i={i}><MoleculeView block={block} /></Reveal>;
    case "examples":
      return (
        <Reveal i={i} className={s.egs}>
          {block.label ? <p className={s.egsLabel}>{block.label}</p> : null}
          <ul className={s.egsList}>
            {block.items.map((item, k) => (
              <li key={k}><NoteText text={item} /></li>
            ))}
          </ul>
        </Reveal>
      );
    case "split":
      return null;
    default:
      // A part this version does not know yet (a newer note): skip it.
      return null;
  }
}

export function NoteBlocks({ blocks }: { blocks: NoteBlock[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {blocks.map((block, i) => <NoteBlockView key={i} block={block} i={i} />)}
    </div>
  );
}
