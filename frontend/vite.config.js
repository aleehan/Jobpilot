import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Запросы /api/* уходят на PHP-сервер (php -S localhost:8000 -t backend).
    // Для браузера фронтенд и API на одном адресе, поэтому cookie сессии работает без CORS.
    proxy: {
      "/api": { target: "http://localhost:8000", changeOrigin: true },
    },
  },
});
