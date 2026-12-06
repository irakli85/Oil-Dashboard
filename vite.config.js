import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ocrAssets = {
  'worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'eng.traineddata.gz': 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  'ort-wasm-simd-threaded.wasm': 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  'ort-wasm-simd-threaded.mjs': 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs',
}

function localOcrAssets() {
  return {
    name: 'local-ocr-assets',
    configureServer(server) {
      server.middlewares.use('/ocr', (req, res, next) => {
        const name = decodeURIComponent((req.url || '').split('?')[0].replace(/^\//, ''))
        if (!Object.hasOwn(ocrAssets, name)) return next()
        res.setHeader('Content-Type', name.endsWith('.js') || name.endsWith('.mjs') ? 'text/javascript' : name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream')
        res.end(readFileSync(resolve(ocrAssets[name])))
      })
    },
    generateBundle() {
      Object.entries(ocrAssets).forEach(([name, path]) => {
        this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: readFileSync(resolve(path)) })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), localOcrAssets()],
  resolve: {
    alias: [{ find: /^onnxruntime-web$/, replacement: resolve('node_modules', 'onnxruntime-web', 'dist', 'ort.wasm.min.mjs') }],
  },
  server: {
    watch: {
      ignored: ['**/dist/**'],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
