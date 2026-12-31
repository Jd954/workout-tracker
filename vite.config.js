import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function inlineCssPlugin() {
  return {
    name: 'inline-css',
    enforce: 'post',
    apply: 'build',
    generateBundle(_, bundle) {
      const htmlAsset = bundle['index.html'];
      if (!htmlAsset || htmlAsset.type !== 'asset') return;
      let html = String(htmlAsset.source);
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (fileName.endsWith('.css') && chunk.type === 'asset') {
          const css = String(chunk.source);
          const escaped = fileName.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
          const re = new RegExp('<link[^>]+href="[^"]*' + escaped + '"[^>]*>', 'i');
          if (re.test(html)) {
            html = html.replace(re, '<style>' + css + '</style>');
            delete bundle[fileName];
          }
        }
      }
      htmlAsset.source = html;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), inlineCssPlugin()],
  resolve: {
    alias: {
      react: 'preact/compat',
      'react-dom': 'preact/compat',
      'react-dom/client': 'preact/compat/client',
      'react/jsx-runtime': 'preact/jsx-runtime',
    },
  },
  build: {
    target: 'es2020',
    modulePreload: { polyfill: false },
    cssCodeSplit: false,
    sourcemap: false,
  },
  test: {
    environment: 'node',
  },
});
