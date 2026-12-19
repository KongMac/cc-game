import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    sourcemap: false,
    cssCodeSplit: true,
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three-vendor',
              test: /[\\/]node_modules[\\/]three[\\/]/,
              priority: 40,
            },
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 40,
            },
            {
              name: 'icons-vendor',
              test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
              priority: 30,
            },
            {
              name: 'curriculum-data',
              test: /[\\/]src[\\/]data[\\/](k12Curriculum|regionCurriculumMap|curriculum|grammarDeck)\b/,
              priority: 25,
            },
            {
              name: 'game-catalog',
              test: /[\\/]src[\\/]data[\\/](gameCatalog|deltaCosmetics|tacticalEcosystem|campaignSystem)\b/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
})
