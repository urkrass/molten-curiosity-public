import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    esbuild: false,
    resolve: {
        preserveSymlinks: true,
        alias: {
            '@': path.resolve(__dirname, './src')
        }
    },
    build: {
        minify: false, // Disable minification to prevent low-memory hangs
        sourcemap: false,
        chunkSizeWarningLimit: 1000,
        rollupOptions: {
            output: {
                manualChunks: {
                    vendor: ['react', 'react-dom', 'react-router-dom', '@nextui-org/react', 'framer-motion'],
                    three: ['three', '@react-three/fiber', '@react-three/drei'],
                    utils: ['clsx', 'tailwind-merge', 'lucide-react']
                }
            }
        }
    },
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: './src/test/setup.js',
        exclude: ['**/node_modules/**', '**/dist/**', 'tests/e2e/**', 'tests/perf/**']
    },
})
