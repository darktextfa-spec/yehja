import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  build: {
    chunkSizeWarningLimit: 700, // باندل اصلی بعد از lazy-load پنل‌ها ~۶۰۰ kB است
    rollupOptions: {
      output: {
        // جدا کردن vendor های سنگین از باندل اصلی → بار اول سبک‌تر و کش طولانی‌تر
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
          icons: ['lucide-react'],
        },
      },
    },
  },
})
