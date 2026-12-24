/** Settled snow, drawn once and shown by CSS only in season (see the winter section of globals.css). */
export function LaptopSnow() {
  return (
    <svg viewBox="0 0 600 34" aria-hidden className="season-only pointer-events-none absolute inset-x-1 block -top-[13px] z-10 h-auto w-[calc(100%-0.5rem)]">
      <path
        d="M6 20 C14 6 40 10 62 7 C96 1 128 9 168 5 C210 0 246 9 292 5 C338 1 372 8 418 4 C462 0 500 9 540 6 C566 5 590 8 595 20 C594 28 586 27 583 21 C580 17 572 17 569 24 C566 32 558 31 556 23 C553 16 520 15 508 19 C502 22 503 30 497 30 C490 30 492 20 484 18 C452 13 420 16 396 18 C388 19 389 27 383 27 C376 27 378 18 370 17 C330 13 280 16 236 18 C228 19 230 33 223 33 C215 33 217 19 209 18 C176 14 130 15 104 19 C96 20 97 28 91 28 C84 28 86 19 78 18 C56 15 38 16 34 21 C31 27 27 30 23 25 C20 20 8 27 6 20 Z"
        fill="#f4fbff"
      />
      <path d="M40 9 C120 4 200 8 292 6 C380 3 470 7 560 8" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.8" />
    </svg>
  );
}

/** A drift lying along the top edge of the footer. */
export function FooterDrift() {
  return (
    <svg viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden className="season-only pointer-events-none absolute inset-x-0 bottom-full block h-10 w-full sm:h-12">
      <path d="M0 60 V30 C90 12 210 40 330 26 C470 8 570 38 700 24 C840 8 950 40 1080 26 C1200 12 1330 38 1440 18 V60 Z" fill="#b9d3df" />
      <path d="M0 60 V44 C120 24 230 50 360 40 C500 28 610 52 740 40 C880 28 990 54 1120 40 C1240 28 1340 50 1440 34 V60 Z" fill="#f4fbff" />
    </svg>
  );
}
