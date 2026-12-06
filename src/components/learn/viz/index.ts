// Every interactive visual the course MDX can use, by tag name. Sets A and B are separate files so they can be
// built in parallel; add new visuals to either. A name listed in PLANNED but not built yet renders a placeholder
// (so lessons that use it still load); a test fails while any placeholder is left.
import type { ComponentType } from "react";
import { placeholder } from "./placeholder";
import { setA } from "./set-a";
import { setB } from "./set-b";
import { TapJourney } from "./tap-journey";

export const PLANNED = [
  "TapJourney",
  "PacketBuilder",
  "PressCounters",
  "RoomSim",
  "LossyLink",
  "RtcUpgrade",
  "Backpressure",
  "GuardCheck",
  "SandboxHandshake",
  "FixedTimestep",
] as const;

const built: Record<string, ComponentType> = { TapJourney, ...setA, ...setB };

export const visuals: Record<string, ComponentType> = {
  ...Object.fromEntries(PLANNED.map((name) => [name, placeholder(name)])),
  ...built,
};

export const missingVisuals = () => PLANNED.filter((name) => !built[name]);
