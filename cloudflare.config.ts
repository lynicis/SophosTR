import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "sophos-tr",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-04",
    // serve only via the sophos.lynicis.dev custom domain; the workers.dev
    // hostname would duplicate every page (no canonical survives a second host)
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DATABASE_URL: bindings.secret(),
      IMAGES: bindings.images(),
      VINEXT_KV_CACHE: bindings.kv(),
    },
  }),
});
