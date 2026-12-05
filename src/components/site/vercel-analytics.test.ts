// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { beforeSend } from "./vercel-analytics";

const view = (url: string) => beforeSend({ type: "pageview", url });
const setConsent = (v: string) => (document.cookie = `ht_consent=${v}; path=/`);

afterEach(() => (document.cookie = "ht_consent=; max-age=0; path=/"));

describe("Vercel Analytics filter", () => {
  it("sends nothing without analytics consent", () => {
    expect(view("https://hotake.pranshubasak.site/games")).toBeNull();
    setConsent("essential");
    expect(view("https://hotake.pranshubasak.site/games")).toBeNull();
  });

  it("never sends the admin area or unsubscribe links", () => {
    setConsent("all");
    expect(view("https://hotake.pranshubasak.site/admin")).toBeNull();
    expect(view("https://hotake.pranshubasak.site/admin/comments?q=x")).toBeNull();
    expect(view("https://hotake.pranshubasak.site/unsubscribe?token=0f8e7c3a-1111-2222-3333-444455556666")).toBeNull();
  });

  it("strips query strings and hashes but keeps campaign tags", () => {
    setConsent("all");
    expect(view("https://hotake.pranshubasak.site/games?q=golf&utm_source=reddit#top")?.url).toBe(
      "https://hotake.pranshubasak.site/games?utm_source=reddit",
    );
    expect(view("https://hotake.pranshubasak.site/administrator")?.url).toBe("https://hotake.pranshubasak.site/administrator");
  });
});
