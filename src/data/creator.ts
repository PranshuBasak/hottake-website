import { gameCount } from "@/lib/site";
// Everything the /creator page says about Pranshu. Edit freely: LinkedIn couldn't be read
// automatically (it needs a login), so the bio below is drafted from the HotTake project itself.
export const creator = {
  name: "Pranshu Basak",
  role: "Software developer · creator of HotTake",
  photo: null as string | null, // e.g. "/creator/pranshu.jpg" once you add a photo to public/creator/
  bio: [
    "I'm a software developer who likes building things people use together in the same room. HotTake started as a simple question: why does every party game need everyone to buy a controller, install an app or make an account?",
    "So I built a console out of the laptop you already own. The host is written in Rust and runs entirely on your machine: it serves the phone controller, handles rooms and seats, and moves input over WebRTC so a dropped packet never stalls the next one. The games run in a sandbox and talk to the platform through a tiny SDK, which means anyone can make one.",
    `Most of the ${gameCount} games are my own designs. The rest are open-source games I ported and credited, because good party games deserve a bigger sofa.`,
  ],
  stack: ["Rust", "Tauri", "WebRTC", "TypeScript", "Canvas & WebGL", "three.js", "Next.js", "Supabase"],
  timeline: [
    { date: "Nov 2026", title: "Research and design", body: "Studied how phone-as-controller platforms work, then wrote the spec: no game server, nothing in the cloud." },
    { date: "Nov 2026", title: "Wave 1 · the console", body: "Rust host, WebRTC input, the Spotlight lobby, online play through a Cloudflare Tunnel, and the first five games." },
    { date: "Nov 2026", title: "Wave 2 · developer tools", body: "Zip import, dev folders, the debug dock and the starter template, plus fourteen new games." },
    { date: "Nov 2026", title: "Wave 3 · co-op and tournaments", body: "Two big co-op ports on one shared screen and Tournament mode with live standings." },
    { date: "Nov 2026", title: "Wave 4 · 32 games", body: "Ten more games, a full games redo, and the first public release." },
    { date: "Nov 2026", title: "Wave 5 · platform party pack", body: "Nine platformer party games, from co-op switch puzzles to Parry Party duels." },
    { date: "Nov 2026", title: "Wave 6 · instant pack", body: "Ten pick-up-and-play arena games with sound effects, and in-app updates from version 0.2.0." },
    { date: "Nov 2026", title: "Wave 7 · 70 games", body: "Nineteen new games including Splash Volley, Kitchen Catch and Scrap Rally, plus a 3D overhaul of Putt Panic in version 0.3.0." },
    { date: "Dec 2026", title: "Version 0.3.4 · 73 games", body: "Bolt Brawl and Gravel Rush put your own camera on your phone, and Harbor Deals brings a full property-trading board game. The app gets a game library with search." },
    { date: "Dec 2026", title: "Version 0.4.0 · 84 games", body: "Ten games played by moving your phone, from tennis and bowling to street cricket and safe cracking, plus Pebble Pass. HotTake now also runs on Mac and Linux." },
  ],
};
