import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins:[react()], server:{port:5173} , build:{target:'es2020',minify:'esbuild',cssMinify:'esbuild',sourcemap:false,assetsInlineLimit:4096,reportCompressedSize:false,chunkSizeWarningLimit:600,rollupOptions:{output:{manualChunks:{vendor:['react','react-dom']}}}} });
