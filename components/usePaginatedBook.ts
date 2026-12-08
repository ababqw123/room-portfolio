"use client";

import { createElement, useMemo } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Book, Page, TocItem } from "@/content/types";
import { paginate } from "@/lib/paginate";
import { PageContent } from "./PageContent";
import styles from "./Book.module.css";

type Paginated = { pages: Page[]; toc: TocItem[] };
const cache = new Map<string, Paginated>();

/** Paginates by rendering candidate pages into a hidden sheet of the real page size and checking for overflow. */
function measure(book: Book): Paginated {
  const host = document.createElement("div");
  host.className = styles.measure;
  document.body.appendChild(host);
  try {
    return paginate(book, (blocks, entry) => {
      host.innerHTML = renderToStaticMarkup(
        createElement(PageContent, {
          page: { entryId: entry.id, blocks },
          pageNumber: 0,
          bookTitle: book.title,
          toc: [],
          entryTitle: entry.title,
          onGoto: () => {},
        }),
      );
      const sheet = host.firstElementChild as HTMLElement;
      return sheet.scrollHeight <= sheet.clientHeight;
    });
  } finally {
    host.remove();
  }
}

export function usePaginatedBook(book: Book | null): Paginated | null {
  // Experience is client-only (ssr: false), so measuring the DOM here is safe; the cache keeps it one-time per book.
  return useMemo(() => {
    if (!book) return null;
    let cached = cache.get(book.id);
    if (!cached) {
      cached = measure(book);
      cache.set(book.id, cached);
    }
    return cached;
  }, [book]);
}
