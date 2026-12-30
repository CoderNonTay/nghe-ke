import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "next/font/google": fileURLToPath(new URL("./test/stubs/next-font-google.ts", import.meta.url)),
    },
  },
});
