import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served from https://kushagra161.github.io/kernellab/
export default defineConfig({
  base: "/kernellab/",
  plugins: [react()],
});
