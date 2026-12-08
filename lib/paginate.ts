import type { Block, Book, Entry, Page, TocItem } from "@/content/types";

/** Page 0 is the table of contents; each entry starts a fresh page and spills onto following pages when `fits` says no. */
export function paginate(
  book: Book,
  fits: (blocks: Block[], entry: Entry) => boolean,
): { pages: Page[]; toc: TocItem[] } {
  const pages: Page[] = [{ entryId: null, blocks: [] }];
  const toc: TocItem[] = [];

  for (const entry of book.entries) {
    toc.push({ entryId: entry.id, title: entry.title, page: pages.length });
    let current: Block[] = [];
    for (const block of entry.blocks) {
      if (current.length > 0 && !fits([...current, block], entry)) {
        pages.push({ entryId: entry.id, blocks: current });
        current = [];
      }
      current.push(block);
    }
    pages.push({ entryId: entry.id, blocks: current });
  }
  return { pages, toc };
}
