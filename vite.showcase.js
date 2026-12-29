export default {
  publicDir: "web-model",
  worker: { format: "es" },
  build: { outDir: ".local/queueiq-rushil", emptyOutDir: true },
  plugins: [
    {
      name: "public-title",
      async writeBundle({ dir }) {
        const { copyFile } = await import("node:fs/promises");
        await copyFile("public/replay.json", dir + "/clinic-tracks.json");
        await copyFile(
          "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
          dir + "/assets/ort-wasm-simd-threaded.mjs",
        );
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
