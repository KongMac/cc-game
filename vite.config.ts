import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:18787' } },
  preview: { proxy: { '/api': 'http://127.0.0.1:18787' } },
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
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 50,
              includeDependenciesRecursively: false,
            },
            {
              name: 'three-vendor',
              test: /[\\/]node_modules[\\/]three[\\/]/,
              priority: 45,
              includeDependenciesRecursively: false,
            },
            {
              name: 'icons-vendor',
              test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
              priority: 40,
              includeDependenciesRecursively: false,
            },
            {
              name: 'three-engine',
              test: /[\\/]src[\\/]game3d[\\/](PhotorealPBR|environmentBuilder3D|weapons3d|modes3d|tacticalVehicles3D|glbLoader)\b/,
              priority: 35,
              includeDependenciesRecursively: false,
            },
            {
              name: 'exam-banks',
              test: /[\\/]src[\\/]data[\\/](unitFullMissionEngine|listeningSpeakingExamBank|realExamTwinBank|haidianExam|listeningSignalCatcher|reading|writing)\b/,
              priority: 30,
              includeDependenciesRecursively: false,
            },
            {
              name: 'vocab-data',
              test: /[\\/]src[\\/]data[\\/](vocab|vocabFull8aPart1|vocabFull8aPart2|youthCultureDeck)\b/,
              priority: 28,
              includeDependenciesRecursively: false,
            },
            {
              name: 'curriculum-data',
              test: /[\\/]src[\\/]data[\\/](k12Curriculum|regionCurriculumMap|curriculum|grammarDeck)\b/,
              priority: 25,
              includeDependenciesRecursively: false,
            },
            {
              name: 'game-catalog',
              test: /[\\/]src[\\/]data[\\/](gameCatalog|deltaCosmetics|tacticalEcosystem)\b/,
              priority: 20,
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
    },
  },
})
