/* eslint-disable @typescript-eslint/no-require-imports */
/*
 * Copies the files that draw a study note from studybond-web, so the Notes
 * page here shows a note exactly as students see it.
 *
 *   npm run notes:sync
 *
 * It looks for the web repo next to this one, or at STUDYBOND_WEB_DIR.
 * Change the files in studybond-web, never the copies.
 */
const fs = require("fs");
const path = require("path");

const FILES = [
  "note-types.ts",
  "note-cards.ts",
  "note-blocks.tsx",
  "note-molecule.tsx",
  "note-parts.tsx",
  "note-card-body.tsx",
  "note-scroll-view.tsx",
  "note.module.css",
];

const web = process.env.STUDYBOND_WEB_DIR || path.resolve(__dirname, "../../studybond-web");
const from = path.join(web, "src/features/study/notes");
const to = path.resolve(__dirname, "../src/features/notes/reader");

if (!fs.existsSync(path.join(from, "note-types.ts"))) {
  console.error(`[notes:sync] No note reader at ${from}. Set STUDYBOND_WEB_DIR to the web repo.`);
  process.exit(1);
}

fs.mkdirSync(to, { recursive: true });
for (const file of FILES) {
  const header = `/* COPIED from studybond-web/src/features/study/notes/${file} by \`npm run notes:sync\`. Do not edit it here. */\n`;
  const text = fs.readFileSync(path.join(from, file), "utf8").replace(/\r\n/g, "\n");
  /* "use client" must stay the first line of a file that has it. */
  const directive = '"use client";\n';
  const copy = text.startsWith(directive) ? `${directive}${header}${text.slice(directive.length)}` : header + text;
  fs.writeFileSync(path.join(to, file), copy);
}
console.log(`[notes:sync] Copied ${FILES.length} files from ${from}`);
