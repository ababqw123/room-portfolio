"use client";

import { StableHtml as Html } from "./StableHtml";
import type { Mesh, Object3D } from "three";
import { profile } from "@/content";
import styles from "./LaptopScreen.module.css";

const SCREEN_PX_W = 640;

/** Real HTML pinned onto the baked laptop_screen plane, so links are ordinary anchors. */
export function LaptopScreen({ node, onFocus, hidden }: { node: Object3D; onFocus: () => void; hidden: boolean }) {
  const mesh = node as Mesh;
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox!;
  // The bake applies all transforms, so the plane sits in world space: a screen tilted back about X.
  const widthM = box.max.x - box.min.x;
  const rise = box.max.y - box.min.y;
  const depth = box.max.z - box.min.z;
  const heightM = Math.hypot(rise, depth);
  const tilt = Math.atan2(depth, rise);
  const heightPx = Math.round((SCREEN_PX_W * heightM) / widthM);
  const center = [(box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2] as const;

  return (
    <group position={center} rotation-x={-tilt}>
    <Html transform distanceFactor={(widthM / SCREEN_PX_W) * 400} position={[0, 0, 0.001]}>
      {/* DOM overlays ignore depth, so the screen hides while a book (which sits in front of it) is out. Clicking the screen (not a link) brings the camera close enough to read it */}
      <div className={styles.screen} style={{ width: SCREEN_PX_W, height: heightPx, visibility: hidden ? "hidden" : undefined }} onClick={(e) => !(e.target as HTMLElement).closest("a") && onFocus()}>
        <p className={styles.prompt}>~/portfolio $ whoami</p>
        <h1 className={styles.name}>{profile.name}</h1>
        <p className={styles.role}>{profile.role}</p>
        <p className={styles.tagline}>{profile.tagline}</p>
        <ul className={styles.links}>
          {profile.links.map((l) => (
            <li key={l.href}>
              <a href={l.href} target={l.href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <p className={styles.hint}>책장의 책을 눌러 펼쳐 보세요 ↑</p>
      </div>
    </Html>
    </group>
  );
}
