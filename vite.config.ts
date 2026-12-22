import tailwind from "@tailwindcss/vite";
export default {
  plugins: [tailwind()],
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:4010",
        rewrite: (s: string) => s.slice(4),
      },
    },
  },
};
