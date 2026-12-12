import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import matiTheme from '../theme/vite.js';

export default defineConfig({
  // Relative asset paths, so the build works at any address (e.g. nojsun.github.io/matimati/buul/).
  base: './',
  // matiTheme: palette of the day and light/dark, shared by every Mati Mati project.
  plugins: [react(), matiTheme()],
  define: {
    // Shown by the ?debug panel, to tell which build a device has loaded.
    __BUILD_TIME__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'),
  },
});
