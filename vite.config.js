import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, "index.html"),
        rent: resolve(import.meta.dirname, "rent.html"),
        properties: resolve(import.meta.dirname, "properties.html"),
        admin: resolve(import.meta.dirname, "admin.html"),
        organization: resolve(import.meta.dirname, "organization.html"),
        sales: resolve(import.meta.dirname, "sales.html")
      }
    }
  }
});
