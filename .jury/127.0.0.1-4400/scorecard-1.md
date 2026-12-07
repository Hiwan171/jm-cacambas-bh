# JM Caçambas BH: nota do júri
Estimativa, sem afiliação com a Awwwards. Crítico independente (cego: só screenshots e medições), 6 páginas (home, a-empresa, servicos, contato, politica-de-privacidade, 404), build de produção em 127.0.0.1:4400, 06/12/2026.

**A ideia, como o crítico leu:** a caçamba azul da própria empresa vira a interface: loader enchendo em m³, cursor em forma de caçamba, imagens recortadas no formato da caçamba, transição de página com o painel e o telefone em estêncil, 404 como "vaga vazia", e um caminhão 3D atravessando BH com as regras de horário ao vivo e o alerta de golpe.

**Nota do crítico: 6.8** (0.4×Design 7 + 0.3×Usabilidade 6 + 0.2×Criatividade 8 + 0.1×Conteúdo 6, na escala rígida do crítico)
**Estimativa do júri: cerca de 7.9** (crítico + 1.1; desvio medido em só dois Sites of the Day)
**Faixa pela estimativa:** dentro da faixa de Site of the Day (7.2 ou mais). O desvio de +1.1 só foi medido em sites vencedores, então leia como teto otimista enquanto os bloqueios mobile abaixo existirem.

| Critério | Nota | Evidência |
|---|---|---|
| Design (40%) | 7 | Sistema tipográfico claro (estêncil + grotesca + eyebrows), paleta tirada da caçamba real (home/d-01, servicos/d-01). Composições fortes: home/r-02, contato/d-05, 404/d-01. Perde pontos com colisões do header (contato/d-02, d-05; servicos/d-02), card 03 vazio (a-empresa/d-02), galeria borrada com a coluna direita vazia (home/d-06) |
| Usabilidade (30%) | 6 | CTA e telefone em todas as páginas (home/m-01, contato/m-01), reduced motion completo (home/r-01). Contra: loader de 3,1 a 3,7 s no celular (mobile.loaderMs 3678), telas mortas no mobile (servicos/m-04, m-05), a tag "LIGAR" cobre o número no hover (home/h-02-hover) |
| Criatividade (20%) | 8 | O conceito comanda layout, motion e os momentos-assinatura: loader em m³, cursor de caçamba (home/h-03-hover), transição de marca (a-empresa/d-90), "CARGA 3 DE 3" (servicos/d-04), relógio da regra de BH (home/d-04), "VAGA VAZIA" (404/d-01). Feito sob medida, não é template |
| Conteúdo (10%) | 6 | Copy real e útil: horários legais, materiais aceitos/recusados, aviso de golpe com canais oficiais, CNPJ. Contra: placeholder no ar ("Texto provisório…" em politica-de-privacidade/d-01), "SEGURANCA" e "CACAMBA LIBERADA" sem Ç, frases repetidas (audit), as mesmas 5 fotos borradas em duas páginas |

| Desenvolvedor | Nota | Evidência |
|---|---|---|
| Semântica/SEO | 8 | audit.txt: 0 FAIL; title único e um h1 por página; o 404 responde 404 de verdade |
| Animações/Transições | 7 | Transição de marca contínua (d-90 a/b/c → d-92); noHoverChange e colorOnly vazios em todas as páginas; os CTAs inundam de cor. Contra: contato mobile.scrollFps 34, cenas com scroll que deixam viewports vazios (a-empresa/d-04, servicos/d-05) |
| Acessibilidade | 6 | Foco visível (home/k-01..04), reduced motion sem texto escondido. Contra: axe serious label-content-name-mismatch ×7 (button[data-hiper-day]), skipLinkFirst false, invisibleFocus em "Pedir pelo WhatsApp →" (a-empresa), nomes acessíveis duplicados |
| WPO | 6 | 891 KB na página mais pesada, 91 KB de JS gz, CLS ≤ 0.02. Contra: LCP 2604 ms em servicos no mobile; LCP da home = div.loader__count; loader > 3 s em todas as páginas |
| Responsivo | 5 | Sem overflow, heroes mobile bem compostos. Contra: telas em branco ou pretas no celular (home/m-03, a-empresa/m-04 e m-05, servicos/m-04 e m-05), smallTargets 7 na home e 5 em contato |
| Markup/Metadados | 7 | 0 FAIL no audit; perde 1 ponto pelos nomes duplicados em keyboard.stops |

