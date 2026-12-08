"use client";

import { useMemo } from "react";
import { Box3, type Object3D } from "three";
import type { Book, BookId } from "@/content/types";
import { StableHtml as Html } from "./StableHtml";
import styles from "./ShelfLabels.module.css";

// Short enough that four tags fit side by side over neighbouring spines.
const SHORT: Record<BookId, string> = { career: "경력", company: "회사 프로젝트", personal: "개인·오픈소스", about: "About" };

type Props = {
  books: Book[];
  nodes: Record<string, Object3D>;
  laptop: Object3D;
  narrow: boolean;
  onOpen: (id: BookId) => void;
  onHover: (id: BookId | null) => void;
  onLaptop: () => void;
};

/** Name tags pinned over the shelf books and the laptop, so it is obvious what to click. */
export function ShelfLabels({ books, nodes, laptop, narrow, onOpen, onHover, onLaptop }: Props) {
  const anchors = useMemo(() => {
    const top = (o: Object3D) => {
      const b = new Box3().setFromObject(o);
      return [(b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2] as [number, number, number];
    };
    return { books: books.map((b) => top(nodes[`book_${b.id}`])), laptop: top(laptop) };
  }, [books, nodes, laptop]);

  const spacing = narrow ? 58 : 84;
  // on phones the shelf sits near the right edge, so the fan leans left to keep every tag on screen
  const shift = narrow ? -48 : 0;
  return (
    <>
      {books.map((b, i) => {
        // fan the tags out above the spines; alternate heights so long names never touch
        const dx = (i - (books.length - 1) / 2) * spacing + shift;
        const dy = (narrow ? 44 : 58) + (i % 2) * (narrow ? 26 : 32);
        return (
          <Html key={b.id} position={anchors.books[i]} zIndexRange={[6, 5]}>
            <div className={styles.anchor}>
              <svg className={styles.line} aria-hidden="true">
                <line x1={0} y1={0} x2={dx} y2={-dy} />
              </svg>
              <span className={styles.dot} style={{ background: b.color }} />
              <button
                type="button"
                className={styles.tag}
                style={{ left: dx, top: -dy, animationDelay: `${i * 0.25}s` }}
                aria-label={`${b.title} 책 펼치기`}
                onClick={() => onOpen(b.id)}
                onPointerEnter={() => onHover(b.id)}
                onPointerLeave={() => onHover(null)}
                onFocus={() => onHover(b.id)}
                onBlur={() => onHover(null)}
              >
                <i style={{ background: b.color }} />
                {SHORT[b.id]}
              </button>
            </div>
          </Html>
        );
      })}
      <Html position={anchors.laptop} zIndexRange={[6, 5]}>
        <div className={styles.anchor}>
          <button type="button" className={styles.tag} style={{ left: 0, top: -26 }} aria-label="노트북 화면 보기" onClick={onLaptop}>
            💻 소개
          </button>
        </div>
      </Html>
    </>
  );
}
