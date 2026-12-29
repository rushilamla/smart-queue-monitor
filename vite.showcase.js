import { loadEnv } from "vite";
const settings = loadEnv("showcase", process.cwd(), "VITE_");
export default {
  publicDir: "web-model",
  worker: { format: "es" },
  build: { outDir: ".local/queueiq-rushil", emptyOutDir: true },
  plugins: [
    {
      name: "public-title",
      async writeBundle({ dir }) {
        const { copyFile, readFile, writeFile } =
          await import("node:fs/promises");
        const endpoint = settings.VITE_SUPABASE_URL;
        if (endpoint) {
          if (
            !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(endpoint) ||
            !settings.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith(
              "sb_publishable_",
            )
          )
            throw Error("Use a Supabase URL and browser publishable key");
          const file = dir + "/vercel.json";
          await writeFile(
            file,
            (await readFile(file, "utf8")).replace(
              "connect-src 'self' blob:;",
              "connect-src 'self' blob: " +
                endpoint +
                " " +
                endpoint.replace("https:", "wss:") +
                ";",
            ),
          );
        }
        await copyFile("public/replay.json", dir + "/clinic-tracks.json");
        await copyFile(
          "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
          dir + "/assets/ort-wasm-simd-threaded.mjs",
        );
        for (const extension of ["wasm", "mjs"]) {
          const gpu = "ort-wasm-simd-threaded.jsep." + extension;
          await copyFile(
            "node_modules/onnxruntime-web/dist/" + gpu,
            dir + (extension === "mjs" ? "/assets/" : "/") + gpu,
          );
        }
        const file = "ort-wasm-simd-threaded.wasm";
        await copyFile(
          "node_modules/onnxruntime-web/dist/" + file,
          dir + "/" + file,
        );
      },
      transformIndexHtml(html) {
        return html
          .replace(
            "QueueIQ · Operations",
            "QueueIQ · Interactive queue analytics",
          )
          .replace(
            "</head>",
            '<link rel="icon" href="/icon.svg"><meta name="description" content="Try browser-based person detection, queue analytics and staffing simulations in QueueIQ. A project by Rushil."></head>',
          );
      },
    },
  ],
};
