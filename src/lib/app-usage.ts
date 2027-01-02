import { z } from "zod";

/** Usage reports from the desktop app (host-core `usage.rs`), sent only by hosts who said yes. */

/** 50 events are about 8 KB. */
export const MAX_USAGE_BODY = 32_768;

const uuid = z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
/** Unix seconds: a laptop that was offline sends its events later. */
const at = z.number().int().min(0).max(4_102_444_800);

const usageSchema = z.object({
  install: uuid,
  version: z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}(-[a-z0-9.]{1,12})?$/),
  os: z.enum(["windows", "macos", "linux"]),
  events: z
    .array(
      z.discriminatedUnion("name", [
        z.object({ id: uuid, at, name: z.literal("open") }),
        z.object({
          id: uuid,
          at,
          name: z.literal("game"),
          game: z.string().regex(/^[a-z0-9-]{2,40}$/),
          players: z.number().int().min(0).max(8),
          seconds: z.number().int().min(0).max(86_400),
        }),
      ]),
    )
    .min(1)
    .max(50),
});
export type AppUsage = z.infer<typeof usageSchema>;

/** The report in a request body, with anything unexpected dropped; null if it isn't one. */
export function parseAppUsage(body: string): AppUsage | null {
  if (body.length > MAX_USAGE_BODY) return null;
  try {
    return usageSchema.safeParse(JSON.parse(body)).data ?? null;
  } catch {
    return null;
  }
}

export type PlayStat = { game_id: string; plays: number; seconds: number; players: number };
export type PlayRow = { game_id: string; name: string; known: boolean; plays: number; minutes: number; players: number };

/** Rows for the admin table. An app can be newer than the site, so a game may have no name here yet. */
export function playRows(rows: PlayStat[], names: Map<string, string>): PlayRow[] {
  return rows.map((r) => ({
    game_id: r.game_id,
    name: names.get(r.game_id) ?? r.game_id,
    known: names.has(r.game_id),
    plays: r.plays,
    minutes: Math.round(r.seconds / 60),
    players: r.players,
  }));
}
