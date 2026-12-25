import { NextResponse, userAgent, type NextRequest } from "next/server";
import { CONSENT_COOKIE, VISITOR_COOKIE, parseConsent } from "@/lib/consent";
import { DOWNLOAD_FALLBACK, findPlatformFile, isPlatformFileId, resolveDownload } from "@/lib/download";
import { getLatestRelease, getPlatformDownloads } from "@/lib/releases";
import { getAdmin } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/track";

/** Logs the download (anonymously unless the visitor consented), then redirects to the installer: Windows, or the Mac or Linux one in `?file=`. */
export async function GET(req: NextRequest) {
  const release = await getLatestRelease();
  const file = req.nextUrl.searchParams.get("file");
  let target = resolveDownload(release);
  let releaseId = release?.id ?? null;
  if (file !== null) {
    const downloads = isPlatformFileId(file) ? await getPlatformDownloads() : null;
    target = (isPlatformFileId(file) && findPlatformFile(downloads, file)?.url) || DOWNLOAD_FALLBACK;
    if (downloads?.version !== release?.version) releaseId = null; // Mac and Linux may be a version behind
  }
  if (target === DOWNLOAD_FALLBACK) return NextResponse.redirect(new URL(target, req.url), 302);

  const consented = parseConsent(req.cookies.get(CONSENT_COOKIE)?.value) === "all";
  const admin = getAdmin();
  if (admin && !userAgent(req).isBot) {
    const country = req.headers.get("x-vercel-ip-country");
    const { error } = await admin.rpc("log_download", {
      p_release_id: releaseId,
      p_visitor_id: consented ? (req.cookies.get(VISITOR_COOKIE)?.value ?? null) : null,
      p_ip: consented ? clientIp(req.headers.get("x-forwarded-for"), req.headers.get("x-real-ip")) : null,
      p_country: country ?? null,
      p_referrer: consented ? (req.headers.get("referer") ?? null) : null,
    });
    if (error) console.error("log_download failed:", error.message);
  }
  return NextResponse.redirect(target, 302);
}
