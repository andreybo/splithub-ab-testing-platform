import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  console.log('VITE_baseURL:', env.VITE_baseURL);
  console.log('Mode:', mode);

  return {
    plugins: [react()],
    server: {
      port: 3000,
      open: true,  // Auto-opens browser
      proxy: {
        '/api': {
          target: mode === 'development'
            ? 'http://localhost:8787'  // Local Cloudflare Workers dev server
            : (env.VITE_baseURL || 'https://go.splithub.io'), // Production or custom base URL
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path,
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.log('Proxy error:', err);
            });
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('Proxying request to:', options.target + req.url);
            });
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('Proxy response:', proxyRes.statusCode, req.url);
            });
          },
        },
      },
    },
  };
});