# /learn — the HotTake course as an interactive site

The 18-module course from the app repo (`docs/learn/*.md`) becomes a section of this site at `/learn`. The aim is
to stop it being a wall of text: short steps, learner-controlled visuals, real quizzes, saved progress.

## Constraints (from Pranshu, 2026-12-06)

- Free for anyone with the link. **Not** in the header, footer, home page, sitemap or docs search; `noindex` and
  disallowed in robots, like `/admin`.
- Progress is saved in the browser only (`localStorage`). No accounts, no server writes.
- Code stays code (static, highlighted by rehype-pretty-code). Quizzes become real interactive components.
- File references link to the private app repo: `https://github.com/PranshuBasak/hottake/blob/main/<path>`.
  Authors write `[room.rs](gh:crates/host-core/src/room.rs)`; `mdx-components.tsx` rewrites `gh:` links.
- Follow the state-machine lesson pattern (Byte Sized Algorithms / explorable explanations): concept → example →
  state 0 → state 1 → … with the diagram, the highlighted code and the text derived from one state object. Visuals
  are pure models + SVG renderers; the animation never computes the domain logic.

## Routes and files

| Path | What |
|---|---|
| `src/content/learn/<slug>.mdx` | One module each (slugs = the app repo's file names without `.md`), plus `decisions.mdx` |
| `scripts/learn-index.mjs` → `src/data/learn.json` | Meta + ordered step list (id, title) + quiz/check counts per module. Runs in `predev` / `prebuild` |
| `src/app/learn/layout.tsx` | Frame + `robots: noindex, nofollow` |
| `src/app/learn/page.tsx` | Course map: resume button, modules with progress, time plan, core path, export/import/reset progress |
| `src/app/learn/[slug]/page.tsx` | One module (prerendered from learn.json) |
| `src/lib/learn/*.ts` | Pure logic: progress store, quiz grading, index helpers, visual models. Unit-tested with vitest |
| `src/components/learn/*.tsx` | Lesson shell, Step, Check, Quiz, Task, Callout, visual primitives and the visuals |

## MDX authoring API

Every module file starts with

```mdx
export const meta = { title: "The wire protocol", description: "…", module: 4, hours: 4, order: 4 };
```

and its body is a sequence of `<Step title="…">` blocks. Nothing may sit outside a Step except `export`s.

```mdx
<Step title="Why binary at all?">
Prose, tables and ```code fences``` as normal Markdown.

<PacketBuilder />

<Check
  q="How many bytes is a type-2 input packet?"
  options={["8", "10", "12", "13"]}
  answer={1}
  explain="type (1) + seq (2) + buttons (1) + x (1) + y (1) + four counters (4) = 10."
/>
</Step>
```

- **`<Step title>`** — one screen of learning: at most ~250 words of prose plus code/visual. The step id is the
  GitHub slug of the title (must be unique in the module). Learners see one step at a time (← / → keys, buttons,
  progress bar); a toggle shows the whole module as one page for reading or presenting.
- **`<Check …>`** — a single question inside a step. Same props as one quiz question (below), plus no `id`
  needed (it is derived from step id + index).
- **`<Quiz questions={[…]} />`** — the module quiz, in its own final step titled "Quiz". Question objects:

  ```js
  { q: "text, `code` allowed", type: "choice", options: ["…"], answer: 2, explain: "…" }
  { q: "…", type: "multi", options: ["…"], answer: [0, 2], explain: "…" }       // select all that apply
  { q: "…", type: "input", answer: ["9", "nine"], placeholder: "a number", explain: "…" } // normalised: trim, lower case, spaces collapsed
  { q: "Put these in order", type: "order", items: ["first", "second", "third"], explain: "…" } // shown shuffled
  ```
  `type` defaults to `"choice"`. Inline `` `code` `` and `**bold**` in `q`, options and `explain` are rendered.
  Every question has an `explain`. Learners can retry; the best result is kept.
- **`<Task id="run-it">Run `npm run dev` and join from your phone.</Task>`** — an exercise with a "done" tick
  that is saved.
- **`<Callout kind="decision" | "tip" | "warn" title="…">`** — highlighted aside. `decision` boxes cite the D-number.
- Links: `/learn/<slug>` between modules, `/learn/decisions#d7-…` for decisions, `gh:<path>` for repo files, full
  URLs for external docs.

## Progress model (`localStorage["hottake-learn-v1"]`)

```ts
type Progress = {
  v: 1;
  modules: Record<string, {
    step?: string;            // last step shown
    seen: string[];           // step ids viewed
    answers: Record<string, { correct: boolean; value: unknown }>; // quiz/check id → last answer
    best?: number;            // best quiz score (0..1)
    tasks: string[];          // ticked task ids
    done?: boolean;           // reached the end of the module
    at: number;               // last update (ms)
  }>;
};
```

Read with `useSyncExternalStore` (server snapshot = empty progress) so hydration never mismatches; updates also
broadcast to other tabs via the `storage` event. Export downloads the JSON; import validates it with zod.

## Interactive visuals (first set)

Each is `src/lib/learn/viz/<name>.ts` (pure model, tested) + `src/components/learn/viz/<name>.tsx` (client, SVG +
`motion/react`, respects reduced motion, text equivalent in an `aria-live` caption, works at 360 px wide).
Shared primitives: `VizFrame` (title, body, caption, controls) and `StepControls` (back / next / play / reset,
keyboard when focused).

| Component | Teaches | Model source of truth |
|---|---|---|
| `<TapJourney />` | One tap's path phone → game, file + function per hop | ordered hop list from the course README |
| `<PacketBuilder />` | Bytes of type 2/3 packets and the shell frame; toggle buttons, move stick, tap counters | JS port of `codec.js` `encodeInput` |
| `<PressCounters />` | Why counters beat "pressed" flags: taps between ticks, packet loss, 255→0 wrap | `InputTracker.read` maths |
| `<RoomSim />` | Seats, key/code join, disconnect, 60 s hold, sweep, full-room eviction, leader, kick + rotation | JS port of `room.rs` |
| `<LossyLink />` | TCP head-of-line blocking vs unreliable unordered delivery under packet loss | deterministic seeded loss |
| `<RtcUpgrade />` | WebSocket join → WebRTC offer/answer → path `rtc` → ICE drop → WebSocket fallback → retry | state list from `net.js` / `phone.rs` |
| `<Backpressure />` | Bounded per-phone queue (512), a phone that stops reading gets cancelled; shell queue drops | `hub.rs` constants |
| `<GuardCheck />` | Build a request (peer, Host, Origin, Cloudflare header) and see which guard answers | JS port of `host_guard` / `is_games_host` |
| `<SandboxHandshake />` | iframe load → connect + MessagePort → hello → ready → ping/pong → watchdog | `game-frame.js` constants |
| `<FixedTimestep />` | Accumulator, steps per frame, interpolation alpha, 30/60/144 Hz, the 5-step cap | `_kit/loop.js` |

## Not in scope now

Accounts or server-side progress; editable code sandboxes; translations; visuals beyond the ten above (later).
