import type { Metadata } from "next";
import { share } from "@/lib/share";
import Link from "next/link";
import { Suspense } from "react";
import { Apple, Check, Cpu, Download, HardDrive, Monitor, Terminal, Wifi } from "lucide-react";
import { CopyButton } from "@/components/interior/copy-button";
import { AsciiArt } from "@/components/site/ascii-art";
import { DownloadLink, DownloadOs, ForOs } from "@/components/site/download-link";
import { Reveal, SplitHeading } from "@/components/site/reveal";
import { ShaderBg } from "@/components/site/shader-bg";
import { findPlatformFile, formatBytes, type PlatformFile, type PlatformFileId } from "@/lib/download";
import { fallbackRelease, getLatestRelease, getPlatformDownloads } from "@/lib/releases";
import { JsonLd, breadcrumbLd, softwareLd } from "@/lib/seo";
import { gameCount } from "@/lib/site";
import { UnavailableNotice } from "./unavailable-notice";

export const metadata: Metadata = {
  title: "Download HotTake for Windows, Mac and Linux (free)",
  description: "Download HotTake free for Windows 10 and 11, Mac, and Ubuntu or Debian. File sizes, SHA-256 checksums and what to expect on first launch.",
  alternates: { canonical: "/download" },
  ...share({ path: "/download", title: "Download HotTake", description: `Free for Windows, Mac and Linux. One installer, ${gameCount} party games, phones as controllers.` }),
};

