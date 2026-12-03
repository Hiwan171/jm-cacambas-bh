# JM Caçambas BH — DESIGN.md

## Phase 0 · Brief

- **Subject:** JM Caçambas BH, locação de caçambas estacionárias de 5 m³ em Belo Horizonte MG.
  Frota própria de poliguindastes vermelhos, caçambas azuis com o telefone pintado em estêncil amarelo.
- **Audience:** moradores em reforma, comércios, construtoras de BH. Gente com pressa, muitas vezes no celular, na obra.
- **Job of the site:** (1) pedir a caçamba (WhatsApp / telefone) em segundos; (2) proteger o cliente de golpes
  (canais oficiais, pagamento só no ato da entrega via pix CNPJ); (3) explicar regras: o que pode ir na caçamba,
  horários do hipercentro.
- **Assets:** 6 GLBs Meshy do caminhão em peças (carroceria, braços do poliguindaste, patola, roda simples,
  rodado duplo, caçamba). Fotos reais do site antigo (baixa resolução, WhatsApp). Copy do site antigo: mantida.
- **Language:** pt-BR. **Constraint:** a copy é mantida; só rótulos de interface são novos.
- **Goal:** Awwwards SOTD submission.

## Phase 1 · Concepts

| | Idea | Anchor | Signature | O / F / Fe / P |
|---|---|---|---|---|
| A. Process: **A entrega** | O site faz o que a JM faz: o poliguindaste chega, desce a caçamba na sua frente e vai embora; o resto da página é lido na caçamba | o caminhão real da JM e a regra "pagamento no ato da entrega, assim que a caçamba estiver posicionada no local" | scroll opera o poliguindaste: patolas descem, braços giram, a caçamba pousa | 4 / 5 / 3 / 2 |
| B. Material: **A caçamba é o outdoor** | A JM pinta o telefone em estêncil amarelo em cada caçamba azul; o site é pintado como elas | caçambas reais com "3295-6000" no aço azul | números de telefone como display, pintados com spray ao entrar | 4 / 5 / 5 / 1 |
| C. Place: **Das 20h às 7h** | O hipercentro de BH só recebe caçamba à noite; o site segue o relógio de BH | regra real de horário da Zona Hipercentral | a cena escurece conforme o horário real | 4 / 4 / 3 / 2 |

**Pick: A as structure, B as the art direction.** A gives the signature and the page order (chegada →
colocação → uso → regras → retirada); B gives palette, type and texture straight from JM's own steel.
**Steal from C:** a live "Hipercentro agora" status computed from the published hours (real information).

### Concept Card
```
Idea:        O site entrega uma caçamba: o poliguindaste vermelho chega, desce a caçamba azul de 5 m³
             na sua frente e vai embora; tudo depois disso é lido no aço pintado.
Metaphor:    Uma entrega numa rua de BH + a pintura das caçambas da JM (aço azul, estêncil amarelo).
Signature:   Hero em sticky stage (Three.js): o scroll opera o caminhão. Patolas descem, braços giram
             para trás, a caçamba pousa no asfalto, o caminhão sai, a câmera entra no aço azul,
             que vira o fundo da seção seguinte. Um driver (p 0→1) controla tudo.
Emotion:     Peso e confiança. Máquina pesada fazendo um serviço preciso.
Motion verb: "baixar e assentar": coisas descem com peso e assentam firmes (lento no início,
             parada seca com um assentamento curto). Nada flutua.
Screenshot:  A caçamba azul pousada no asfalto, cotas técnicas desenhadas em volta, "5 m³" gigante
             em estêncil e a nota do pagamento no ato da entrega.
```

## Phase 2 · Art direction

### Palette (from the truck, the caçamba and the street)
| Role | Name | Hex | Source |
|---|---|---|---|
| ground | concreto | `#d9d8d3` | calçada / concreto de BH, cinza neutro (não creme) |
| ink | asfalto | `#141517` | asfalto, pneus |
| muted | cimento | `#55575a` | AA 4.7:1 on concreto |
| field | azul caçamba | `#1c3d93` | aço das caçambas JM |
| accent | amarelo estêncil | `#f5c518` | tinta do telefone pintado (only on azul or asfalto) |
| alert | vermelho poliguindaste | `#c8231a` | caminhão; used only for the golpe warning + prohibited marks |
| line | — | `rgb(20 21 23 / .16)` | hairlines |

