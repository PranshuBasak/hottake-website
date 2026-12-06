import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ghUrl, learnModules } from "./course";
import { missingVisuals, PLANNED } from "@/components/learn/viz";
import { slug } from "github-slugger";

const contentDir = join(__dirname, "..", "..", "content", "learn");
const files = readdirSync(contentDir).filter((f) => f.endsWith(".mdx"));
const sources = Object.fromEntries(files.map((f) => [f.replace(/\.mdx$/, ""), readFileSync(join(contentDir, f), "utf8").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "``")]));

describe("course content", () => {
  it("every lesson file is in the index (run scripts/learn-index.mjs after editing)", () => {
    expect(learnModules().map((m) => m.slug).sort()).toEqual(Object.keys(sources).sort());
  });

  it("every planned visual is built (no placeholders left)", () => {
    expect(missingVisuals()).toEqual([]);
  });

  it("lessons only use known components", () => {
    const known = new Set(["Step", "Check", "Quiz", "Task", "Callout", ...PLANNED]);
    for (const [name, src] of Object.entries(sources)) {
      const outsideStrings = src.replace(/"(?:[^"\\\n]|\\.)*"/g, '""');
      for (const m of outsideStrings.matchAll(/<([A-Z][A-Za-z]+)/g)) expect(known.has(m[1]), `${name}: <${m[1]}>`).toBe(true);
    }
  });

  it("links between lessons point at real modules and steps", () => {
    const steps = new Map(learnModules().map((m) => [m.slug, new Set(m.steps.map((s) => s.id))]));
    for (const [name, src] of Object.entries(sources)) {
      for (const m of src.matchAll(/\]\(\/learn\/([\w-]+)(?:#([\w-]+))?\)/g)) {
        expect(steps.has(m[1]), `${name}: /learn/${m[1]}`).toBe(true);
        if (m[2]) expect(steps.get(m[1])!.has(m[2]), `${name}: /learn/${m[1]}#${m[2]}`).toBe(true);
      }
    }
  });

  it("step titles slug the way the index says", () => {
    for (const m of learnModules()) for (const s of m.steps) expect(slug(s.title)).toBe(s.id);
  });
});

// The app repo sits next to the site in the dev checkout; skip the file check anywhere else (CI, Vercel).
const appRepo = join(__dirname, "..", "..", "..", "..");
describe.skipIf(!existsSync(join(appRepo, "crates", "host-core")))("gh: links", () => {
  it("point at files and folders that exist in the app repo", () => {
    for (const [name, src] of Object.entries(sources)) {
      for (const m of src.matchAll(/\(gh:([^)#\s]+)/g)) expect(existsSync(join(appRepo, m[1])), `${name}: gh:${m[1]}`).toBe(true);
    }
    expect(ghUrl("gh:web/shell")).toBe("https://github.com/PranshuBasak/hottake/tree/main/web/shell");
    expect(ghUrl("gh:web/shell/app.js")).toBe("https://github.com/PranshuBasak/hottake/blob/main/web/shell/app.js");
  });
});