export default async function DownloadPage() {
  const [release, downloads] = await Promise.all([getLatestRelease(), getPlatformDownloads()]);
  const version = release?.version ?? fallbackRelease.version;
  const fileName = release?.file_name ?? fallbackRelease.file_name;
  const size = release ? formatBytes(release.size_bytes) : fallbackRelease.size_label;
  const notes = release?.notes?.trim();

  return (
    <>
      <JsonLd data={[softwareLd(), breadcrumbLd([{ name: "Home", path: "/" }, { name: "Download", path: "/download" }])]} />
      <section className="grain relative isolate overflow-hidden pt-36 pb-20">
        <ShaderBg variant="hero" />
        <div className="container-site relative grid items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="eyebrow mb-4">Free · Windows, Mac &amp; Linux</p>
            <SplitHeading as="h1" onScroll={false} className="text-5xl font-extrabold sm:text-7xl">
              Download HotTake.
            </SplitHeading>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              Get {gameCount} built-in games and a Tournament mode that plays them in rounds. Phones join through the browser.
            </p>
            <Suspense fallback={null}>
              <UnavailableNotice />
            </Suspense>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <DownloadLink
                label="download-page"
                className="inline-flex h-16 items-center gap-3 rounded-full bg-ember px-8 text-lg font-bold text-[#1a120d] shadow-[0_10px_40px_-10px_#ff6b4f] transition-[transform,background] hover:-translate-y-0.5 hover:bg-amber active:scale-[0.98]"
              >
                <Download className="size-5" aria-hidden /> Download for <DownloadOs />
              </DownloadLink>
              <div className="text-sm text-muted-foreground">
                <ForOs os="windows">
                  <p className="font-mono text-foreground">{fileName}</p>
                  <p>
                    v{version} · {size} · Windows 10 or 11, 64-bit
                  </p>
                </ForOs>
                <ForOs os="mac">
                  <p className="text-foreground">Apple silicon or Intel</p>
                  <p>Pick yours below · macOS 11 or newer</p>
                </ForOs>
                <ForOs os="linux">
                  <p className="text-foreground">Ubuntu and Debian</p>
                  <p>.deb package · 64-bit</p>
                </ForOs>
              </div>
            </div>
            <p className="mt-6 text-muted-foreground">
              All systems:{" "}
              <a href="/api/download" data-track="download_click" data-track-label="download-page:windows" className="text-amber underline underline-offset-4">Windows</a> ·{" "}
              <a href="#mac" className="text-amber underline underline-offset-4">Mac</a> ·{" "}
              <a href="#linux" className="text-amber underline underline-offset-4">Linux</a>
            </p>
          </div>
          <div className="relative hidden aspect-square overflow-hidden rounded-[2rem] border border-border bg-bg-0/50 lg:block" aria-hidden>
            <AsciiArt cover piece="synthwave-grid" size={11} className="absolute inset-0 overflow-hidden h-full w-full" />
          </div>
        </div>
      </section>

      <section className="container-site grid gap-10 py-16 lg:grid-cols-2">
        <Reveal className="min-w-0">
          <h2 className="text-3xl font-bold">First launch on Windows</h2>
          <ol className="mt-6 space-y-5">
            {[
              ["Run the installer", "Double-click the file you downloaded."],
              [
                "If Windows says “Windows protected your PC”",
                "Click More info, then Run anyway. HotTake isn't code-signed yet, so SmartScreen doesn't know it. The checksum below lets you confirm the file is the real one.",
              ],
              ["Allow network access", "When the firewall asks, click Allow so phones can reach the laptop."],
              ["Scan and play", "Phones on the same Wi-Fi scan the QR code. That's it."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ember/15 font-mono text-sm text-ember">{i + 1}</span>
                <div>
                  <h3 className="font-bold">{t}</h3>
                  <p className="mt-1 text-muted-foreground">{d}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link href="/how-to-play" className="mt-8 inline-block text-amber underline underline-offset-4">
            Full host guide →
          </Link>
        </Reveal>

        <Reveal className="min-w-0 space-y-5">
          {notes && (
            <div className="rounded-3xl border border-border bg-bg-1 p-6">
              <h2 className="text-lg font-bold">What’s new in v{version}</h2>
              <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{notes}</p>
            </div>
          )}
          <div className="rounded-3xl border border-border bg-bg-1 p-6">
            <h2 className="text-lg font-bold">Windows requirements</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {[
                { icon: Monitor, t: "Windows 10 or 11, 64-bit, with WebView2 (built into Windows 11)" },
                { icon: Cpu, t: "Any laptop from the last few years; WebGL for the 3D games" },
                { icon: HardDrive, t: "About 100 MB of disk space" },
                { icon: Wifi, t: "A Wi-Fi network the phones can join (or the laptop's hotspot)" },
              ].map((r) => (
                <li key={r.t} className="flex gap-3 text-muted-foreground">
                  <r.icon className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden /> {r.t}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl border border-border bg-bg-1 p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Check className="size-4 text-ok" aria-hidden /> Verify the Windows download
            </h2>
            {release ? (
              <>
                <p className="mt-2 text-sm text-muted-foreground">
                  In PowerShell: <code className="font-mono break-all text-foreground">Get-FileHash .\{fileName}</code>. It should print this SHA-256:
                </p>
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-bg-0 p-3">
                  <code className="min-w-0 flex-1 truncate font-mono text-xs">{release.sha256}</code>
                  <CopyButton value={release.sha256} label="Copy" />
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">The checksum appears here once the release is published.</p>
            )}
          </div>
        </Reveal>
      </section>

      <section className="container-site grid gap-10 py-16 lg:grid-cols-2" aria-label="Mac and Linux">
        <div id="mac" className="min-w-0 scroll-mt-28">
          <h2 className="flex items-center gap-3 text-3xl font-bold"><Apple className="size-7 text-amber" aria-hidden /> HotTake for Mac</h2>
          <p className="mt-3 text-muted-foreground">New in 0.4.0. Needs macOS 11 or newer. To see which Mac you have, open the Apple menu and choose About This Mac.</p>
          <div className="mt-6 space-y-4">
            <FileCard id="mac-apple" title="Apple silicon" detail="M1 or newer" file={findPlatformFile(downloads, "mac-apple")} version={downloads?.version} />
            <FileCard id="mac-intel" title="Intel" detail="Not yet tried on a real Intel Mac" file={findPlatformFile(downloads, "mac-intel")} version={downloads?.version} />
          </div>
          <Steps
            steps={[
              ["Install", "Open the .dmg and drag HotTake into Applications."],
              ["Allow it once", "HotTake isn't registered with Apple yet, so macOS blocks the first launch. Open System Settings › Privacy & Security, scroll down, and click Open Anyway next to HotTake."],
              ["Allow local network access", "macOS may ask whether HotTake can find devices on your network or accept connections. Click Allow, otherwise phones can't join."],
            ]}
          />
        </div>

        <div id="linux" className="min-w-0 scroll-mt-28">
          <h2 className="flex items-center gap-3 text-3xl font-bold"><Terminal className="size-7 text-amber" aria-hidden /> HotTake for Linux</h2>
          <p className="mt-3 text-muted-foreground">New in 0.4.0. For Ubuntu 22.04 or newer, Debian 12 or newer, and systems based on them, on a 64-bit Intel or AMD computer.</p>
          <div className="mt-6 space-y-4">
            <FileCard id="linux" title="Ubuntu and Debian" detail=".deb package" file={findPlatformFile(downloads, "linux")} version={downloads?.version} />
          </div>
          <Steps
            steps={[
              ["Install", "Open the .deb with your software installer, or run the command below in your Downloads folder.", `sudo apt install ./${findPlatformFile(downloads, "linux")?.file_name ?? "HotTake_amd64.deb"}`],
              ["Let phones in", "Only needed if the ufw firewall is on.", "sudo ufw allow 47801/tcp\nsudo ufw allow 47803/tcp\nsudo ufw allow 47810:47899/udp"],
              ["Scan and play", "Start HotTake from your apps. Phones on the same Wi-Fi scan the QR code."],
            ]}
          />
        </div>
      </section>
    </>
  );
}

function FileCard({ id, title, detail, file, version }: { id: PlatformFileId; title: string; detail: string; file: PlatformFile | null; version?: string }) {
  return (
    <div className="rounded-3xl border border-border bg-bg-1 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold">{title}</h3>
          <p className="text-sm text-muted-foreground">{detail}</p>
        </div>
        {file && (
          <a
            href={`/api/download?file=${id}`}
            data-track="download_click"
            data-track-label={`download-page:${id}`}
            aria-label={`Download HotTake for ${id === "linux" ? "Linux" : `Mac, ${title}`}`}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-ember px-6 font-bold text-[#1a120d] transition-colors hover:bg-amber"
          >
            <Download className="size-4" aria-hidden /> Download
          </a>
        )}
      </div>
      {file ? (
        <>
          <p className="mt-4 font-mono text-sm break-all">{file.file_name}</p>
          <p className="text-sm text-muted-foreground">v{version} · {formatBytes(file.size_bytes)}</p>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-bg-0 p-3">
            <span className="text-xs text-muted-foreground">SHA-256</span>
            <code className="min-w-0 flex-1 truncate font-mono text-xs">{file.sha256}</code>
            <CopyButton value={file.sha256} label="Copy" />
          </div>
        </>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">This download isn&apos;t available just now. Please try again in a few minutes.</p>
      )}
    </div>
  );
}

function Steps({ steps }: { steps: [title: string, text: string, command?: string][] }) {
  return (
    <ol className="mt-8 space-y-5">
      {steps.map(([title, text, command], i) => (
        <li key={title} className="flex gap-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ember/15 font-mono text-sm text-ember">{i + 1}</span>
          <div className="min-w-0">
            <h3 className="font-bold">{title}</h3>
            <p className="mt-1 text-muted-foreground">{text}</p>
            {command && <code className="mt-2 block overflow-x-auto rounded-xl border border-border bg-bg-0 p-3 font-mono text-xs whitespace-pre">{command}</code>}
          </div>
        </li>
      ))}
    </ol>
  );
}
