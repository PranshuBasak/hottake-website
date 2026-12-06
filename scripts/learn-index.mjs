// Builds src/data/learn.json from src/content/learn/*.mdx: each module's meta, its ordered steps (ids = the
// GitHub slug of each <Step title>), and its check / quiz / task counts. Runs before dev and build, and fails
// loudly on authoring mistakes (duplicate step ids, content outside a Step, a Quiz that doesn't parse).
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import GithubSlugger, { slug as plainSlug } from "github-slugger";

const site = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(site, "src", "content", "learn");

/** The 45-hour core path from the course README. */
export const CORE = new Set([
  "00-orientation",
  "03-networking-fundamentals",
  "04-wire-protocol",
  "05-room-logic",
  "06-async-host-hub",
  "09-phone-controller",
  "11-game-sandbox-sdk",
  "12-making-games",
]);

/** Pulls `title="…"` (or `title='…'`) out of an opening <Step …> tag. */
function stepTitle(tag, file) {
  const m = tag.match(/title=(?:"([^"]*)"|'([^']*)'|\{"([^"]*)"\})/);
  if (!m) throw new Error(`${file}: <Step> without a title: ${tag.slice(0, 80)}`);
  return m[1] ?? m[2] ?? m[3];
}

/** Finds the `questions={[ … ]}` expression of <Quiz> by bracket matching and evaluates it. */
function quizQuestions(src, file) {
  const at = src.indexOf("<Quiz");
  if (at < 0) return [];
  const start = src.indexOf("questions={", at);
  if (start < 0) throw new Error(`${file}: <Quiz> without questions={…}`);
  let depth = 0;
  let i = start + "questions=".length;
  let inStr = null;
  for (; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      if (c === "\\") i++;
      else if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") inStr = c;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) break;
  }
  const expr = src.slice(start + "questions={".length, i);
  let qs;
  try {
    qs = Function(`return (${expr})`)();
  } catch (e) {
    throw new Error(`${file}: <Quiz questions> does not parse: ${e.message}`);
  }
  for (const [n, q] of qs.entries()) {
    const kind = q.type ?? "choice";
    if (!q.q || !q.explain) throw new Error(`${file}: quiz question ${n + 1} needs q and explain`);
    if (kind === "choice" && !(Number.isInteger(q.answer) && q.options?.[q.answer] !== undefined))
      throw new Error(`${file}: quiz question ${n + 1}: answer must index options`);
    if (kind === "multi" && !(Array.isArray(q.answer) && q.answer.every((a) => q.options?.[a] !== undefined)))
      throw new Error(`${file}: quiz question ${n + 1}: multi answer must index options`);
    if (kind === "input" && !(Array.isArray(q.answer) && q.answer.length)) throw new Error(`${file}: quiz question ${n + 1}: input answer must be a non-empty list`);
    if (kind === "order" && !(Array.isArray(q.items) && q.items.length > 1)) throw new Error(`${file}: quiz question ${n + 1}: order needs 2+ items`);
  }
  return qs;
}

const modules = existsSync(dir)
  ? readdirSync(dir)
      .filter((f) => f.endsWith(".mdx"))
      .map((file) => {
        const slug = file.replace(/\.mdx$/, "");
        const src = readFileSync(join(dir, file), "utf8");
        const m = src.match(/export const meta = (\{[\s\S]*?\});/);
        if (!m) throw new Error(`${file}: missing "export const meta = { … };"`);
        const meta = Function(`return (${m[1]})`)();
        for (const k of ["title", "description", "hours", "order"]) if (meta[k] === undefined) throw new Error(`${file}: meta.${k} missing`);

        const body = src.slice(m.index + m[0].length);
        const noCode = body.replace(/```[\s\S]*?```/g, "");
        const slugger = new GithubSlugger();
        const steps = [...noCode.matchAll(/<Step\b[^>]*>/g)].map((t) => {
          const title = stepTitle(t[0], file);
          const id = slugger.slug(title);
          if (id !== plainSlug(title)) throw new Error(`${file}: two steps are titled "${title}"`);
          return { id, title };
        });
        if (!steps.length) throw new Error(`${file}: no <Step> blocks`);
        const outside = noCode
          .replace(/<Step\b[\s\S]*?<\/Step>/g, "")
          .replace(/^export const [\s\S]*?;\s*$/gm, "")
          .replace(/^import .*$/gm, "")
          .trim();
        if (outside) throw new Error(`${file}: content outside a <Step>: "${outside.slice(0, 80)}"`);

        const tasks = [...noCode.matchAll(/<Task\s+id="([^"]+)"/g)].map((t) => t[1]);
        if (new Set(tasks).size !== tasks.length) throw new Error(`${file}: duplicate <Task id>`);
        return {
          slug,
          title: meta.title,
          description: meta.description,
          module: meta.module ?? null,
          hours: meta.hours,
          order: meta.order,
          core: CORE.has(slug),
          steps,
          checks: (noCode.match(/<Check\b/g) ?? []).length,
          quizCount: quizQuestions(noCode, file).length,
          tasks,
        };
      })
      .sort((a, b) => a.order - b.order)
  : [];

writeFileSync(join(site, "src", "data", "learn.json"), JSON.stringify(modules, null, 1) + "\n");
console.log(`learn index: ${modules.length} modules, ${modules.reduce((n, m) => n + m.steps.length, 0)} steps`);
