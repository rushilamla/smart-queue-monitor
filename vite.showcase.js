export default {
  publicDir: false,
  build: { outDir: ".local/queueiq-rushil", emptyOutDir: true },
  plugins: [
    {
      name: "public-title",
      transformIndexHtml(html) {
        return html
          .replace(
            "QueueIQ · Operations",
            "QueueIQ · Interactive queue analytics",
          )
          .replace(
            "</head>",
            '<meta name="description" content="Explore motion tracking, wait analytics and staffing simulations in QueueIQ. A project by Rushil."></head>',
          );
      },
    },
  ],
};
