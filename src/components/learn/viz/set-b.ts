// Visuals set B: the WebRTC upgrade, the HTTP guards, the game sandbox handshake and the fixed timestep loop.
import { FixedTimestep } from "./fixed-timestep";
import { GuardCheck } from "./guard-check";
import { RtcUpgrade } from "./rtc-upgrade";
import { SandboxHandshake } from "./sandbox-handshake";

export const setB = { RtcUpgrade, GuardCheck, SandboxHandshake, FixedTimestep };
