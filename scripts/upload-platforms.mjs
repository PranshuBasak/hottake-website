// Adds Mac and Linux files to a release that upload-release.mjs already published for Windows.
// Usage (from site/):  npm run upload:platforms -- 0.4.0 ../release/HotTake_0.4.0_amd64.deb ...
// Needs SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local (loaded by the npm script).
//
// Each file goes to releases/v<version>/. A file the updater can install (.deb, .AppImage, .app.tar.gz)
// must have its .sig next to it (npm run sign, in the main repo) and is added to the feed, latest.json.
// A .dmg is only for downloading by hand. releases/downloads.json lists every file with its size and
// SHA-256, for the download page. The feed goes up last, so it never points at a missing file.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "releases";
const LIMIT = 50 * 1024 * 1024; // per file, on the free Supabase plan

/** What a file is, from its name. `feed` is the updater's name for the platform; none means download only. */
const KINDS = [
  [/_amd64\.deb$/, { platform: "linux", arch: "x86_64", kind: "deb", feed: "linux-x86_64-deb" }],
  [/_amd64\.AppImage$/, { platform: "linux", arch: "x86_64", kind: "appimage", feed: "linux-x86_64-appimage" }],
  [/_aarch64\.app\.tar\.gz$/, { platform: "mac", arch: "aarch64", kind: "app", feed: "darwin-aarch64" }],
  [/_x64\.app\.tar\.gz$/, { platform: "mac", arch: "x86_64", kind: "app", feed: "darwin-x86_64" }],
  [/_aarch64\.dmg$/, { platform: "mac", arch: "aarch64", kind: "dmg" }],
  [/_x64\.dmg$/, { platform: "mac", arch: "x86_64", kind: "dmg" }],
];

function fail(msg) {
  console.error(`upload: ${msg}`);
  process.exit(1);
}

const [version, ...paths] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(version ?? "") || !paths.length) fail("give the version, then the files");
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) fail("set SUPABASE_URL and SUPABASE_SECRET_KEY in site/.env.local first");

// Check everything before anything leaves this PC.
const files = [];
for (const p of paths) {
  const path = resolve(p);
  const name = basename(path);
  const kind = KINDS.find(([re]) => re.test(name))?.[1];
  if (!kind) fail(`don't know what ${name} is`);
  if (!name.includes(`_${version}_`)) fail(`${name} is not a ${version} file`);
  const bytes = await readFile(path);
  if (bytes.length > LIMIT) fail(`${name} is ${(bytes.length / 1048576).toFixed(1)} MB; the limit is 50 MB a file`);
  if (kind.feed && !existsSync(`${path}.sig`)) fail(`${name} has no .sig next to it`);
  const signature = kind.feed ? (await readFile(`${path}.sig`, "utf8")).trim() : null;
  files.push({ ...kind, name, bytes, signature, sha256: createHash("sha256").update(bytes).digest("hex") });
}

const storage = createClient(url, key, { auth: { persistSession: false } }).storage.from(BUCKET);

async function readJson(name) {
  const { data, error } = await storage.download(name);
  return error ? null : JSON.parse(await data.text());
}
async function put(name, body, cacheControl) {
  // The bucket only allows installer types, so everything is sent as plain bytes.
  const { error } = await storage.upload(name, body, { contentType: "application/octet-stream", cacheControl, upsert: true });
  if (error) fail(`${name}: ${error.message}`);
}

const feed = await readJson("latest.json");
if (!feed) fail("could not read latest.json");
if (feed.version !== version) fail(`the feed is at ${feed.version}, not ${version}; publish Windows ${version} first`);

const old = await readJson("downloads.json");
const list = old?.version === version ? old.files : [];
for (const f of files) {
  const object = `v${version}/${f.name}`;
  console.log(`Uploading ${f.name} (${(f.bytes.length / 1048576).toFixed(1)} MB) …`);
  await put(object, f.bytes, "31536000");
  const publicUrl = storage.getPublicUrl(object).data.publicUrl;
  if (f.feed) feed.platforms[f.feed] = { signature: f.signature, url: publicUrl };
  const row = { platform: f.platform, arch: f.arch, kind: f.kind, file_name: f.name, url: publicUrl, size_bytes: f.bytes.length, sha256: f.sha256 };
  const at = list.findIndex((x) => x.file_name === f.name);
  if (at >= 0) list[at] = row;
  else list.push(row);
}
await put("downloads.json", JSON.stringify({ version, files: list }, null, 2), "60");
await put("latest.json", JSON.stringify(feed, null, 2), "60");
console.log(`v${version} now updates: ${Object.keys(feed.platforms).join(", ")}`);
