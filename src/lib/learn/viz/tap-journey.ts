// One Jump tap, hop by hop, from the phone to the game's next fixed step. Each hop names the file and function
// that handles it and shows the data as it looks at that moment. Pure data; the component only draws it.

export const LANES = ["Phone", "Host core (Rust)", "Host screen", "Game iframe"] as const;
export type Lane = 0 | 1 | 2 | 3;

export type Hop = {
  lane: Lane;
  title: string;
  file: string;
  fn: string;
  what: string;
  /** What the input looks like here: bytes, or a short JS/Rust value. */
  data: { label: string; value: string };
};

// seq 300 (0x012c), Jump (button 0) held and its counter stepped from 6 to 7, stick neutral.
export const HOPS: Hop[] = [
  {
    lane: 0,
    title: "Finger down on Jump",
    file: "web/controller/pad.js",
    fn: "PadState.press(0)",
    what: "The pad sets bit 0 of the held-buttons byte and steps button 0's press counter. The counter is the key to never losing a tap.",
    data: { label: "pad state", value: "buttons = 0b0001   presses = [7, 0, 0, 0]" },
  },
  {
    lane: 0,
    title: "The 16 ms send loop packs it",
    file: "web/shared/codec.js",
    fn: "encodeInput()",
    what: "Every 16 ms while a control is active, the phone encodes its whole pad state into a fixed 10-byte packet.",
    data: { label: "10 bytes", value: "02  2C 01  01  00  00  07 00 00 00" },
  },
  {
    lane: 0,
    title: "Fastest open path",
    file: "web/controller/net.js",
    fn: "Connection.sendPacket()",
    what: "If the WebRTC data channel is open the packet goes there (unordered, no retransmits). Otherwise it goes over the WebSocket.",
    data: { label: "path", value: 'dc.readyState === "open" ? dataChannel : webSocket' },
  },
  {
    lane: 1,
    title: "Rust checks the packet",
    file: "crates/host-core/src/protocol.rs",
    fn: "classify()",
    what: "First byte 2 and exactly 10 bytes: it's a valid input packet. Wrong type or length would be counted as invalid and dropped.",
    data: { label: "Rust value", value: "Packet::Input(InputPacket { seq: 300, buttons: 1, presses: [7,0,0,0], .. })" },
  },
  {
    lane: 1,
    title: "The hub adds the seat",
    file: "crates/host-core/src/hub.rs",
    fn: "Hub::forward_input()",
    what: "The phone never says who it is in the packet; the host knows the connection's seat and inserts it as byte 1. No room lock on this hot path.",
    data: { label: "11 bytes to the shell (seat 2)", value: "02  02  2C 01  01  00  00  07 00 00 00" },
  },
  {
    lane: 2,
    title: "The host screen decodes it",
    file: "web/shell/host-link.js",
    fn: "decodeShellInput()",
    what: "The host screen's loopback WebSocket receives the binary frame and turns it back into numbers.",
    data: { label: "JS object", value: "{ seat: 2, seq: 300, buttons: 1, x: 0, y: 0, presses: [7, 0, 0, 0] }" },
  },
  {
    lane: 2,
    title: "Seat → player → game",
    file: "web/shell/game-frame.js",
    fn: "GameFrame.input()",
    what: "app.js finds the player sitting in seat 2 and posts the state to the game over its private MessagePort.",
    data: { label: "MessagePort message", value: '{ t: "in", id: "pX7…", b: 1, x: 0, y: 0, c: [7, 0, 0, 0], s: 300 }' },
  },
  {
    lane: 3,
    title: "The SDK remembers it",
    file: "web/sdk/screen-sdk.js",
    fn: "InputTracker.update()",
    what: "Inside the game's iframe the SDK just stores the latest state. Nothing happens to the game yet.",
    data: { label: "tracker", value: "raw.c = [7, 0, 0, 0]   lastRead = [6, 0, 0, 0]" },
  },
  {
    lane: 3,
    title: "The next fixed step reads it",
    file: "games/_kit/input.js",
    fn: "readPad() → party.input(id)",
    what: "On its next 60 Hz step the game asks for input. 7 − 6 = 1: one Jump press, even if the finger is already up again.",
    data: { label: "what the game sees", value: "{ buttons: { Jump: true }, pressed: { Jump: 1 }, ageMs: 4 }" },
  },
];
