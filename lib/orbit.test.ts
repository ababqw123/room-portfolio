import { describe, expect, it } from "vitest";
import { clampOrbit, fitDistance, HOME, orbitPosition, PITCH, YAW, ZOOM } from "./orbit";

describe("diorama orbit", () => {
  it("only turns around the open sides of the room (front ↔ right), never behind the two walls", () => {
    expect(YAW.min).toBeGreaterThanOrEqual(0);
    expect(YAW.max).toBeLessThanOrEqual(Math.PI / 2);
    expect(clampOrbit({ yaw: -1, pitch: HOME.pitch, zoom: 1 }).yaw).toBe(YAW.min);
    expect(clampOrbit({ yaw: 3, pitch: HOME.pitch, zoom: 1 }).yaw).toBe(YAW.max);
  });

  it("keeps the camera above the floor and short of straight down, and bounds zoom", () => {
    const low = clampOrbit({ yaw: HOME.yaw, pitch: -1, zoom: 0.1 });
    const high = clampOrbit({ yaw: HOME.yaw, pitch: 2, zoom: 9 });
    expect(low.pitch).toBe(PITCH.min);
    expect(PITCH.min).toBeGreaterThan(0);
    expect(high.pitch).toBe(PITCH.max);
    expect(PITCH.max).toBeLessThan(Math.PI / 2);
    expect(low.zoom).toBe(ZOOM.min);
    expect(high.zoom).toBe(ZOOM.max);
  });

  it("home view is inside the limits", () => {
    expect(clampOrbit({ ...HOME, zoom: 1 })).toEqual({ ...HOME, zoom: 1 });
  });

  it("backs off further on portrait screens so the whole room still fits", () => {
    const wide = fitDistance(2, 40, 16 / 9);
    const tall = fitDistance(2, 40, 9 / 19.5);
    expect(tall).toBeGreaterThan(wide);
    // a sphere of radius r fits a 40° vertical fov at r / sin(20°) on a wide screen
    expect(wide).toBeCloseTo(2 / Math.sin((20 * Math.PI) / 180));
  });

  it("places the camera on the sphere: yaw 0 is straight in front (+z), yaw π/2 is to the right (+x)", () => {
    const front = orbitPosition([0, 1, 0], 0, 0, 5);
    expect(front[0]).toBeCloseTo(0);
    expect(front[1]).toBeCloseTo(1);
    expect(front[2]).toBeCloseTo(5);
    const right = orbitPosition([0, 0, 0], Math.PI / 2, 0, 5);
    expect(right[0]).toBeCloseTo(5);
    expect(right[2]).toBeCloseTo(0);
    expect(orbitPosition([0, 0, 0], 0, Math.PI / 6, 2)[1]).toBeCloseTo(1);
  });
});
