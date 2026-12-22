import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' כדי שהקבצים ייטענו נכון מתוך התיקייה /v2/ בגיטהב פייג'ס
export default defineConfig({
  base: './',
  plugins: [react()],
});
