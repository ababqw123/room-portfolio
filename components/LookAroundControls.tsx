"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Box3, PerspectiveCamera, Sphere, Vector3, type Object3D } from "three";
import { clampOrbit, fitDistance, HOME, orbitPosition } from "@/lib/orbit";
import { BOOK_READ_POS, LAPTOP_CAMERA_POS, LAPTOP_LOOK, READ_CAMERA_POS } from "@/lib/sceneConstants";

const DRAG_SPEED = 0.005;
const WHEEL_SPEED = 0.001;

/** Orbits the diorama from outside (drag to turn, wheel to zoom); glides in to the laptop or the open book. */
export function LookAroundControls({ room, view }: { room: Object3D; view: "room" | "book" | "laptop" }) {
  const { camera, gl, size } = useThree();
  const orbit = useRef({ ...HOME, zoom: 1 });
  const lookTarget = useRef<Vector3 | null>(null);
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
  }, [view]);

  const sphere = useMemo(() => new Box3().setFromObject(room).getBoundingSphere(new Sphere()), [room]);
  const center = useMemo(() => sphere.center.toArray() as [number, number, number], [sphere]);
  // 0.8: let the room fill the frame (its bounding sphere is looser than the box)
  const fitted = fitDistance(sphere.radius * 0.8, (camera as PerspectiveCamera).fov, size.width / size.height);

  useEffect(() => {
    const el = gl.domElement;
    let last: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (!last || viewRef.current !== "room") return;
      const o = orbit.current;
      orbit.current = clampOrbit({ ...o, yaw: o.yaw - (e.clientX - last.x) * DRAG_SPEED, pitch: o.pitch + (e.clientY - last.y) * DRAG_SPEED });
      last = { x: e.clientX, y: e.clientY };
    };
    const up = () => {
      last = null;
    };
    const wheel = (e: WheelEvent) => {
      if (viewRef.current !== "room") return;
      e.preventDefault();
      orbit.current = clampOrbit({ ...orbit.current, zoom: orbit.current.zoom * (1 + e.deltaY * WHEEL_SPEED) });
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [gl]);

  const desiredPos = useMemo(() => new Vector3(), []);
  const desiredLook = useMemo(() => new Vector3(), []);
  useFrame((_, dt) => {
    if (view === "book") {
      desiredPos.set(...READ_CAMERA_POS);
      desiredLook.set(...BOOK_READ_POS);
    } else if (view === "laptop") {
      desiredPos.set(...LAPTOP_CAMERA_POS);
      desiredLook.set(...LAPTOP_LOOK);
    } else {
      const o = orbit.current;
      desiredPos.set(...orbitPosition(center, o.yaw, o.pitch, fitted * o.zoom));
      desiredLook.set(...center);
    }
    if (!lookTarget.current) {
      // first frame: start in place instead of gliding in from the default camera
      lookTarget.current = desiredLook.clone();
      camera.position.copy(desiredPos);
    }
    const k = 1 - Math.exp(-6 * dt); // frame-rate independent damping
    camera.position.lerp(desiredPos, k);
    lookTarget.current.lerp(desiredLook, k);
    camera.lookAt(lookTarget.current);
  });

  return null;
}
