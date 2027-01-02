import { NextResponse, type NextRequest } from "next/server";
import { parseAppUsage } from "@/lib/app-usage";
import { getAdmin } from "@/lib/supabase/admin";

/**
 * Usage reports from the desktop app. No cookies, and the IP address is never stored: only the
 * country our host works out from it. The app drops a report after 2xx or 400 and keeps it to
 * try again after anything else, so a database problem must not answer 2xx.
 */
export async function POST(req: NextRequest) {
  const usage = parseAppUsage(await req.text());
  if (!usage) return new NextResponse(null, { status: 400 });
  const admin = getAdmin();
  if (!admin) return new NextResponse(null, { status: 503 });
  const { error } = await admin.rpc("log_app_usage", {
    p_install: usage.install,
    p_version: usage.version,
    p_os: usage.os,
    p_country: req.headers.get("x-vercel-ip-country"),
    p_events: usage.events,
  });
  if (error) {
    console.error("log_app_usage failed:", error.message);
    return new NextResponse(null, { status: 503 });
  }
  return new NextResponse(null, { status: 204 });
}
