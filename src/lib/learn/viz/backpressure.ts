// What the host does when a reader can't keep up (crates/host-core/src/hub.rs). Every connection has a bounded
// queue of outgoing frames, drained by its writer task:
// - a phone's queue (PHONE_QUEUE = 512): when try_send finds it full, the phone is cancelled (disconnected) instead
//   of letting memory grow — PhoneConn::send. Its seat is held, and it reconnects when it can.
// - the host screen's queue (SHELL_QUEUE = 16384): when full, the frame is simply dropped (send_shell / forward_input
//   ignore the error). The shell is local and fast; only a frozen tab ever fills it.
// The drawing uses small numbers (CAPACITY slots, a few frames per tick) so you can watch it happen.

export const PHONE_QUEUE = 512;
export const SHELL_QUEUE = 16384;
export const CAPACITY = 16;

export type Tick = {
  t: number;
  phone: { len: number; cancelledAt: number | null };
  shell: { len: number; dropped: number };
  /** Frames the host tried to send this tick. */
  sent: number;
};

/** `read` frames per tick leave each queue; `produce` frames per tick are queued for it. */
export function simulate({ read, produce = 3, capacity = CAPACITY, ticks = 24 }: { read: number; produce?: number; capacity?: number; ticks?: number }): Tick[] {
  let phone = 0;
  let cancelledAt: number | null = null;
  let shell = 0;
  let dropped = 0;
  const out: Tick[] = [{ t: 0, phone: { len: 0, cancelledAt: null }, shell: { len: 0, dropped: 0 }, sent: 0 }];
  for (let t = 1; t < ticks; t++) {
    for (let f = 0; f < produce; f++) {
      // PhoneConn::send: Full → cancel. A cancelled phone gets nothing more (its queue is gone).
      if (cancelledAt === null) {
        if (phone >= capacity) {
          cancelledAt = t;
          phone = 0;
        } else phone++;
      }
      // send_shell: Full → this frame is dropped, the connection stays.
      if (shell >= capacity) dropped++;
      else shell++;
    }
    if (cancelledAt === null) phone = Math.max(0, phone - read);
    shell = Math.max(0, shell - read);
    out.push({ t, phone: { len: phone, cancelledAt }, shell: { len: shell, dropped }, sent: produce });
  }
  return out;
}
