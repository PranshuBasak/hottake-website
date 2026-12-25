export type ReleaseRow = {
  id: number;
  version: string;
  file_name: string;
  url: string;
  size_bytes: number;
  sha256: string;
  notes: string | null;
  published_at: string;
};

export const DOWNLOAD_FALLBACK = "/download?error=unavailable";

/** Where `/api/download` sends the visitor. Only https file URLs are allowed. */
export function resolveDownload(release: Pick<ReleaseRow, "id" | "url"> | null): string {
  if (!release) return DOWNLOAD_FALLBACK;
  try {
    const u = new URL(release.url);
    return u.protocol === "https:" ? u.toString() : DOWNLOAD_FALLBACK;
  } catch {
    return DOWNLOAD_FALLBACK;
  }
}

export function formatBytes(n: number): string {
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Mac and Linux files of a release, from `releases/downloads.json` (written by scripts/upload-platforms.mjs). */
export type PlatformFile = { platform: string; arch: string; kind: string; file_name: string; url: string; size_bytes: number; sha256: string };
export type PlatformDownloads = { version: string; files: PlatformFile[] };

/** The `?file=` names `/api/download` accepts, and which file each one is. Without one it serves Windows. */
export const PLATFORM_FILES = {
  "mac-apple": { platform: "mac", arch: "aarch64", kind: "dmg" },
  "mac-intel": { platform: "mac", arch: "x86_64", kind: "dmg" },
  linux: { platform: "linux", arch: "x86_64", kind: "deb" },
} as const;
export type PlatformFileId = keyof typeof PLATFORM_FILES;

export function isPlatformFileId(id: string): id is PlatformFileId {
  return Object.hasOwn(PLATFORM_FILES, id);
}

export function findPlatformFile(downloads: PlatformDownloads | null, id: PlatformFileId): PlatformFile | null {
  const want = PLATFORM_FILES[id];
  return downloads?.files.find((f) => f.platform === want.platform && f.arch === want.arch && f.kind === want.kind) ?? null;
}

/** Reads downloads.json, dropping anything that isn't a complete entry with an https link. */
export function parsePlatformDownloads(json: unknown): PlatformDownloads | null {
  if (typeof json !== "object" || json === null) return null;
  const { version, files } = json as { version?: unknown; files?: unknown };
  if (typeof version !== "string" || !Array.isArray(files)) return null;
  const good = files.filter(
    (f): f is PlatformFile =>
      typeof f === "object" && f !== null &&
      ["platform", "arch", "kind", "file_name", "url", "sha256"].every((k) => typeof f[k] === "string") &&
      typeof f.size_bytes === "number" &&
      f.url.startsWith("https://"),
  );
  return { version, files: good };
}

export type VisitorOs = "windows" | "mac" | "linux";

/** The visitor's desktop system. Phones count as Windows, the default button. */
export function detectOs(userAgent: string): VisitorOs {
  if (/android|iphone|ipod|ipad/i.test(userAgent)) return "windows";
  if (/mac os x|macintosh/i.test(userAgent)) return "mac";
  if (/linux|x11/i.test(userAgent) && !/cros/i.test(userAgent)) return "linux";
  return "windows";
}

/** Where a download button goes. A browser can't tell which kind of Mac it runs on, so Mac and Linux visitors choose on the page. */
export function downloadHref(os: VisitorOs): string {
  return os === "windows" ? "/api/download" : `/download#${os}`;
}
