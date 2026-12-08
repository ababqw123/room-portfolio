import { describe, expect, it } from "vitest";
import { books, getBook, profile } from "./index";

const allJson = JSON.stringify({ books, profile });
const allHrefs = [
  ...profile.links,
  ...books.flatMap((b) => b.entries.flatMap((e) => e.blocks.flatMap((bl) => bl.links ?? []))),
].map((l) => l.href);

describe("content", () => {
  it("has the four books in shelf order", () => {
    expect(books.map((b) => b.id)).toEqual(["career", "company", "personal", "about"]);
  });

  it("has the expected entry counts", () => {
    expect(getBook("career").entries).toHaveLength(4);
    expect(getBook("company").entries).toHaveLength(9);
    expect(getBook("personal").entries).toHaveLength(5);
  });

  it("uses unique entry ids within each book", () => {
    for (const b of books) {
      const ids = b.entries.map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("only links to https or mailto", () => {
    expect(allHrefs.length).toBeGreaterThan(0);
    for (const href of allHrefs) expect(href).toMatch(/^(https:\/\/|mailto:)/);
  });

  it("never exposes phone number or resignation reasons", () => {
    expect(allJson).not.toMatch(/01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/);
    expect(allJson).not.toContain("퇴사");
  });

  it("exposes email, GitHub, blog and Notion on the profile", () => {
    const hrefs = profile.links.map((l) => l.href);
    expect(hrefs).toEqual([
      "mailto:ababqw123@naver.com",
      "https://github.com/ababqw123",
      "https://startedev-jay.tistory.com",
      "https://development-jay.notion.site/41cc7de326d94c638c7ad7d4e77ef4de",
    ]);
    expect(profile.tagline).toBe("새로운 경험을 추구하는 개발자");
  });
});
