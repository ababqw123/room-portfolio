import type { BookId } from "@/content/types";

export type BookState = {
  phase: "shelf" | "opening" | "open" | "flipping" | "closing";
  bookId: BookId | null;
  page: number;
  target: number;
};

export type BookAction =
  | { type: "OPEN"; id: BookId }
  | { type: "OPENED" }
  | { type: "GOTO"; page: number; pageCount: number }
  | { type: "FLIPPED" }
  | { type: "CLOSE" }
  | { type: "CLOSED" };

/** Spreads are [TOC alone], [1,2], [3,4]…; returns the page that starts p's spread. */
export const spreadStart = (p: number) => (p <= 0 ? 0 : p % 2 === 1 ? p : p - 1);

export const initialBookState: BookState = { phase: "shelf", bookId: null, page: 0, target: 0 };

/** Input arriving mid-animation is dropped, so rapid clicks can never desync the book from the scene. */
export function bookReducer(s: BookState, a: BookAction): BookState {
  switch (a.type) {
    case "OPEN":
      return s.phase === "shelf" ? { phase: "opening", bookId: a.id, page: 0, target: 0 } : s;
    case "OPENED":
      return s.phase === "opening" ? { ...s, phase: "open" } : s;
    case "GOTO": {
      if (s.phase !== "open") return s;
      const target = Math.min(a.pageCount - 1, Math.max(0, a.page));
      return target === s.page ? s : { ...s, phase: "flipping", target };
    }
    case "FLIPPED":
      return s.phase === "flipping" ? { ...s, phase: "open", page: s.target } : s;
    case "CLOSE":
      return s.phase === "open" ? { ...s, phase: "closing" } : s;
    case "CLOSED":
      return s.phase === "closing" ? initialBookState : s;
  }
}
