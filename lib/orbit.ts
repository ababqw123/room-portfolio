/**
 * Diorama camera: orbits the room's centre from outside. The room has walls only at the back (-z) and
 * left (-x), so the camera may only swing across the open front (+z) and right (+x) sides.
 * Angles in radians; yaw 0 = in front of the room, yaw π/2 = to its right; pitch = elevation.
 */
export const YAW = { min: 0.15, max: 1.25 };
export const PITCH = { min: 0.2, max: 0.95 };
export const ZOOM = { min: 0.55, max: 1.25 }; // multiplier on the fitted distance
export const HOME = { yaw: 0.7, pitch: 0.5 };

export type Orbit = { yaw: number; pitch: number; zoom: number };

const clamp = (v: number, r: { min: number; max: number }) => Math.min(r.max, Math.max(r.min, v));

export const clampOrbit = (o: Orbit): Orbit => ({ yaw: clamp(o.yaw, YAW), pitch: clamp(o.pitch, PITCH), zoom: clamp(o.zoom, ZOOM) });

/** Distance at which a sphere of `radius` fits the narrower of the vertical and horizontal field of view. */
export function fitDistance(radius: number, vfovDeg: number, aspect: number): number {
  const half = (vfovDeg * Math.PI) / 360;
  const hHalf = Math.atan(Math.tan(half) * aspect);
  return radius / Math.sin(Math.min(half, hHalf));
}

export function orbitPosition(center: readonly [number, number, number], yaw: number, pitch: number, dist: number): [number, number, number] {
  const flat = Math.cos(pitch) * dist;
  return [center[0] + Math.sin(yaw) * flat, center[1] + Math.sin(pitch) * dist, center[2] + Math.cos(yaw) * flat];
}
