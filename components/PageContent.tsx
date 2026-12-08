import type { Block, Page, TocItem } from "@/content/types";
import styles from "./Book.module.css";

export function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "heading":
      return <h3 className={styles.heading}>{block.text}</h3>;
    case "meta":
      return <p className={styles.meta}>{block.text}</p>;
    case "text":
      return <p className={styles.text}>{block.text}</p>;
    case "bullets":
      return (
        <ul className={styles.bullets}>
          {block.items?.map((i) => <li key={i}>{i}</li>)}
        </ul>
      );
    case "tags":
      return (
        <p className={styles.tags}>
          {block.items?.map((i) => <span key={i}>{i}</span>)}
        </p>
      );
    case "links":
      return (
        <p className={styles.links}>
          {block.links?.map((l) => (
            <a key={l.href} href={l.href} target={l.href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">
              {l.label} ↗
            </a>
          ))}
        </p>
      );
  }
}

type Props = {
  page: Page | undefined;
  pageNumber: number;
  bookTitle: string;
  toc: TocItem[];
  entryTitle?: string;
  onGoto: (page: number) => void;
};

/** One printed page. Used by the 3D book and the mobile overlay so both read identically. */
export function PageContent({ page, pageNumber, bookTitle, toc, entryTitle, onGoto }: Props) {
  if (!page) return <div className={styles.page} />;
  return (
    <div className={styles.page}>
      {page.entryId === null ? (
        <>
          <h2 className={styles.bookTitle}>{bookTitle}</h2>
          <ol className={styles.toc}>
            {toc.map((t) => (
              <li key={t.entryId}>
                <button type="button" onClick={() => onGoto(t.page)}>
                  <span>{t.title}</span>
                  <span className={styles.tocPage}>{t.page}</span>
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          {entryTitle && <h2 className={styles.entryTitle}>{entryTitle}</h2>}
          {page.blocks.map((b, i) => (
            <BlockView key={i} block={b} />
          ))}
        </>
      )}
      <span className={styles.pageNumber}>{pageNumber}</span>
    </div>
  );
}
