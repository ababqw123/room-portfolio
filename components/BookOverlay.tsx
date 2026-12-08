"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import type { Book, Page, TocItem } from "@/content/types";
import { spreadStart } from "@/lib/bookState";
import { PageContent } from "./PageContent";
import styles from "./BookOverlay.module.css";

type Props = {
  book: Book;
  pages: Page[];
  toc: TocItem[];
  page: number;
  spread: boolean; // wide screens show two facing pages, narrow screens one
  onGoto: (p: number) => void;
  onClose: () => void;
};

const PAGE_W = 400;
const PAGE_H = 560;
const COVER = 14; // hardcover margin around the pages, px at scale 1

const subscribe = (cb: () => void) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};
const viewport = () => `${window.innerWidth}x${window.innerHeight}`;

/**
 * The opened book, centred and scaled to fit the screen. Click the right half to turn forward, the left half
 * to turn back; each turn sweeps a real two-sided sheet across the spine.
 */
export function BookOverlay({ book, pages, toc, page, spread, onGoto, onClose }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => dialog.current?.focus(), []); // move keyboard focus into the book when it opens
  const [vw, vh] = useSyncExternalStore(subscribe, viewport, () => "1440x900").split("x").map(Number);

  const at = spread ? spreadStart(page) : page;
  // The page shown before the latest change, kept until its turn animation ends.
  const [shown, setShown] = useState(at);
  const [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  if (at !== shown) {
    setTurn({ from: turn ? turn.to : shown, to: at });
    setShown(at);
  }

  const prev = spread ? spreadStart(at - 2) : at - 1;
  const next = spread ? spreadStart(at + 2) : at + 1;
  const isLast = spread ? at + 1 >= pages.length - 1 && at !== 0 : at >= pages.length - 1;

  const contentW = spread ? PAGE_W * 2 : PAGE_W;
  const scale = Math.min((vw - 24) / (contentW + COVER * 2), (vh - 140) / (PAGE_H + COVER * 2), 1.6);

  // spreads are [TOC alone], [1,2], [3,4]…
  const leftOf = (s: number) => (s === 0 ? null : s);
  const rightOf = (s: number) => (s === 0 ? 0 : s + 1 < pages.length ? s + 1 : null);

  const sheet = (n: number | null) =>
    n !== null && pages[n] ? (
      <PageContent
        page={pages[n]}
        pageNumber={n}
        bookTitle={book.title}
        toc={toc}
        entryTitle={book.entries.find((e) => e.id === pages[n].entryId)?.title}
        onGoto={(p) => onGoto(spread ? spreadStart(p) : p)}
      />
    ) : (
      <div className={styles.blank} />
    );

  let base: (number | null)[];
  let flip: { side: "left" | "right" | "single"; front: number | null; back: number | null; dir: "fwd" | "back" } | null = null;
  if (!turn) base = spread ? [leftOf(at), rightOf(at)] : [at];
  else if (spread) {
    const fwd = turn.to > turn.from;
    base = fwd ? [leftOf(turn.from), rightOf(turn.to)] : [leftOf(turn.to), rightOf(turn.from)];
    flip = fwd
      ? { side: "right", front: rightOf(turn.from), back: leftOf(turn.to), dir: "fwd" }
      : { side: "left", front: leftOf(turn.from), back: rightOf(turn.to), dir: "back" };
  } else {
    const fwd = turn.to > turn.from;
    base = [fwd ? turn.to : turn.from];
    flip = { side: "single", front: fwd ? turn.from : turn.to, back: null, dir: fwd ? "fwd" : "back" };
  }

  const turnBySide = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a, button")) return; // links and TOC entries keep working
    const r = e.currentTarget.getBoundingClientRect();
    const forward = e.clientX > r.left + r.width / 2;
    if (forward && !isLast) onGoto(next);
    if (!forward && at > 0) onGoto(prev);
  };

  return (
    <div
      className={styles.backdrop}
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={book.title}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.frame} style={{ width: (contentW + COVER * 2) * scale, height: (PAGE_H + COVER * 2) * scale }}>
        <div
          className={`${styles.book} ${spread ? styles.modeSpread : styles.modeSingle}`}
          style={{ transform: `scale(${scale})`, padding: COVER, ["--cover" as string]: book.color }}
          onClick={turnBySide}
        >
          <div className={styles.pages}>
            {base.map((n, i) => (
              <div key={i} className={`${styles.leaf} ${spread ? (i === 0 ? styles.leafLeft : styles.leafRight) : styles.leafRight}`}>
                {sheet(n)}
              </div>
            ))}
            {flip && (
              <div
                key={`${turn!.from}-${turn!.to}`}
                className={`${styles.flipper} ${styles[flip.side]} ${styles[flip.dir]}`}
                onAnimationEnd={() => setTurn(null)}
              >
                <div className={`${styles.face} ${flip.side === "left" ? styles.leafLeft : styles.leafRight}`}>{sheet(flip.front)}</div>
                <div className={`${styles.face} ${styles.backFace} ${flip.side === "left" ? styles.leafRight : styles.leafLeft}`}>{sheet(flip.back)}</div>
              </div>
            )}
            {spread && <div className={styles.gutter} aria-hidden="true" />}
          </div>
          {at > 0 && <span className={`${styles.corner} ${styles.cornerLeft}`} aria-hidden="true" />}
          {!isLast && <span className={`${styles.corner} ${styles.cornerRight}`} aria-hidden="true" />}
        </div>
      </div>
      <nav className={styles.controls} aria-label="책 넘기기">
        <button type="button" onClick={() => onGoto(prev)} disabled={at === 0}>
          ← 이전
        </button>
        <button type="button" onClick={() => onGoto(0)}>
          목차
        </button>
        <button type="button" onClick={onClose}>
          {spread ? "닫기 (ESC)" : "닫기"}
        </button>
        <button type="button" onClick={() => onGoto(next)} disabled={isLast}>
          다음 →
        </button>
      </nav>
      <p className={styles.hint}>책의 오른쪽을 누르면 다음 장, 왼쪽을 누르면 이전 장으로 넘어가요</p>
    </div>
  );
}
