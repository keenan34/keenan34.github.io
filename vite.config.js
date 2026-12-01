import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The referral page lives at /r/ and reads each person's code from the link (/r/#<code>).
// SHARE_SLUG optionally keeps Masood uncle's original /r/<code>/ link working too. It is
// not VITE_ prefixed, so it never lands in a bundle.
function shareSlugPath(slug) {
  return {
    name: "share-slug-path",
    // In dev, serve r/index.html at /r/<code>/ like the built site does.
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (/^\/r\/[A-Za-z0-9]+\/?(\?.*)?$/.test(req.url)) req.url = "/r/index.html";
        next();
      });
    },
    closeBundle() {
      const from = resolve("dist/r/index.html");
      if (!existsSync(from)) return;
      if (!/^[A-Za-z0-9]{16,64}$/.test(slug ?? "")) return;
      mkdirSync(resolve("dist/r", slug), { recursive: true });
      copyFileSync(from, resolve("dist/r", slug, "index.html"));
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
