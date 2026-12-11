# Gab Dinna

Site estático com as telas de apresentação e os comentários dos livros da Gab.

## Páginas

- `index.html` — tela inicial com “Vamos começar?” e os botões Sim/Não.
- `livros.html` — escolha do livro.
- `love-bites.html` — comentários de **Love Bites**.
- `o-segredo-entre-nos.html` — comentários de **O Segredo Entre Nós**.

## Como abrir

Dá para abrir `index.html` direto no navegador. Para usar o servidor do Vite:

```bash
npm install
npm run dev
```

Para gerar a versão de produção:

```bash
npm run build
npm run preview
```

## Onde editar

- **Cores e fontes:** variáveis no topo de `styles.css` (`:root`).
- **Comentários dos livros:** procure por `COMENTÁRIOS DE ...` dentro de cada
  página de livro e substitua o bloco `.comments__placeholder` pelo texto real.
- **Botão “Não” que foge:** script no final de `index.html`.
