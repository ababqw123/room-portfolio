"use client";
/* eslint-disable react-hooks/immutability -- R3F idiom: the glTF book node is animated by mutating it in useFrame */

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, Object3D, Vector3 } from "three";
import type { Book as BookData } from "@/content/types";
import type { BookAction, BookState } from "@/lib/bookState";
import { BOOK_READ_POS, READ_CAMERA_POS } from "@/lib/sceneConstants";

const PAGE_W = 0.17;
const PAGE_H = 0.24;
const FLY = 0.8; // s, shelf → desk
const SPREAD = 0.6; // s, covers open

const readPos = new Vector3(...BOOK_READ_POS);
const readQuat = (() => {
  const o = new Object3D();
  o.position.copy(readPos);
  o.lookAt(new Vector3(...READ_CAMERA_POS));
  return o.quaternion.clone();
})();
const scratch = new Vector3();

type Props = {
  data: BookData;
  node: Object3D;
  state: BookState;
  dispatch: (a: BookAction) => void;
  highlight: boolean; // its name tag is hovered
};

/** The 3D book: pulls out on hover, flies to the desk and opens; the pages themselves are read in BookOverlay. */
export function Book({ data, node, state, dispatch, highlight }: Props) {
  const home = useMemo(() => ({ pos: node.position.clone(), quat: node.quaternion.clone() }), [node]);
  const spread = useRef<Group>(null);
  const leftCover = useRef<Group>(null);
  const t = useRef(0);
  const lastPhase = useRef<string>("shelf");
  const [hover, setHover] = useState(false);

  const mine = state.bookId === data.id;
  const phase = mine ? state.phase : "shelf";

  useFrame((_, dt) => {
    if (phase !== lastPhase.current) {
      t.current = 0; // every phase starts its own timeline
      lastPhase.current = phase;
    }
    const s = spread.current!;
    if (phase === "shelf") {
      node.visible = true;
      const out = (hover || highlight) && state.phase === "shelf" ? 0.05 : 0;
      node.position.lerp(scratch.set(home.pos.x, home.pos.y, home.pos.z + out), 1 - Math.exp(-12 * dt));
      node.quaternion.copy(home.quat);
      s.visible = false;
      return;
    }
    t.current += dt;
    if (phase === "opening" || phase === "closing") {
      // opening: fly then spread; closing: the same timeline backwards
      const total = FLY + SPREAD;
      const time = phase === "opening" ? Math.min(t.current, total) : Math.max(total - t.current, 0);
      const fly = smooth(Math.min(time / FLY, 1));
      const open = smooth(Math.max((time - FLY) / SPREAD, 0));
      node.visible = open === 0;
      node.position.lerpVectors(home.pos, readPos, fly);
      node.position.y += Math.sin(fly * Math.PI) * 0.15;
      node.quaternion.slerpQuaternions(home.quat, readQuat, fly);
      s.visible = open > 0;
      if (leftCover.current) leftCover.current.rotation.y = -Math.PI * (1 - open) * 0.98;
      if (t.current >= total) dispatch({ type: phase === "opening" ? "OPENED" : "CLOSED" });
      return;
    }
    // open: the overlay shows the book, so the 3D copy hides instead of showing through as a second book
    node.visible = false;
    s.visible = false;
    // the page turn is shown in the overlay, so the 3D book only acknowledges it
    if (phase === "flipping") dispatch({ type: "FLIPPED" });
  });

  const pointer = (on: boolean) => {
    setHover(on);
    document.body.style.cursor = on ? "pointer" : "";
  };

  return (
    <>
      <primitive
        object={node}
        onClick={(e: { stopPropagation: () => void }) => {
          e.stopPropagation();
          pointer(false); // the book leaves the shelf; don't let it come back pulled out
          dispatch({ type: "OPEN", id: data.id });
        }}
        onPointerOver={(e: { stopPropagation: () => void }) => {
          e.stopPropagation();
          pointer(true);
        }}
        onPointerOut={() => pointer(false)}
      />
      <group ref={spread} position={readPos} quaternion={readQuat} visible={false}>
        {/* right half: cover + paper, hinge at x=0 */}
        <mesh position={[PAGE_W / 2, 0, -0.004]}>
          <boxGeometry args={[PAGE_W + 0.01, PAGE_H + 0.012, 0.004]} />
          <meshBasicMaterial color={data.color} />
        </mesh>
        <mesh position={[PAGE_W / 2, 0, 0]}>
          <planeGeometry args={[PAGE_W, PAGE_H]} />
          <meshBasicMaterial color="#e9e1cf" />
        </mesh>
        {/* left half rotates from closed (on top of the right half) to open */}
        <group ref={leftCover}>
          <mesh position={[-PAGE_W / 2, 0, -0.004]}>
            <boxGeometry args={[PAGE_W + 0.01, PAGE_H + 0.012, 0.004]} />
            <meshBasicMaterial color={data.color} />
          </mesh>
          <mesh position={[-PAGE_W / 2, 0, 0]}>
            <planeGeometry args={[PAGE_W, PAGE_H]} />
            <meshBasicMaterial color="#e9e1cf" />
          </mesh>
        </group>
      </group>
    </>
  );
}

const smooth = (x: number) => x * x * (3 - 2 * x);
