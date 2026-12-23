import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // /api で始まる通信は、サーバー(server/index.js)に渡す
    proxy: { '/api': 'http://127.0.0.1:3000' },
    // DB やサーバーのコードを、ブラウザから直接開けないようにする(server 以外は Vite の初期設定と同じ)
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/server/**'] },
  },
});
