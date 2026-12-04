import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig, searchForWorkspaceRoot } from "vite";

export default defineConfig({
  plugins: [cloudflare()],
  server: {
    fs: {
      allow: [searchForWorkspaceRoot(process.cwd()), ".."],
    },
  },
});
