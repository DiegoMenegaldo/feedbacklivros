import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const page = (fileName) => fileURLToPath(new URL(fileName, import.meta.url))

// Site estático com várias páginas HTML.
export default defineConfig({
  base: '/feedbacklivros/',
  appType: 'mpa',
  build: {
    rollupOptions: {
      input: {
        home: page('index.html'),
        livros: page('livros.html'),
        loveBites: page('love-bites.html'),
        segredo: page('o-segredo-entre-nos.html'),
      },
    },
  },
})