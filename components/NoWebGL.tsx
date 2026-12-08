import { books, profile } from "@/content";
import { BlockView } from "./PageContent";
import styles from "./NoWebGL.module.css";

/** Shown when WebGL is unavailable: the whole portfolio as a plain document. */
export function NoWebGL() {
  return (
    <article className={styles.doc}>
      <header>
        <h1>{profile.name}</h1>
        <p>
          {profile.role} · {profile.tagline}
        </p>
        <p className={styles.links}>
          {profile.links.map((l) => (
            <a key={l.href} href={l.href} target={l.href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">
              {l.label}
            </a>
          ))}
        </p>
      </header>
      {books.map((b) => (
        <section key={b.id}>
          <h2>{b.title}</h2>
          {b.entries.map((e) => (
            <div key={e.id} className={styles.entry}>
              <h3>{e.title}</h3>
              {e.blocks.map((bl, i) => (
                <BlockView key={i} block={bl} />
              ))}
            </div>
          ))}
        </section>
      ))}
    </article>
  );
}
