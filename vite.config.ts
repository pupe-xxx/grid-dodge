import { defineConfig } from 'vitest/config';

export default defineConfig({
  // 相対パスで出力する。GitHub Pages のサブフォルダでも、ゲームサイトに渡す zip でも同じビルドが動く
  base: './',
  // 3d/ は 0 から決め直した 3D の版の試作（12-18）。トップ（縦穴の版）とは別の入口
  build: { target: 'es2022', rollupOptions: { input: { main: 'index.html', proto3d: '3d/index.html', proto3dv1: '3d/v1.html', proto3dv2: '3d/v2.html', proto3dv3: '3d/v3.html', proto3dv4: '3d/v4.html', proto3dv5: '3d/v5.html', proto3dv6: '3d/v6.html', proto3dv7: '3d/v7.html', proto3dv8: '3d/v8.html', proto3dv9: '3d/v9.html', proto3dv10: '3d/v10.html', proto3dv11: '3d/v11.html', proto3dv13: '3d/v13.html' } } },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
