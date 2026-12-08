"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Box3, Group, type Object3D } from "three";
import { StableHtml as Html } from "./StableHtml";

/** What each poke-able prop says. Keys match the `pop_<name>` nodes in the glb; unknown props just bounce. */
const CAPTIONS: Record<string, string> = {
  lamp: "딸깍! 💡",
  mug: "커피 충전 중… ☕",
  plant: "물 줬어요? 🌱",
  postit: "Hello! 👋",
  clock: "",
  cat: "냐옹 🐾",
  plush: "말랑말랑 🧸",
  poster: "오늘도 한 줄씩 🚀",
  bookcase: "다 읽은 책들이에요 📚",
  rug: "폭신폭신",
  lights: "반짝반짝 ✨",
};

const BOUNCE = 0.6; // s
const SHOW = 2.2; // s, speech bubble

type Pop = { name: string; pivot: Group; height: number };

/**
 * Wraps every `pop_*` node in a pivot at its base so it can squash and stretch in place, and shows a little
 * speech bubble when poked. The lamp also switches day/night.
 */
export function PopProps({ room, onLamp }: { room: Object3D; onLamp: () => void }) {
  const pops = useMemo(() => {
    const found: Object3D[] = [];
    room.traverse((o) => o.name.startsWith("pop_") && !found.some((f) => f !== o && isAncestor(f, o)) && found.push(o));
    return found.map((node): Pop => {
      const name = node.name.slice(4).replace(/[._]\d+$/, "");
      if (node.parent?.userData.popPivot) return { name, pivot: node.parent as Group, height: node.parent.userData.height };
      const box = new Box3().setFromObject(node);
      const pivot = new Group();
      pivot.userData.popPivot = true;
      pivot.userData.height = box.max.y - box.min.y;
      pivot.position.set((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
      node.parent!.add(pivot);
      pivot.attach(node); // keeps its world transform; the pivot now sits at the prop's base
      return { name, pivot, height: pivot.userData.height };
    });
  }, [room]);

  return (
    <>
      {pops.map((p) => (
        <PopProp key={p.pivot.uuid} pop={p} onPoke={p.name === "lamp" ? onLamp : undefined} />
      ))}
    </>
  );
}

function PopProp({ pop, onPoke }: { pop: Pop; onPoke?: () => void }) {
  const t = useRef(BOUNCE); // ≥ BOUNCE: at rest
  const hover = useRef(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const hideAt = useRef(0);

  useFrame((_, dt) => {
    t.current += dt;
    const k = Math.min(t.current / BOUNCE, 1);
    // damped squash-and-stretch about the base
    const wobble = k < 1 ? Math.sin(k * Math.PI * 3) * (1 - k) * 0.18 : 0;
    const grow = hover.current ? 1.05 : 1;
    pop.pivot.scale.set(grow * (1 - wobble * 0.5), grow * (1 + wobble), grow * (1 - wobble * 0.5));
    if (bubble && performance.now() > hideAt.current) setBubble(null);
  });

  const caption = pop.name === "clock" ? new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) : CAPTIONS[pop.name];

  return (
    <primitive
      object={pop.pivot}
      onClick={(e: { stopPropagation: () => void; eventObject: Object3D }) => {
        e.stopPropagation();
        t.current = 0;
        onPoke?.();
        if (caption) {
          setBubble(caption);
          hideAt.current = performance.now() + SHOW * 1000;
        }
      }}
      onPointerOver={(e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        hover.current = true;
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        hover.current = false;
        document.body.style.cursor = "";
      }}
    >
      {bubble && (
        <Html position={[0, pop.height + 0.08, 0]} center zIndexRange={[30, 20]} style={{ pointerEvents: "none" }}>
          <div className="pop-bubble">{bubble}</div>
        </Html>
      )}
    </primitive>
  );
}

const isAncestor = (a: Object3D, b: Object3D) => {
  for (let p = b.parent; p; p = p.parent) if (p === a) return true;
  return false;
};

