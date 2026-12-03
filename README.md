# JM Caçambas BH

Redesign do site da JM Caçambas BH.

| Pasta | O que é |
|---|---|
| `web/` | **Site novo** (Astro + GSAP + Three.js). Veja `web/README.md` e o conceito em `web/DESIGN.md`. |
| `site/`, `index.html`, `serve.py` | Cópia do site antigo, usada como referência de conteúdo e logo (`Como rodar.md`). |
| `_glb/`, `_glb2/` | Modelos 3D originais e otimizados do caminhão e da caçamba. |
| `_tools/` | Scripts auxiliares (traçado da logo, otimização dos GLB, página de debug do 3D). |

## Rodar o site novo

```bash
cd web
npm install
npm run dev      # http://localhost:4321
npm run build    # gera web/dist
```

Requer Node 20 ou mais novo.
