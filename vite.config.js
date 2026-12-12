// base relativa: o mesmo build funciona no Cloudflare Pages, no GitHub Pages ou em domínio próprio.
// SINGLE=1 gera uma versão sem divisão em pedaços (dist-single/), usada só pra montar a prévia em arquivo único.
const single = process.env.SINGLE === '1';

export default {
  base: './',
  build: {
    outDir: single ? 'dist-single' : 'dist',
    rolldownOptions: single ? { output: { codeSplitting: false } } : {},
  },
};
