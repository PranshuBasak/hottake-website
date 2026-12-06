import { describe, expect, it } from "vitest";
import { retryDelay, rtcStates, ICE_GATHER_TIMEOUT_MS, RTC_RETRY_DELAYS_MS } from "./rtc-upgrade";

describe("rtc upgrade (net.js, rtc-retry.js, phone.rs, rtc.rs)", () => {
  it("retry delays follow rtc-retry.js and stay at 20 s", () => {
    expect(RTC_RETRY_DELAYS_MS).toEqual([1000, 2000, 5000, 10000, 20000]);
    expect([0, 1, 2, 3, 4, 5, 9].map(retryDelay)).toEqual([1000, 2000, 5000, 10000, 20000, 20000, 20000]);
  });

  it("no input before the welcome; WebSocket until the channel opens; then rtc", () => {
    const s = rtcStates({ online: false, blockUdp: false });
    const welcome = s.findIndex((x) => x.label === "welcome");
    expect(s.slice(0, welcome).every((x) => x.phonePath === "none")).toBe(true);
    const open = s.findIndex((x) => x.label === "Channel open");
    expect(s.slice(welcome, open).every((x) => x.phonePath === "ws")).toBe(true);
    expect(s[open].phonePath).toBe("rtc");
    expect(s[open].hostPath).toBe("WebRtc");
  });

  it("a dropped link falls back to the WebSocket at once on both sides, then recovers", () => {
    const s = rtcStates({ online: false, blockUdp: false });
    const drop = s.find((x) => x.label.startsWith("Wi-Fi hiccup"))!;
    expect(drop.phonePath).toBe("ws");
    expect(drop.hostPath).toBe("WebSocket");
    expect(s.at(-1)!.phonePath).toBe("rtc");
  });

  it("online: the welcome carries ICE servers and the phone gathers for up to 3 s", () => {
    const lan = rtcStates({ online: false, blockUdp: false });
    const net = rtcStates({ online: true, blockUdp: false });
    expect(lan.find((x) => x.label === "welcome")!.detail).not.toMatch(/iceServers/);
    expect(net.find((x) => x.label === "welcome")!.detail).toMatch(/iceServers/);
    const gap = (s: typeof lan) => s.find((x) => x.label === "Phone makes an offer")!.t - s.find((x) => x.label === "welcome")!.t;
    expect(gap(lan)).toBe(ICE_GATHER_TIMEOUT_MS.lan);
    expect(gap(net)).toBe(ICE_GATHER_TIMEOUT_MS.online);
  });

  it("blocked UDP never reaches rtc and ends on the WebSocket fallback, retrying 1, 2, 5 s", () => {
    const s = rtcStates({ online: true, blockUdp: true });
    expect(s.every((x) => x.phonePath !== "rtc")).toBe(true);
    expect(s.at(-1)!.label).toBe("WebSocket fallback");
    expect(s.filter((x) => x.label.startsWith("Retry")).map((x) => x.label)).toEqual(["Retry 1 after 1 s", "Retry 2 after 2 s", "Retry 3 after 5 s"]);
  });

  it("times never go backwards", () => {
    for (const online of [false, true])
      for (const blockUdp of [false, true]) {
        const s = rtcStates({ online, blockUdp });
        for (let i = 1; i < s.length; i++) expect(s[i].t).toBeGreaterThanOrEqual(s[i - 1].t);
      }
  });
});
