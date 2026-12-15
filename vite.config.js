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

// The 3D scene is a lazy chunk, so the browser wouldn't start fetching it until main.js
// had downloaded and run. Preload it from the homepage HTML so both download together.
function preloadScene() {
  return {
    name: "preload-scene",
    transformIndexHtml: {
      order: "post",
      handler(html, { path, bundle }) {
        if (!bundle || path !== "/index.html") return;
        const scene = Object.values(bundle).find((c) => c.type === "chunk" && c.facadeModuleId?.endsWith("/src/scene/Scene.jsx"));
        if (!scene) return;
        return [scene.fileName, ...scene.imports]
          .filter((file) => !html.includes(`/${file}"`))
          .map((file) => ({ tag: "link", attrs: { rel: "modulepreload", crossorigin: true, href: `/${file}` }, injectTo: "head" }));
      },
    },
  };
}

// Root base: the site lives at https://www.keenanjajeh.com/, and the nested
// referral pages need absolute asset paths.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  return {
    base: "/",
    plugins: [react(), tailwindcss(), shareSlugPath(env.SHARE_SLUG), preloadScene()],
    build: {
      rollupOptions: {
        input: {
          main: resolve("index.html"),
          admin: resolve("admin/referrals/index.html"),
          shared: resolve("r/index.html"),
          // Will It Translate's "pick your team" page; the write-up itself is static in public/.
          witTeams: resolve("will-it-translate/teams/index.html"),
          // The write-up is a static Quarto page, so its analytics script is built to a fixed
          // path it can load: /will-it-translate/track.js.
          witTrack: resolve("src/witapp/writeup-track.js"),
          // Private dashboard for the Will It Translate analytics.
          analytics: resolve("admin/analytics/index.html"),
          // Unlisted DePaul / Big East production page, shared by link only (noindex).
          bigeast: resolve("blue-demons-value/index.html"),
        },
        output: {
          entryFileNames: (chunk) => (chunk.name === "witTrack" ? "will-it-translate/track.js" : "assets/[name]-[hash].js"),
        },
      },
    },
    server: {
      // The raw video renders live under assets/ and are gitignored; keep Vite away from them.
      watch: { ignored: ["**/assets/**"] },
    },
  };
});
