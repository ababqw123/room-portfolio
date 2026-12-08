import { describe, expect, it } from "vitest";
import { paginate } from "./paginate";
import type { Block, Book } from "@/content/types";

const t = (text: string): Block => ({ kind: "text", text });

const book: Book = {
  id: "company",
  title: "회사 프로젝트",
  color: "#000",
  entries: [
    { id: "a", title: "A", blocks: [t("a1"), t("a2"), t("a3")] },
    { id: "b", title: "B", blocks: [t("b1")] },
  ],
};

describe("paginate", () => {
  it("puts the table of contents on page 0", () => {
    const { pages } = paginate(book, () => true);
    expect(pages[0].entryId).toBeNull();
  });

  it("starts every entry on a new page", () => {
    const { pages, toc } = paginate(book, () => true);
    expect(pages.map((p) => p.entryId)).toEqual([null, "a", "b"]);
    expect(toc).toEqual([
      { entryId: "a", title: "A", page: 1 },
      { entryId: "b", title: "B", page: 2 },
    ]);
  });

  it("splits an entry onto the next page when blocks stop fitting", () => {
    const fitsTwo = (blocks: Block[]) => blocks.length <= 2;
    const { pages, toc } = paginate(book, fitsTwo);
    expect(pages.slice(1).map((p) => p.blocks.map((b) => b.text))).toEqual([["a1", "a2"], ["a3"], ["b1"]]);
    expect(pages[2].entryId).toBe("a");
    expect(toc.find((i) => i.entryId === "b")?.page).toBe(3);
  });

  it("gives a block that never fits its own page instead of looping", () => {
    const { pages } = paginate(book, () => false);
    expect(pages.slice(1).map((p) => p.blocks.length)).toEqual([1, 1, 1, 1]);
  });
});
