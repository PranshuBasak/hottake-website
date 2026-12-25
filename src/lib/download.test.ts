import { describe, expect, it } from "vitest";
import { detectOs, downloadHref, findPlatformFile, formatBytes, isPlatformFileId, parsePlatformDownloads, resolveDownload } from "./download";

describe("resolveDownload", () => {
  it("sends people to the release file", () => {
    const url = "https://x.supabase.co/storage/v1/object/public/releases/a.exe";
    expect(resolveDownload({ id: 1, url })).toBe(url);
  });
  it("falls back to the download page when there is no release", () => {
    expect(resolveDownload(null)).toBe("/download?error=unavailable");
  });
  it("refuses non-https URLs", () => {
    expect(resolveDownload({ id: 1, url: "javascript:alert(1)" })).toBe("/download?error=unavailable");
  });
});

describe("formatBytes", () => {
  it("formats megabytes", () => expect(formatBytes(12480255)).toBe("11.9 MB"));
});

describe("Mac and Linux files", () => {
  const file = (platform: string, arch: string, kind: string) => ({
    platform, arch, kind, file_name: `HotTake.${kind}`, url: `https://x.supabase.co/${platform}-${arch}.${kind}`, size_bytes: 1, sha256: "a",
  });
  const downloads = parsePlatformDownloads({
    version: "0.4.0",
    files: [file("mac", "aarch64", "app"), file("mac", "aarch64", "dmg"), file("mac", "x86_64", "dmg"), file("linux", "x86_64", "deb"), { ...file("linux", "arm", "deb"), url: "javascript:alert(1)" }, { platform: "mac" }],
  });
  it("drops incomplete entries and links that aren't https", () => expect(downloads?.files).toHaveLength(4));
  it("gives people the .dmg, not the updater's archive", () => {
    expect(findPlatformFile(downloads, "mac-apple")?.url).toBe("https://x.supabase.co/mac-aarch64.dmg");
    expect(findPlatformFile(downloads, "mac-intel")?.url).toBe("https://x.supabase.co/mac-x86_64.dmg");
    expect(findPlatformFile(downloads, "linux")?.kind).toBe("deb");
    expect(findPlatformFile(null, "linux")).toBeNull();
  });
  it("only accepts the names it knows", () => {
    expect(isPlatformFileId("mac-apple")).toBe(true);
    expect(isPlatformFileId("toString")).toBe(false);
  });
  it("refuses a feed that isn't one", () => {
    for (const bad of [null, "x", {}, { version: 1, files: [] }, { version: "1" }]) expect(parsePlatformDownloads(bad)).toBeNull();
  });
});

describe("detectOs", () => {
  const ua = {
    windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36",
    mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15",
    linux: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36",
  };
  it("tells the three systems apart", () => {
    for (const [os, s] of Object.entries(ua)) expect(detectOs(s)).toBe(os);
  });
  it("doesn't take phones or Chromebooks for a Mac or Linux PC", () => {
    expect(detectOs("Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/143.0 Mobile Safari/537.36")).toBe("windows");
    expect(detectOs("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Mobile Safari/604.1")).toBe("windows");
    expect(detectOs("Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) Chrome/143.0 Safari/537.36")).toBe("windows");
  });
  it("sends Mac and Linux visitors to their part of the download page", () => {
    expect(downloadHref("windows")).toBe("/api/download");
    expect(downloadHref("mac")).toBe("/download#mac");
    expect(downloadHref("linux")).toBe("/download#linux");
  });
});