Text color follows one variable per section tone (`data-tone="concreto|azul|asfalto|vermelho"`).
Contrast: amarelo on azul 5.9:1, white on azul 9.6:1, white on vermelho 5.6:1, asfalto on concreto 14:1.

### Type
- **Display — Big Shoulders Stencil (900/800):** the same stencil voice painted on the caçambas. Always uppercase,
  leading 0.8–0.86, tracking 0 to -0.01em (stencil bridges merge if tighter). Phone numbers are display type.
- **Text & UI — Archivo (variable wdth 62–125):** body 400 at 100 width, 16–18 px, 1.5 leading.
  "Plaqueta" labels: Archivo 650 at **wdth 125**, uppercase, 12–13 px, +0.06em, like stamped equipment plates.
- Tabular figures for phones, hours, CNPJ.

### Grid & rhythm
12 columns, fluid gutter. Hanging lines: col 1, col 5, col 9 (everything starts on one of these).
Section moods: hero (sticky stage), field (full-bleed azul), tight index, night (asfalto), alarm (vermelho),
airy gallery, finale.

### Shape
Radius 0 everywhere. One shape rule: **the caçamba trapezoid**. Primary buttons and image frames cut
their two bottom corners (clip-path chamfer), echoing the caçamba profile. The page transition and the
loader use the same trapezoid.

### Motion language
- `ease.out` expo.out for reveals; `ease.inOut` expo.inOut for curtains; custom **`carga`**
  (`M0,0 C0.55,0 0.3,1 1,1` + small settle) for anything that is "set down".
- Big things slow (curtain 0.9 s, caçamba descent scrubbed), small things fast (hover 0.35 s).
- **Hover treatments (one per role):**
  - Primary CTA (WhatsApp / ligar): fill floods up from the bottom like paint filling the chamfered box, label rolls.
  - Nav: letter roll (stencil feel comes from the clip), current page keeps a painted bar under it.
  - Service rows: row lifts its photo out of a trapezoid mask and the title slides 1 col.
  - Inline/utility: underline at rest that thickens.
- **Idle:** the truck idles (engine vibration ±0.4 mm-scale, exhaust shimmer none), camera breathes with the pointer
  (±1.5°). Pauses off screen; still under reduced motion.

### Continuity
- **Loader:** a trapezoid outline (the caçamba profile) fills with azul from the bottom while the
  model and fonts load; counter reads `0,0 m³ → 5,0 m³`. Exit: the filled shape drops like a load and the
  loader lifts. ≤ 2.6 s; the hero text is real HTML (LCP), the model never blocks the loader past the cap.
- **Page transition:** a blue caçamba trapezoid slides in from the right edge, covers the page, then
  continues out to the left, like a caçamba being carried past the camera. 0.8 s each way.
- **Hero intro:** truck drives in from the right and brakes to a stop (small pitch forward, settle).

