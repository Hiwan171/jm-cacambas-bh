# JM Caçambas BH · site novo

Astro 7 + Three.js + GSAP + Lenis. Conceito e sistema visual em [DESIGN.md](DESIGN.md).

## Rodar

```bash
npm install
npm run dev          # http://localhost:4321
npm run build        # gera dist/ (site estático)
npm run preview      # serve o build
```

## Onde mexer

| O quê | Arquivo |
|---|---|
| Todo o texto do site, telefones, e-mails, CNPJ, links sociais | `src/data/site.ts` |
| Fotos | `src/assets/photos/` + `src/data/photos.ts` |
| Caminhão 3D (montagem, fases da entrega, câmera) | `src/scene/truck.ts` (objeto `RIG` e `PHASE`) |
| Coreografia do hero (nota do pix, "5 m³", tomada azul) | `src/motion/hero.ts` |
| Regras de horário do hipercentro (status ao vivo + grade) | `src/data/rules.ts` |
| Cores, fontes, escala | `src/styles/tokens.css` |

## Modelos 3D

Os 6 GLBs originais do Meshy (332 MB) foram otimizados para `public/models/` (2,5 MB no total):
simplificação de malha, texturas WebP 512–1024 px e compressão Meshopt. Para reprocessar, ver
`../_tools/opt2.sh`.

## Antes de publicar

- Substituir o texto provisório de `/politica-de-privacidade/`.
- Colocar as URLs reais de Instagram, Facebook e Youtube em `src/data/site.ts`.
- A página de calibração do caminhão fica em `../_tools/debug-truck.astro` (copie para `src/pages/` quando precisar).
- Deploy: qualquer host estático (Vercel, Netlify, Cloudflare Pages). Pasta de saída: `dist/`.
