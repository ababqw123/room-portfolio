"use client";

import { Suspense, useEffect, useReducer, useState, useSyncExternalStore } from "react";
import { Canvas } from "@react-three/fiber";
import { Loader } from "@react-three/drei";
import { books, getBook } from "@/content";
import type { BookId } from "@/content/types";
import { bookReducer, initialBookState, spreadStart, type BookAction, type BookState } from "@/lib/bookState";
import { CAMERA_FOV } from "@/lib/sceneConstants";
import { Book } from "./Book";
import { BookOverlay } from "./BookOverlay";
import { LaptopScreen } from "./LaptopScreen";
import { LookAroundControls } from "./LookAroundControls";
import { NoWebGL } from "./NoWebGL";
import { PopProps } from "./PopProps";
import { ShelfLabels } from "./ShelfLabels";
import { useRoom, type TimeOfDay } from "./Room";
import { usePaginatedBook } from "./usePaginatedBook";
import styles from "./Book.module.css";

type View = "room" | "book" | "laptop";

const NARROW = "(max-width: 768px)";
const subscribeNarrow = (cb: () => void) => {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const useIsNarrow = () => useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);

// Checked once: every probe creates a real WebGL context, and browsers cap how many may be alive.
let webglSupport: boolean | undefined;
const hasWebGL = () => {
  if (webglSupport === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      webglSupport = !!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
};

type SceneProps = {
  state: BookState;
  dispatch: (a: BookAction) => void;
  onLaptop: () => void;
  view: View;
  time: TimeOfDay;
  onLamp: () => void;
  narrow: boolean;
  hovered: BookId | null;
  onHover: (id: BookId | null) => void;
};

function Scene({ state, dispatch, onLaptop, view, time, onLamp, narrow, hovered, onHover }: SceneProps) {
  const { scene, nodes } = useRoom(time);
  return (
    <>
      <primitive object={scene} />
      <LookAroundControls room={scene} view={view} />
      <PopProps room={scene} onLamp={onLamp} />
      {view === "room" && state.phase === "shelf" && (
        <ShelfLabels
          books={books}
          nodes={nodes}
          laptop={nodes.laptop_screen}
          narrow={narrow}
          onOpen={(id) => dispatch({ type: "OPEN", id })}
          onHover={onHover}
          onLaptop={onLaptop}
        />
      )}
      <LaptopScreen node={nodes.laptop_screen} onFocus={onLaptop} hidden={state.phase !== "shelf"} />
      {books.map((b) => (
        <Book
          key={b.id}
          data={b}
          node={nodes[`book_${b.id}`]}
          state={state}
          dispatch={dispatch}
          highlight={hovered === b.id}
        />
      ))}
    </>
  );
}

export default function Experience() {
  const [state, rawDispatch] = useReducer(bookReducer, initialBookState);
  const [laptop, setLaptop] = useState(false);
  const [hovered, setHovered] = useState<BookId | null>(null);
  // the room follows the visitor's clock; the lamp or the toggle switches it
  const [time, setTime] = useState<TimeOfDay>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 18 ? "day" : "night";
  });
  const toggleTime = () => setTime((t) => (t === "day" ? "night" : "day"));
  // opening a book always leaves the laptop close-up, so closing the book returns to the room
  const dispatch = (a: BookAction) => {
    if (a.type === "OPEN") {
      setLaptop(false);
      setHovered(null);
    }
    rawDispatch(a);
  };
  const narrow = useIsNarrow();
  const book = state.bookId ? getBook(state.bookId as BookId) : null;
  const paged = usePaginatedBook(book);
  const pageCount = paged?.pages.length ?? 1;
  const reading = state.phase === "open" || state.phase === "flipping";
  const shownPage = state.phase === "flipping" ? state.target : state.page;
  // Desktop shows spreads, so a page change that stays on the same spread is not a turn.
  const goto = (p: number) => {
    const target = narrow ? p : spreadStart(Math.min(p, pageCount - 1));
    if (target !== (narrow ? state.page : spreadStart(state.page))) rawDispatch({ type: "GOTO", page: target, pageCount });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLaptop(false);
        rawDispatch({ type: "CLOSE" });
      }
      if (e.key === "ArrowRight") goto(narrow ? state.page + 1 : spreadStart(state.page) + 2);
      if (e.key === "ArrowLeft") goto(narrow ? state.page - 1 : spreadStart(state.page) - 2);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (typeof window !== "undefined" && !hasWebGL()) return <NoWebGL />;

  return (
    <>
      <Canvas
        flat
        dpr={[1, 2]}
        camera={{ fov: CAMERA_FOV, near: 0.01, far: 60 }}
        style={{ background: time === "day" ? "linear-gradient(#bfe0f5, #f7ead9)" : "radial-gradient(circle at 50% 35%, #1d2546, #070912 75%)", transition: "background 0.6s" }}
      >
        <Suspense fallback={null}>
          <Scene
            state={state}
            dispatch={dispatch}
            onLaptop={() => setLaptop(true)}
            time={time}
            onLamp={toggleTime}
            narrow={narrow}
            hovered={hovered}
            onHover={setHovered}
            view={state.phase !== "shelf" && state.phase !== "closing" ? "book" : laptop ? "laptop" : "room"}
          />
        </Suspense>
      </Canvas>
      <Loader dataInterpolation={(p) => `방 꾸미는 중… ${p.toFixed(0)}%`} />
      <button type="button" className={styles.timeToggle} onClick={toggleTime} aria-label={time === "day" ? "밤으로 바꾸기" : "낮으로 바꾸기"}>
        {time === "day" ? "🌙" : "☀️"}
      </button>

      {reading && book && paged && (
        <BookOverlay
          book={book}
          pages={paged.pages}
          toc={paged.toc}
          page={shownPage}
          spread={!narrow}
          onGoto={goto}
          onClose={() => rawDispatch({ type: "CLOSE" })}
        />
      )}
      {laptop && state.phase === "shelf" && (
        <nav className={styles.controls} aria-label="노트북">
          <button type="button" onClick={() => setLaptop(false)}>
            ← 돌아가기 (ESC)
          </button>
        </nav>
      )}
    </>
  );
}
