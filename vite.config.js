import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev (npm run dev) the CMS API and uploads come from the Node server on :4000.
// Vercel sets VERCEL=1 while it builds. Speed Insights is only wired in for those builds,
// so local runs and other hosts never request Vercel's script.
export default defineConfig({
  plugins: [react()],
  define: { __ON_VERCEL__: JSON.stringify(Boolean(process.env.VERCEL)) },
  server: { proxy: { '/api': 'http://localhost:4000', '/uploads': 'http://localhost:4000' } },
});
