import tailwind from "@tailwindcss/vite";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

const envFile = fileURLToPath(new URL("../server/.env", import.meta.url));
const port =
  process.env.PORT ||
  (existsSync(envFile) && parseEnv(readFileSync(envFile, "utf8")).PORT) ||
  "5000";

export default {
  plugins: [tailwind()],
  server: {
    strictPort: true,
    proxy: { "/api": `http://127.0.0.1:${Number(port)}` },
  },
};