### Composition plan (desktop)
```
HERO (sticky, 320svh)           concreto
┌──────────────────────────────────────────────────────────┐
│ JM▮            A Empresa  Serviços  Contato  [Orçamento]  │
│ BEM VINDO                                                 │
│ LOCAÇÃO DE                                                │
│ CAÇAMBAS ████████ (mega stencil, truck in front) ████████ │
│                                             EM BH         │
│   ═══ 3D: poliguindaste + caçamba, ground shadow ═══      │
│ (31) 3295-6000 · (31) 9 9683-8836      Role para descarregar│
└──────────────────────────────────────────────────────────┘
 p.10 patolas ▸ p.20–.55 braços giram, caçamba pousa ▸ nota "pagamento no ato da entrega"
 p.62–.80 caminhão sai, cotas + "5 m³" ▸ p.80–1 câmera entra no aço azul

DIFERENCIAL (azul field, ribs like the caçamba side)
│ 3295-6000 painted huge across (tel link)                   │
│ ─────────── rib ───────────                                │
│ SOLICITE ONLINE (stencil, col1–6)      text col 9–12       │
│ ─────────── rib ───────────                                │
│ SEGURANÇA                              text                │
│ EXPERIÊNCIA                            text                │

SERVIÇOS (concreto, index list with photo in trapezoid)
│ Nossas soluções                                            │
│ Aluguel de Caçambas ............................ [photo]   │
│ Caçambas Estacionárias ......................... [photo]   │
│ Descarte Responsável ........................... [photo]   │
│ DEPOSITAMOS SEU ENTULHO EM LOCAL LEGALIZADO! (statement)   │

MATERIAIS (concreto → split)
│ ACEITOS: 3 photos in caçamba frames   │ PROIBIDOS: list,   │
│ Poda e Capina / Madeira / Entulho     │ red stencil ✕      │

HIPERCENTRO (asfalto, night)
│ ZONA HIPERCENTRAL         [● Agora: liberado / fechado]    │
│ 20H ÀS 7H  dias úteis     (huge stencil numerals)          │
│ 14H SÁB. ÀS 7H SEG.       LIVRE NOS FERIADOS               │

COMUNICADO (vermelho alarm)
│ ATENÇÃO!!!! CUIDADO COM GOLPES (mega)                     │
│ canais oficiais table │ texto do comunicado em 2 colunas   │
│ PIX CNPJ 47.667.567/0001-80                                │

GALERIA (concreto, gallery wall, irregular)
FINALE / FOOTER (asfalto): "Fale com a gente", big phone, institucional, localização, atendimento
```
Mobile: hero sticky 240svh, camera framed from a rear 3/4 so the long truck fits 390 px; Diferencial ribs stack;
Serviços rows show their photo inline; Proibidos list in 2 columns; footer stacks.

### Genericness test (what changed)
- Generic construction site → yellow/black hazard stripes. **Removed:** yellow only appears as JM's own
  stencil paint on blue/asphalt; no hazard tape anywhere.
- Generic 3D hero → model spinning on a turntable. **Changed:** the model performs the real job (operating
  the poliguindaste) and leaves.
- Generic SaaS three cards for "Diferencial". **Changed:** horizontal bands separated by the caçamba's steel ribs.
- Generic loader % → cubic meters, inside the caçamba profile.

### Pages
`/` home · `/a-empresa` · `/servicos` · `/contato` · `/politica-de-privacidade` · `404` ("Vaga vazia":
the dashed outline where a caçamba should be).

## Build notes & QA decisions

- **Stack:** Astro 7 (static, the motion is the product, no app features) + Three.js for the real 3D
  (lazy-loaded; on phones it starts after the loader) + GSAP/SplitText + Lenis on one ticker.
- **Models:** 6 Meshy GLBs, 332 MB → 2.5 MB (meshoptimizer simplify, WebP 512–1024, Meshopt). Assembled
  in code at real scale (truck 9 m, wheels 1.04 m, caçamba 3.4 m); rig constants in `src/scene/truck.ts`.
- **The loader never waits for the model.** It tracks fonts (1.0 s floor, 1.5 s cap, ~0.7 s exit). The
  truck "arrives" whenever the model is ready, which is what a delivery does anyway.
- **Idle:** the home hero moves at rest (engine idle shake, camera breathing with the pointer). Inner pages
  are deliberately still at rest: their life is in hovers, the painted-number reveal and the page
  transition. This is a decision, not an omission.
- **Annotations** (pix note, 5 m³, standard sentence) are placed in JS from the projected caçamba, clamped
  to the viewport, so the composition holds from 390 px to ultra-wide.
- **The blue takeover** is the caçamba's projected side (a trapezoid) expanding to the viewport, so the
  next section literally starts on the caçamba's steel.
- **QA tool notes:** the skip link "Pular para o conteúdo" is the first focus stop; `shoot.mjs` only matches
  English labels, so it reports `skipLinkFirst: false`. Hover pairs on full-bleed targets (the painted
  number, service rows) can capture the "rest" frame with the pointer still inside the element.

## Hero, revisão 1 (com o cliente)

- Título nunca sobreposto: no desktop "LOCAÇÃO DE CAÇAMBAS" ocupa uma linha na faixa acima do caminhão,
  tamanho = min(largura / 9.05, 18svh); "EM BH" alinhado ao fim da linha, no vazio à direita da traseira.
  A câmera do desktop mira 0,55 m mais alto (look0.y 2.0) para o caminhão ficar de 34% a 77% da altura.
  O celular continua empilhado (já era limpo). Tentativa descartada: contorno do título por cima do 3D (ficou "grosso").
