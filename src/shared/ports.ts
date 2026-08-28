/**
 * Default dev ports for this project.
 *
 * Deliberately off the crowded defaults (3000, 5173) — those collide with
 * every other Node/Vite project on the machine. Both are overridable via
 * the PORT / CLIENT_PORT environment variables.
 */
export const API_PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 4310;

export const CLIENT_PORT = process.env.CLIENT_PORT
  ? parseInt(process.env.CLIENT_PORT, 10)
  : 4311;
