// three.js coordinates, metres. The room view itself is fitted to the model at runtime (lib/orbit.ts).
export const CAMERA_FOV = 35; // vertical; narrow lens keeps the diorama's perspective gentle

/** Where an opened book floats above the desk (clear of its front edge), and where the camera moves to read it. */
export const BOOK_READ_POS: [number, number, number] = [0, 0.84, -0.42];
export const READ_CAMERA_POS: [number, number, number] = [0, 1.12, -0.02];

/** Close-up of the laptop screen (centre of the baked laptop_screen plane, seen along its normal). */
export const LAPTOP_LOOK: [number, number, number] = [0, 0.872, -0.778];
export const LAPTOP_CAMERA_POS: [number, number, number] = [0, 1.03, -0.3]; // ~0.5 m out along the screen normal (35° fov)
