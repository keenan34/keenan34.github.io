import { existsSync, mkdirSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The referral page only exists at /r/<SHARE_SLUG>/. The slug is a build-time env var
// (not VITE_ prefixed, so it never lands in a bundle). Rotate it by changing it here and in Supabase.
function shareSlugPath(slug) {
  return {
    name: "share-slug-path",
    // In dev, serve r/index.html at /r/<slug>/ like the built site does.
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (/^\/r\/[A-Za-z0-9]+\/?(\?.*)?$/.test(req.url)) req.url = "/r/index.html";
        next();
      });
    },
    closeBundle() {
      const from = resolve("dist/r/index.html");
      if (!existsSync(from)) return;
      if (!/^[A-Za-z0-9]{16,64}$/.test(slug ?? "")) throw new Error("Set SHARE_SLUG (16+ letters and digits) to build the referral page.");
      mkdirSync(resolve("dist/r", slug), { recursive: true });
      renameSync(from, resolve("dist/r", slug, "index.html"));
    },
  };
}

// Root base: the site lives at https://www.keenanjajeh.com/, and the nested
// referral pages need absolute asset paths.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  return {
    base: "/",
    plugins: [react(), tailwindcss(), shareSlugPath(env.SHARE_SLUG)],
    build: {
      rollupOptions: {
        input: {
          main: resolve("index.html"),
          admin: resolve("admin/referrals/index.html"),
          shared: resolve("r/index.html"),
        },
      },
    },
    server: {
      // The raw video renders live under assets/ and are gitignored; keep Vite away from them.
      watch: { ignored: ["**/assets/**"] },
    },
  };
});
