import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const page = (p: string) => new URL(p, import.meta.url).pathname;

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: { main: page('index.html'), sceneTest: page('scene-test/index.html') },
    },
  },
});
