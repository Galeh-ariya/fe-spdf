import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Backend hanya mengizinkan CORS dari http://localhost:5173,
    // jadi port ini dikunci supaya tidak bergeser saat 5173 terpakai.
    port: 5173,
    strictPort: true,
  },
})
