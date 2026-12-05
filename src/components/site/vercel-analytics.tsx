"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { CONSENT_COOKIE, parseConsent } from "@/lib/consent";
import { useConsent } from "./consent";

/** Pages that never reach Vercel's statistics: the private admin area and one-time unsubscribe links. */
const PRIVATE = ["/admin", "/unsubscribe"];

/** Reads the consent cookie at send time, so a withdrawal mid-visit stops statistics at once. */
function consentedNow(): boolean {
  const raw = document.cookie.split("; ").find((c) => c.startsWith(`${CONSENT_COOKIE}=`))?.split("=")[1];
  return parseConsent(raw) === "all";
}

export function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  if (!consentedNow()) return null;
  const url = new URL(event.url);
  if (PRIVATE.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) return null;
  const keep = new URLSearchParams();
  for (const [k, v] of url.searchParams) if (k.startsWith("utm_")) keep.set(k, v);
  url.search = keep.toString();
  url.hash = "";
  return { ...event, url: url.toString() };
}

/**
 * Vercel Web Analytics (cookieless page-view statistics), loaded only after "Accept all", like our own
 * analytics. Query strings are dropped except campaign tags, so tokens and personal data never leave the page.
 */
export function VercelAnalytics() {
  const { consent } = useConsent();
  if (consent !== "all") return null;
  return <Analytics beforeSend={beforeSend} />;
}
