// dist/index.html に発表資料の一覧ページを生成する。
// YYYY-MM-DD/src/slides.md を持つディレクトリを新しい順に並べる。
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import { dirname, join } from "node:path";
import { findUp } from "find-up";

const root = dirname(
  await findUp("pnpm-workspace.yaml", { cwd: process.cwd() }),
);
const dist = join(root, "dist");

interface Talk {
  date: string;
  title: string;
  event: string;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function frontmatterTitle(md: string): string | undefined {
  const fm = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const line = fm?.[1].match(/^title:\s*(.+)$/m)?.[1].trim();
  return line?.replace(/^(['"])(.*)\1$/, "$2");
}

const talks: Talk[] = [];
for (const entry of await fs.readdir(root, { withFileTypes: true })) {
  if (!entry.isDirectory() || !/^\d{4}-\d{2}-\d{2}$/.test(entry.name)) continue;
  const slides = join(root, entry.name, "src", "slides.md");
  if (!existsSync(slides)) continue;

  const title =
    frontmatterTitle(await fs.readFile(slides, "utf8")) ?? entry.name;
  const readme = join(root, entry.name, "README.md");
  const event = existsSync(readme)
    ? ((await fs.readFile(readme, "utf8")).match(/^#\s+(.+)$/m)?.[1].trim() ??
      "")
    : "";
  // README の見出しがタイトルと同じなら重複表示しない
  const isDup = event.toLowerCase() === title.toLowerCase();
  talks.push({ date: entry.name, title, event: isDup ? "" : event });
}
talks.sort((a, b) => b.date.localeCompare(a.date));

const items = talks
  .map(
    (t) => `      <li>
        <a href="/${t.date}/">
          <time datetime="${t.date}">${t.date.replaceAll("-", ".")}</time>
          <span class="title">${escapeHtml(t.title)}</span>
          ${t.event ? `<span class="event">${escapeHtml(t.event)}</span>` : ""}
        </a>
      </li>`,
  )
  .join("\n");

const html = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Talks - hirotask</title>
  <meta name="description" content="hirotask の発表資料一覧">
  <style>
    :root { color-scheme: light dark; --bg: #fff; --fg: #111; --muted: #6b7280; --line: #e5e7eb; --hover: #f3f4f6; }
    @media (prefers-color-scheme: dark) { :root { --bg: #000; --fg: #f3f4f6; --muted: #9ca3af; --line: #1f2937; --hover: #111827; } }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--fg); font-family: system-ui, -apple-system, "Hiragino Sans", "Noto Sans JP", sans-serif; line-height: 1.6; }
    main { max-width: 48rem; margin: 0 auto; padding: 4rem 1.5rem; }
    header { margin-bottom: 2.5rem; }
    h1 { font-size: 1.75rem; margin: 0 0 .25rem; }
    header p { margin: 0; color: var(--muted); font-size: .9rem; }
    header a { color: inherit; }
    ul { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
    li a { display: grid; grid-template-columns: 6.5rem 1fr; gap: .15rem 1rem; padding: 1rem .5rem; border-bottom: 1px solid var(--line); color: inherit; text-decoration: none; }
    li a:hover { background: var(--hover); }
    time { color: var(--muted); font-variant-numeric: tabular-nums; font-size: .9rem; padding-top: .1rem; }
    .title { font-weight: 600; }
    .event { grid-column: 2; color: var(--muted); font-size: .85rem; }
    @media (max-width: 30rem) { li a { grid-template-columns: 1fr; } .event { grid-column: 1; } }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>Talks</h1>
      <p>hirotask の発表資料一覧 · <a href="https://hirotask.me/">hirotask.me</a></p>
    </header>
    <ul>
${items}
    </ul>
  </main>
</body>
</html>
`;

await fs.mkdir(dist, { recursive: true });
await fs.writeFile(join(dist, "index.html"), html);
console.log(`Generated dist/index.html with ${talks.length} talks`);
