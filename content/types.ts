export type BookId = "career" | "company" | "personal" | "about";

export type Link = { label: string; href: string };

export type Block = {
  kind: "heading" | "meta" | "text" | "bullets" | "tags" | "links";
  text?: string;
  items?: string[];
  links?: Link[];
};

export type Entry = { id: string; title: string; blocks: Block[] };

export type Book = { id: BookId; title: string; color: string; entries: Entry[] };

export type Profile = { name: string; role: string; tagline: string; links: Link[] };

/** entryId === null means the table-of-contents page. */
export type Page = { entryId: string | null; blocks: Block[] };

export type TocItem = { entryId: string; title: string; page: number };
