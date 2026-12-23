import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // The backend only accepts this origin, so fail instead of changing port.
  server: { port: 5173, strictPort: true },
});
