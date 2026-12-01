// Copies the ascii-magic-art runtime and the few pieces the site uses into public/vendor/ascii-magic/
// (self-hosted, so no third-party script at runtime). Run: `npm run vendor:ascii`.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const site = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(site, "node_modules", "ascii-magic-art");
const out = join(site, "public", "vendor", "ascii-magic");
export const PIECES = ["pixel-fire", "sparks", "starburst", "starfield-warp", "fireworks", "plasma", "synthwave-grid", "lcd-handheld-game", "campfire"];

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "pieces"), { recursive: true });
for (const dir of ["runtime", "lib"]) cpSync(join(src, dir), join(out, dir), { recursive: true });
// The transition can unmount before a cold piece import resolves. Only the current player may start.
const runtime = join(out, "runtime", "ascii.js");
const player = readFileSync(runtime, "utf8");
writeFileSync(runtime, player
  .replace("async start() {\n    this.stop?.();", "async start() {\n    this.stop?.();\n    const attempt = Symbol();\n    this.attempt = attempt;")
  .replace("const mod = await import(`${BASE}pieces/${slug}.js`);", "$&\n      if (!this.isConnected || this.attempt !== attempt) return;")
  .replace("} catch (e) {\n      this.pre.textContent", "} catch (e) {\n      if (!this.isConnected || this.attempt !== attempt) return;\n      this.pre.textContent"));
for (const f of ["LICENSE", "NOTICE"]) cpSync(join(src, f), join(out, f));
for (const p of PIECES) cpSync(join(src, "pieces", `${p}.js`), join(out, "pieces", `${p}.js`));
console.log(`vendored ascii-magic runtime + ${PIECES.length} pieces`);
