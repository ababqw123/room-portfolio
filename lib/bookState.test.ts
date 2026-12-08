import { describe, expect, it } from "vitest";
import { bookReducer, initialBookState, spreadStart, type BookState } from "./bookState";

describe("spreadStart", () => {
  it("maps any page to the first page of its two-page spread (TOC sits alone)", () => {
    expect([0, 1, 2, 3, 4, 5].map(spreadStart)).toEqual([0, 1, 1, 3, 3, 5]);
    expect(spreadStart(-1)).toBe(0);
  });
});

const open: BookState = { phase: "open", bookId: "company", page: 0, target: 0 };

describe("bookReducer", () => {
  it("opens a book only from the shelf", () => {
    const s = bookReducer(initialBookState, { type: "OPEN", id: "career" });
    expect(s).toEqual({ phase: "opening", bookId: "career", page: 0, target: 0 });
    expect(bookReducer(s, { type: "OPENED" }).phase).toBe("open");
    expect(bookReducer(open, { type: "OPEN", id: "about" })).toBe(open);
  });

  it("ignores input while animating", () => {
    for (const phase of ["opening", "flipping", "closing"] as const) {
      const busy: BookState = { ...open, phase };
      expect(bookReducer(busy, { type: "OPEN", id: "about" })).toBe(busy);
      expect(bookReducer(busy, { type: "GOTO", page: 3, pageCount: 10 })).toBe(busy);
      expect(bookReducer(busy, { type: "CLOSE" })).toBe(busy);
    }
  });

  it("flips to a clamped target page, then lands on it", () => {
    const s = bookReducer(open, { type: "GOTO", page: 99, pageCount: 6 });
    expect(s).toEqual({ ...open, phase: "flipping", target: 5 });
    expect(bookReducer(s, { type: "FLIPPED" })).toEqual({ ...open, phase: "open", page: 5, target: 5 });
    expect(bookReducer(open, { type: "GOTO", page: -3, pageCount: 6 })).toBe(open);
  });

  it("ignores a GOTO to the current page", () => {
    expect(bookReducer(open, { type: "GOTO", page: 0, pageCount: 6 })).toBe(open);
  });

  it("closes back to the shelf", () => {
    const s = bookReducer(open, { type: "CLOSE" });
    expect(s.phase).toBe("closing");
    expect(bookReducer(s, { type: "CLOSED" })).toEqual(initialBookState);
  });
});
