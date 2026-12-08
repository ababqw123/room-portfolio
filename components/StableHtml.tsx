"use client";

import { useMemo, type ComponentProps } from "react";
import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";

/**
 * drei <Html> picks its mount target as `events.connected || canvas parent`. `events.connected` is
 * unset on the first render and set a commit later, so the target changes, Html re-creates its React
 * root on the same <div>, and the old root's deferred unmount wipes the content (blank laptop/pages).
 * Pinning the target from the first render keeps one root for the component's lifetime.
 */
export function StableHtml(props: ComponentProps<typeof Html>) {
  const gl = useThree((s) => s.gl);
  const portal = useMemo(() => ({ current: gl.domElement.parentNode as HTMLElement }), [gl]);
  return <Html portal={portal} {...props} />;
}
