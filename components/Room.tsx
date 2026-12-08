"use client";
/* eslint-disable react-hooks/immutability -- three.js materials are updated imperatively (R3F idiom) */

import { useLayoutEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, type Texture } from "three";

export type TimeOfDay = "day" | "night";
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? ""; // static files are not rewritten by basePath
const URLS = { night: `${BASE}/models/room_night.glb`, day: `${BASE}/models/room_day.glb` } as const;

const meshes = (root: Object3D) => {
  const list: Mesh[] = [];
  root.traverse((o) => o instanceof Mesh && list.push(o));
  return list;
};

/**
 * The room is baked twice (same geometry and UVs, different lighting). The night scene is the one shown;
 * day/night only swaps each mesh's baked texture, which is instant and keeps every animated node in place.
 */
export function useRoom(time: TimeOfDay) {
  const night = useGLTF(URLS.night);
  const day = useGLTF(URLS.day);

  const maps = useMemo(() => {
    const n = meshes(night.scene);
    const d = meshes(day.scene);
    if (n.length !== d.length) console.warn(`room_day.glb has ${d.length} meshes, room_night.glb ${n.length}: day mode disabled`);
    const same = n.length === d.length;
    return n.map((mesh, i) => {
      const nightMap = (mesh.material as MeshStandardMaterial).map;
      const dayMap = same ? (d[i].material as MeshStandardMaterial).map : nightMap;
      // lighting lives in the textures, so every material becomes unlit
      if (!(mesh.material instanceof MeshBasicMaterial)) mesh.material = new MeshBasicMaterial({ map: nightMap });
      return { mesh, night: nightMap as Texture | null, day: dayMap as Texture | null };
    });
  }, [night.scene, day.scene]);

  useLayoutEffect(() => {
    for (const m of maps) (m.mesh.material as MeshBasicMaterial).map = m[time];
  }, [maps, time]);

  return { scene: night.scene, nodes: night.nodes as Record<string, Object3D> };
}

useGLTF.preload(URLS.night);
useGLTF.preload(URLS.day);