- Pintura da frota na caçamba (src/scene/paint.ts): decals projetados na malha a partir das fotos reais
  ("3295-6000" amarelo em estêncil, JM, CNPJ, 2022, refletor laranja), com desgaste.

## Logo (revisão com o cliente)

- A logo é a original da JM, idêntica à do site antigo: vetorizada da arte original
  (`site/.../2023/05/Imagem-do-WhatsApp-...jpg`, bloco "JM / CAÇAMBAS") com `_tools/logo-trace.cjs` (potrace).
  Arquivo: `public/img/logo-jm.svg`. Nunca recolorir nem redesenhar. O azul dela (#3e4095) é o da marca
  e convive com o azul do site. Favicon = só o "JM" da mesma arte.

## Serviços (home): "caçambas no braço"

- `ServicosRail.astro` + `motion/rail.ts`. A seção trava (sticky, altura = 100svh + largura extra do trilho)
  e o scroll corre um trilho horizontal. Cada serviço é uma foto com recorte de caçamba pendurada por
  duas correntes num gancho que corre no trilho; é um pêndulo amortecido movido pela velocidade do trilho
  (atrasa quando acelera, balança e assenta quando para), com um balanço mínimo em repouso.
  Entrada: as correntes descem e a caçamba assenta com um pequeno quique ("baixar e assentar").
  Número do serviço pintado em amarelo estêncil, como na caçamba real.
- Sem JS / movimento reduzido: lista vertical (foto + texto), sem trilho, correntes ou balanço.
- `/servicos/` continua com a versão detalhada vertical (`Servicos.astro`).

## Hero, revisão 2: entrar na caçamba

- Fim do hero (push): a câmera sobe por cima da caçamba pousada e mergulha até o fundo de aço.
  Quando o fundo já ocupa a tela inteira, ele é tingido com o azul exato da página (plano 3D unlit,
  sem tone mapping) e o azul do DOM assume por baixo, invisível. Sem polígono 2D por cima do 3D.
  No celular o tingimento entra mais tarde (tela vertical, fundo estreito nesse eixo).

## Materiais: "a carga"

- `Materiais.astro` + `motion/carga.ts` + modo `carga` de `scene/truck.ts` + `scene/load.ts`.
  Seção travada (540svh desktop, 480svh celular). O caminhão entra enquanto o palco chega (vindo dos
  Serviços), para em 3 pontos pintados no asfalto (01, 02, 03) e recebe cada material: galhos e folhas,
  tábuas, tijolos e concreto (peças instanciadas, low-poly, guiadas pelo scroll, reversíveis).
  A suspensão abaixa com o peso. A câmera muda de ângulo a cada parada. O card do material (foto real +
  nome em estêncil) narra cada parada; no fim o caminhão sai carregado e a lista de proibidos entra item a item.
- Sem WebGL / movimento reduzido / Save-Data: o layout estático de antes (3 fotos + lista).

## Materiais proibidos: o quadro

- Quando o caminhão sai, o 3D (rua, marcações) some e o palco inteiro vira um quadro de avisos:
  "MATERIAIS PROIBIDOS" numa linha de ponta a ponta ("PROIBIDOS" em vermelho de aviso) e os 10 itens
  em placas (5×2 desktop, 2×5 celular), cada X vermelho carimbado em sequência pelo scroll.

## Galeria: o laço puxado (referência: trionn.com)

- `Galeria.astro` + `motion/gallery.ts`, CSS 3D com `matrix3d` (as fotos continuam `<img>` reais).
  Seção travada (420svh desktop, 380svh celular). As fotos (5 reais da frota + "A Empresa", mais cópias
  aria-hidden para a fita ter comprimento) ficam encostadas numa só fita, um caminho em 3D.
  O scroll puxa a fita (as fotos correm por ela) e o caminho muda de forma: laço fechado e inclinado em
  volta do título → S aberto que entra grande pela esquerda, passa sob o título e sobe varrendo até sair
  pelo canto superior direito, torcendo. Cada foto é orientada pela tangente + torção do caminho.
  Depois as fotos saem da fita uma a uma para a grade 3×2 (2×3 no celular) e o título sobe para cabeçalho.
- Sem JS / movimento reduzido: a grade direto.
- Foto nova: `frota.jpg` (frota no pátio), tirada da captura do site antigo.