## Correções, da que mais sobe a nota para a que menos
1. [Responsivo/Usabilidade] **Cenas mobile vazias.** home/m-03 (cinza, só "RUMO AO HIPERCENTRO"), a-empresa/m-04 e m-05 (só "CARREGANDO A CAÇAMBA"), servicos/m-05 (tela inteira preta): os pins do caminhão e da rua não renderizam nada a 390 px. Abaixo de 768 px, mostre um poster estático de cada cena ou encurte cada pin para no máximo 1 viewport, com o rótulo e o conteúdo na mesma tela. *Verifiquei nos screenshots: é real. Vale confirmar num celular físico se o WebGL entra atrasado ou nem entra (glOn false em a-empresa e servicos).*
2. [WPO/Usabilidade] **Loader longo no celular.** mobile.loaderMs 3678 na home e 3,1 a 3,7 s nas internas, e o LCP vira o contador do loader. Limite a 1,2 s na primeira visita e pule o loader na navegação interna, já que a transição d-90 cobre isso.
3. [Acessibilidade] Faça cada aria-label de button[data-hiper-day] começar pelo texto visível; aponte o skip link para #main com tabindex="-1"; dê estilo de foco a "Pedir pelo WhatsApp →"; ponha aria-hidden no span duplicado dos botões que rolam o texto.
4. [Conteúdo] Coloque a política de privacidade real no lugar de "Texto provisório…"; troque "SEGURANCA" → "SEGURANÇA" e "CACAMBA LIBERADA" → "CAÇAMBA LIBERADA"; tire as frases repetidas sobre golpe em / e /contato/.
5. [Design] Header fixo por cima do conteúdo (contato/d-02, d-05; servicos/d-02): scroll-margin/padding-top ≥ 110 px nas seções ou uma faixa sólida no header ao rolar. Em a-empresa/d-06, tire o rótulo de baixo da roda.
6. [Design] Preencha o card 03 de a-empresa/d-02 ou faça ele aparecer junto com os cards 01 e 02.
7. [Design/Conteúdo] Na galeria (home/d-06), centralize a segunda linha, coloque pelo menos 2 fotos nítidas e use fotos diferentes em cada página.
8. [Design] No hover, a tag "LIGAR" cobre o número (home/h-02-hover): ancore a tag abaixo da linha de base do texto.
9. [Responsivo] Alvos de toque pequenos ("A 326x13" ×2 na home, e o mesmo em contato): min-height 44 px.
10. [WPO] LCP de servicos no mobile: imagem do caminhão com fetchpriority="high", AVIF de 780 px, sem lazy.
11. [Animações] Contato rola a 34 fps no mobile: troque as sombras com blur das fitas por uma sombra pré-renderizada.

*Retirada da lista:* o crítico apontou "links da home não clicáveis" a partir de uma nota da ferramenta. Conferi no navegador: os 9 links do rodapé recebem o clique e a navegação fica no menu, que começa fechado. Falso positivo.

## Medido
- LCP mobile (4× CPU, 4G lento): home 2228, a-empresa 2096, servicos **2604**, contato 2124, privacidade 2064, 404 2028 ms. CLS máximo 0.02.
- Loader: desktop 1,8 a 2,5 s; mobile 3,1 a 3,7 s.
- FPS mobile: 59 a 60, exceto contato com **34**. FPS desktop de 4 a 12 é piso de GPU por software no headless, não é medição real.
- axe serious: 1 regra (label-content-name-mismatch ×7) em home e servicos.
- Overflow: nenhum. noHoverChange: 0. colorOnly: 0. invisibleFocus: 1 (a-empresa). skipLinkFirst: false em todas.
- Audit: 0 FAIL, 4 WARN (frases repetidas), página mais pesada com ~891 KB.

Não avaliado: o que screenshots não mostram (a sensação do motion, o som).
