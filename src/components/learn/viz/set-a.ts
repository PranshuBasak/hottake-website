// Visuals set A. Each entry: TagName: Component.
import { Backpressure } from "./backpressure";
import { LossyLink } from "./lossy-link";
import { PacketBuilder } from "./packet-builder";
import { PressCounters } from "./press-counters";
import { RoomSim } from "./room-sim";

export const setA = { PacketBuilder, PressCounters, RoomSim, LossyLink, Backpressure };
