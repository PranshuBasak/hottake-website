"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { detectOs, downloadHref, type VisitorOs } from "@/lib/download";

const NAMES: Record<VisitorOs, string> = { windows: "Windows", mac: "Mac", linux: "Linux" };
const never = () => () => {};

/** The visitor's system. The server doesn't know it, so the first paint says Windows. */
function useOs(): VisitorOs {
  return useSyncExternalStore(never, () => detectOs(navigator.userAgent), () => "windows" as const);
}

export function DownloadOs() {
  return NAMES[useOs()];
}

/** Shows its children only to visitors on that system. */
export function ForOs({ os, children }: { os: VisitorOs; children: ReactNode }) {
  return useOs() === os ? children : null;
}

/** A download button: the installer itself on Windows, the right part of the download page on Mac and Linux. */
export function DownloadLink({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const os = useOs();
  return (
    <a
      href={downloadHref(os)}
      data-track={os === "windows" ? "download_click" : "cta_click"}
      data-track-label={os === "windows" ? label : `${label}:${os}`}
      className={className}
    >
      {children}
    </a>
  );
}
