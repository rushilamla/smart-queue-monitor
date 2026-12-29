export default {
  server: {
    host: "127.0.0.1",
    proxy: {
      "/api": "http://127.0.0.1:8719",
      "/sample.mp4": "http://127.0.0.1:8719",
    },
  },
};
