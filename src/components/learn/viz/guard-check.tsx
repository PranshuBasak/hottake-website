"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { decide, PRESETS, ROUTES, type Peer, type Request, type Route } from "@/lib/learn/viz/guard-check";
import { VizButton, VizFrame } from "./frame";

const HOSTS = ["127.0.0.1:47801", "localhost:47801", "192.168.1.20:47801", "evil.example:47801", "127.0.0.1:47802", "localhost:47802", "192.168.1.20:47802", "evil.example:47802", ""];

const selectCls = "w-full min-w-0 rounded-lg border border-border bg-bg-0 px-2 py-1.5 text-xs text-foreground outline-none focus:border-amber";

/** Build a request and watch which of the host core's guards lets it through, and why. */
export function GuardCheck() {
  const [presetId, setPresetId] = useState<string | null>(PRESETS[0].id);
  const [req, setReq] = useState<Request>(PRESETS[0].request);
  const reduce = useReducedMotion();
  const v = decide(req);
  const route = ROUTES.find((r) => r.id === req.route)!;
  const preset = PRESETS.find((p) => p.id === presetId);
  const set = (patch: Partial<Request>) => {
    setPresetId(null);
    setReq((r) => ({ ...r, ...patch }));
  };
  const originChoices = [null, `http://${req.host}`, "http://127.0.0.1:47802", "http://evil.example"];
  const ok = v.status === 200 || v.status === 101;
  const statusText = v.status === "refused" ? "connection refused" : v.status === 101 ? "101 Switching Protocols" : v.status === 200 ? "200 OK" : v.status === 403 ? "403 Forbidden" : "404 Not Found";
  const peerLabel = req.peer === "loopback" ? (req.cloudflare ? "cloudflared (this PC)" : "this computer") : "a phone on the Wi-Fi";

  return (
    <VizFrame
      title="Who gets through the host's guards?"
      caption={
        <>
          {preset && <span className="mb-1 block text-muted-foreground">{preset.story}</span>}
          <strong className={ok ? "text-ok" : "text-danger"}>{statusText}.</strong> {v.reason}
        </>
      }
      controls={
        <div className="flex w-full flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <VizButton
                key={p.id}
                active={presetId === p.id}
                onClick={() => {
                  setPresetId(p.id);
                  setReq(p.request);
                }}
              >
                {p.label}
              </VizButton>
            ))}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2 text-xs text-muted-foreground sm:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1">
              Route
              <select className={selectCls} value={req.route} onChange={(e) => set({ route: e.target.value as Route })}>
                {ROUTES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label} — {r.path}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              Comes from
              <select className={selectCls} value={req.peer} onChange={(e) => set({ peer: e.target.value as Peer })}>
                <option value="loopback">this computer (127.0.0.1)</option>
                <option value="lan">a phone on the Wi-Fi (192.168.1.9)</option>
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              Host header
              <select className={selectCls} value={req.host} onChange={(e) => set({ host: e.target.value })}>
                {(HOSTS.includes(req.host) ? HOSTS : [req.host, ...HOSTS]).map((h) => (
                  <option key={h} value={h}>
                    {h || "(none)"}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              Origin header
              <select className={selectCls} value={req.origin ?? ""} onChange={(e) => set({ origin: e.target.value || null })}>
                {originChoices.map((o, k) => (
                  <option key={k} value={o ?? ""}>
                    {o === null ? "(none)" : k === 1 ? `${o} (same as Host)` : o}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 sm:col-span-2">
              <input type="checkbox" checked={req.cloudflare} onChange={(e) => set({ cloudflare: e.target.checked })} className="accent-[var(--ember)]" />
              Came through the Cloudflare tunnel (cf-connecting-ip and cf-ray headers)
            </label>
          </div>
        </div>
      }
    >
      <svg viewBox="0 0 440 70" className="w-full" role="img" aria-labelledby="gc-t">
        <title id="gc-t">{`Request from ${peerLabel} to ${route.path} on port ${route.port}: ${statusText}`}</title>
        {[
          { x: 6, label: peerLabel, sub: req.peer === "loopback" ? "127.0.0.1" : "192.168.1.9" },
          { x: 152, label: `:${route.port}`, sub: route.path.length > 20 ? route.path.slice(0, 19) + "…" : route.path },
          { x: 298, label: statusText, sub: v.status === "refused" ? "never connects" : "response" },
        ].map((b, k) => (
          <g key={k}>
            <rect
              x={b.x}
              y={10}
              width={136}
              height={48}
              rx={10}
              fill="#221a17"
              stroke={k === 2 ? (ok ? "#5fd69a" : "#ff5c70") : "#3a2e29"}
              strokeWidth={k === 2 ? 2 : 1}
            />
            <text x={b.x + 68} y={31} textAnchor="middle" fill="#f6ece3" fontSize={11.5} fontWeight={700}>
              {b.label}
            </text>
            <text x={b.x + 68} y={47} textAnchor="middle" fill="#b5a396" fontSize={10}>
              {b.sub}
            </text>
          </g>
        ))}
        {[142, 288].map((x) => (
          <line key={x} x1={x} y1={34} x2={x + 10} y2={34} stroke="#5a4a42" strokeWidth={2} />
        ))}
        <motion.circle
          r={5}
          cy={34}
          fill={ok ? "#5fd69a" : "#ff5c70"}
          initial={false}
          animate={{ cx: ok ? 366 : v.status === "refused" ? 147 : 292 }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 18 }}
        />
      </svg>

      <pre className="mt-3 overflow-x-auto rounded-xl border border-border bg-bg-1 px-3.5 py-2.5 font-mono text-[0.78rem] leading-relaxed text-foreground">
        {`GET ${route.path} HTTP/1.1\nHost: ${req.host || "(missing)"}${req.origin !== null ? `\nOrigin: ${req.origin}` : ""}${req.cloudflare ? "\ncf-connecting-ip: 203.0.113.7\ncf-ray: 8f1…" : ""}${req.route.endsWith("ws") ? "\nUpgrade: websocket" : ""}`}
      </pre>

      <ol className="mt-3 space-y-1.5 text-sm">
        {v.checks.map((c, k) => (
          <li key={k} className={cn("flex items-start gap-2 rounded-lg px-2.5 py-1.5", c.pass ? "bg-ok/5" : "bg-danger/10")}>
            {c.pass ? <Check className="mt-0.5 size-4 shrink-0 text-ok" aria-label="passes" /> : <X className="mt-0.5 size-4 shrink-0 text-danger" aria-label="fails" />}
            <span className="min-w-0">
              <span className="text-foreground">{c.name}</span>
              <span className="block font-mono text-[0.75rem] break-all text-muted-foreground">{c.detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </VizFrame>
  );
}
