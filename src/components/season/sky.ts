import { getCurtain } from "@/lib/curtain";
import { gsap } from "@/lib/motion";

/**
 * Snow and fireworks on one full-window canvas, driven by GSAP's ticker. Kept cheap on purpose: flakes are pre-drawn
 * sprites, the count follows the window size, and nothing is drawn while the tab is hidden or the page-transition
 * curtain covers the screen.
 */
type Flake = { x: number; y: number; depth: number; size: number; sway: number; phase: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; fade: number; color: string };
type Rocket = { x: number; y: number; top: number; color: string };

const COLORS = ["#ffd35c", "#ff7a6b", "#7fd4ff", "#c79bff", "#7ee0a1", "#ffffff"];
const MAX_SPARKS = 420;
/** Snow looks the same at 30 frames a second and costs half as much. */
const FRAME_S = 1 / 31;

export class Sky {
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private flakes: Flake[] = [];
  private sparks: Spark[] = [];
  private rockets: Rocket[] = [];
  private sprite: HTMLCanvasElement;
  private wind = { v: 0.2 };
  private gust?: gsap.core.Tween;
  private lastScroll = 0;
  private lastDraw = 0;
  private pace = FRAME_S;
  private thinned = false;
  private flurry = { v: 0 };

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.sprite = flakeSprite();
    this.lastScroll = scrollY;
    this.resize();
    addEventListener("resize", this.resize);
    gsap.ticker.add(this.frame);
    this.blow();
  }

  destroy() {
    removeEventListener("resize", this.resize);
    gsap.ticker.remove(this.frame);
    this.gust?.kill();
    gsap.killTweensOf(this.flurry);
  }

  /** A few seconds of heavier, faster snow. */
  blizzard() {
    gsap.killTweensOf(this.flurry);
    gsap.timeline().to(this.flurry, { v: 1, duration: 0.8, ease: "power2.out" }).to(this.flurry, { v: 0, duration: 4, ease: "power1.in" }, "+=2");
  }

  launch(x = this.w * gsap.utils.random(0.42, 0.95), top = this.h * gsap.utils.random(0.14, 0.42)) {
    this.rockets.push({ x, y: this.h * 0.95, top, color: gsap.utils.random(COLORS) });
  }

  private resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.w = innerWidth;
    this.h = innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(gsap.utils.clamp(28, 100, (this.w * this.h) / 14000) / (this.thinned ? 2 : 1));
    while (this.flakes.length < count) this.flakes.push(this.flake());
    this.flakes.length = count;
  };

  private flake(): Flake {
    const depth = gsap.utils.random(0.3, 1);
    return { x: Math.random() * this.w, y: Math.random() * this.h, depth, size: 3 + depth * 8, sway: gsap.utils.random(0.4, 1.4), phase: Math.random() * 6.28 };
  }

  /** The wind drifts between random strengths instead of blowing steadily. */
  private blow = () => {
    this.gust = gsap.to(this.wind, { v: gsap.utils.random(-0.9, 1.3), duration: gsap.utils.random(4, 9), ease: "sine.inOut", onComplete: this.blow });
  };

  private frame = (time: number) => {
    const elapsed = time - this.lastDraw;
    if (elapsed < FRAME_S || document.hidden || getCurtain() === "closed") return;
    this.lastDraw = time;
    // On a device that can't keep up, let less snow fall rather than make the page stutter.
    if (elapsed < 0.5) this.pace += (elapsed - this.pace) * 0.02;
    if (this.pace > 0.055 && !this.thinned) {
      this.thinned = true;
      this.flakes.length = Math.ceil(this.flakes.length / 2);
    }
    const { ctx, w, h } = this;
    ctx.lineCap = "round";
    const step = Math.min(elapsed * 1000, 66) / 16.7;
    const scrolled = gsap.utils.clamp(-60, 60, scrollY - this.lastScroll);
    this.lastScroll = scrollY;
    ctx.clearRect(0, 0, w, h);

    const rush = 1 + this.flurry.v * 2.6;
    for (const f of this.flakes) {
      f.y += (0.35 + f.depth * 0.95) * step * rush - scrolled * f.depth * 0.35;
      f.x += (this.wind.v * f.depth * rush + Math.sin(time * f.sway + f.phase) * 0.35) * step;
      if (f.y > h + 12) f.y = -12;
      else if (f.y < -14) f.y = h + 10;
      if (f.x > w + 12) f.x = -12;
      else if (f.x < -12) f.x = w + 12;
      ctx.globalAlpha = 0.2 + f.depth * 0.55;
      ctx.drawImage(this.sprite, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
    }

    this.rockets = this.rockets.filter((r) => {
      r.y -= (r.y - r.top) * 0.05 * step + 2 * step;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = r.color;
      ctx.fillRect(r.x - 1, r.y, 2, 12);
      if (r.y > r.top) return true;
      this.burst(r);
      return false;
    });

    this.sparks = this.sparks.filter((s) => {
      s.vx *= 0.975 ** step;
      s.vy = s.vy * 0.975 ** step + 0.035 * step;
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.life -= s.fade * step;
      if (s.life <= 0) return false;
      ctx.globalAlpha = Math.min(1, s.life * 1.3);
      // A short bright tail behind each spark, thinning as it dies.
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 0.8 + s.life * 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 4.5, s.y - s.vy * 4.5 - 0.5);
      ctx.stroke();
      return true;
    });
    ctx.globalAlpha = 1;
  };

  private burst({ x, y, color }: Rocket) {
    const second = gsap.utils.random(COLORS);
    const count = Math.min(66, MAX_SPARKS - this.sparks.length);
    const power = gsap.utils.random(3, 4.8);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * 6.283 + Math.random() * 0.1;
      const speed = power * (i % 3 ? gsap.utils.random(0.75, 1) : gsap.utils.random(0.25, 0.55));
      this.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, fade: gsap.utils.random(0.009, 0.016), color: i % 3 ? color : second });
    }
  }
}

function flakeSprite(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 24;
  const g = c.getContext("2d")!;
  const soft = g.createRadialGradient(12, 12, 0, 12, 12, 12);
  soft.addColorStop(0, "rgba(255,255,255,1)");
  soft.addColorStop(0.45, "rgba(255,255,255,0.75)");
  soft.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = soft;
  g.fillRect(0, 0, 24, 24);
  return c;
}
