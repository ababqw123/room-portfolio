"use client";

import dynamic from "next/dynamic";

// WebGL needs the browser; skip server prerender of the canvas.
const Experience = dynamic(() => import("./Experience"), { ssr: false });

export default function ExperienceClient() {
  return <Experience />;
}
