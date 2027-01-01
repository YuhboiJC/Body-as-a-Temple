import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `vite build --mode home` builds the self-hosted version, which swaps the Supabase client for src/lib/home.js.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: { alias: mode === 'home' ? [{ find: /^\.{1,2}\/(lib\/)?supabase\.js$/, replacement: fileURLToPath(new URL('./src/lib/home.js', import.meta.url)) }] : [] },
}));
