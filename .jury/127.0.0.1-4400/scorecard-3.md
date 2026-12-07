# JM Caçambas BH: nota do júri (rodada 3)
Estimativa, sem afiliação com a Awwwards. Crítico independente e novo (não viu as rodadas anteriores), 6 páginas, build de produção, 06/12/2026.
Rodadas anteriores: scorecard-1.md, scorecard-2.md.

**A ideia, como o crítico leu:** um site de locação de caçambas em BH contado pela própria caçamba pintada da empresa. Um poliguindaste 3D conduz a rolagem pelos materiais, pela regra de horário do Hipercentro e pelo aviso antigolpe ("Só confie no que está pintado na caçamba"). O trapézio da caçamba se repete no loader, no cursor, nos botões, nas máscaras e no 404 "vaga vazia".

**Nota do crítico: 7.05** (0.4×7 + 0.3×6.5 + 0.2×8 + 0.1×7)
**Estimativa do júri: cerca de 8.2** (crítico + 1.1; desvio medido em só dois Sites of the Day, ambos vencedores)
**Faixa pela estimativa:** faixa de Site of the Day (7.2 ou mais)

| Critério | R1 | R2 | R3 | Evidência principal da rodada 3 |
|---|---|---|---|---|
| Design (40%) | 7 | 7 | 7 | Sistema forte e três composições de destaque (home d-04, contato d-03, 404). Contra: fotos da galeria borradas; cenas fixadas vazias no celular |
| Usabilidade (30%) | 6 | 6 | **6.5** | Ganhou com o movimento reduzido limpo e os contatos na primeira tela. Contra: loader do celular de 2,8 a 3,9 s; páginas longas no celular |
| Criatividade (20%) | 8 | 8 | 8 | Oito momentos específicos do assunto, do loader em m³ ao 404 "vaga vazia" |
| Conteúdo (10%) | 6 | 7 | 7 | 5 m³, pix no CNPJ na entrega, horários, regras antigolpe, política LGPD real. Contra: fotos fracas e cards de uma linha |

| Desenvolvedor | R1 | R2 | R3 | Evidência |
|---|---|---|---|---|
| Semântica/SEO | 8 | 8 | 8 | 0 FAIL, 0 WARN; um h1 por página; 404 real |
| Animações | 7 | 7 | **7.5** | Transição de página contínua; noHoverChange e colorOnly vazios; o trapézio envolve o alvo no hover |
| Acessibilidade | 6 | 7 | 7 | 0 violações axe; foco visível |
| WPO | 6 | 6 | **7** | LCP do celular entre 2,03 e 2,36 s; CLS 0; JS 71 KB gz |
| Responsivo | 5 | 6 | **6.5** | overflowX e smallTargets zerados; cenas fixadas ainda pobres no celular |
| Markup/Metadados | 7 | 8 | 7.5 | Nomes acessíveis com ruído ("3295-6000 3295-6000", "→" lido em voz alta) |

## O que mudou nesta rodada
- **Conteúdo:** "barata e confiável" e o "especializada em…" repetido foram trocados por fatos do site original (5 m³, pedido pelo WhatsApp, pix no ato da entrega, descarte em local legalizado). Prazo, bairros e período de locação não constam em lugar nenhum e não foram inventados.
- **Quadros vazios:**
  - home: a caçamba já não fica sozinha no vermelho, porque o título "Só confie no que está pintado" entra com o giro.
  - galeria: as fotos voltam assim que saem da faixa, e a grade fica completa em 55% em vez de 92%.
- **Fitas do contato:** ficam paradas e legíveis por uma janela cerca de 6× maior. Depois desta avaliação a saída também mudou: as fitas caem e somem no lugar, sem deslizar de lado, então nenhum quadro corta a frase.
- **Cursor:**
  - a tag "LIGAR" encosta ao lado do link e não cobre mais o número de baixo (servicos/h-05);
  - o trapézio envolve o conteúdo do link (logo, texto).
- **Contraste:** "Fale agora com um de nossos consultores." passou a asfalto sobre concreto.
- **Diferencial:**
  - o número grande não aparece mais "fantasma" antes da pintura;
  - o texto dos cards entra durante o spray, não depois.
- **Celular:** modelos leves em models/m/ (1,76 MB contra 2,91 MB).
- **Host:** `.htaccess` e `_headers` com gzip/brotli para .glb e cache permanente em /_astro/.
- **JS:**
  - as seções abaixo da dobra viraram um chunk separado, iniciado depois do loader (bundle principal: 244 KB → 182 KB crus);
  - no celular lento a intro letra por letra é pulada e a página aparece inteira.

## Medido (rodada 2 → rodada 3)
- Audit: 0 FAIL / 0 WARN → 0 FAIL / 0 WARN
- axe serious: 0 → 0 · smallTargets: 0 → 0 · noHoverChange: 0 → 0
- FPS no celular:
  - home 60 → 60
  - a-empresa 60 → 60
  - servicos 60 → 60
  - contato 38 → 43
- LCP no celular:
  - home 2268 → 2148 ms
  - a-empresa 2144 → 2080 ms
  - servicos 2524 → 2360 ms
  - contato 2108 → 2068 ms
- Loader no celular (primeira visita, medido pelo shoot):
  - home 3750 → 3941 ms
  - a-empresa 3717 → 3327 ms
  - servicos 3941 → 3532 ms
  - contato 3096 → 2837 ms
  - No meu probe (mesma CPU 4×, 4G a 1,6 Mbps) o loader da home termina em cerca de 3,04 s, contra 3,9 s antes da divisão do JS.
- Modelos 3D no celular: 2,91 MB → 1,76 MB
- **Atenção:** o servidor local de medição não comprime nada (o JS vai com 182 KB e o CSS com 92 KB crus). Num host com gzip/brotli o primeiro carregamento no celular transfere cerca de metade disso.

## Contestações (verificadas por mim, fora do crítico)
- `skipLinkFirst: false`: falso positivo, como nas rodadas anteriores. O script procura "skip" em inglês; o primeiro foco é "Pular para o conteúdo" → #main com tabindex="-1" (k-01).
- "Toda página crawleada mostra o loader, o pulo por sessionStorage não funciona": cada página é aberta num contexto novo do navegador. Numa mesma visita o loader aparece só na primeira página (verificado na rodada 2).
- "COMUNICADO JM rosa sobre vermelho" (contato m-03, home m-04): o quadro pegou o fade-in. Parado, o texto fica em #F4F4F1 com opacidade 1 (estilo computado a 55% da página).
- "Fitas cortadas em contato/m-04": era o quadro da saída lateral. Corrigido depois da avaliação (as fitas caem e somem sem cortar o texto).
- "Cenas 3D congeladas no celular": as capturas pulam direto para frações da página numa CPU 4× mais lenta. Rolando de forma contínua, as cenas renderizam (varredura gradual: cidade, loja, entrega, galeria).

## Próximas correções (rodada 3)
1. [Responsivo/Usabilidade] Cenas fixadas no celular: há trechos longos com só o caminhão (home m-02/m-03, servicos m-03 a m-05). Encurtar os pins no celular ou levar a etiqueta e a foto de cada etapa para dentro do quadro fixado.
2. [Design/Conteúdo] Fotos da galeria borradas (frames de vídeo com céu estourado). Só se resolve com fotos novas da frota: pedir ao cliente fotos nítidas com pelo menos 1600 px de largura.
3. [Design/Acessibilidade] a-empresa d-02: SEGURANÇA e EXPERIÊNCIA em azul escuro sobre azul nos cards inativos; no m-01 o 3295-6000 gigante não aparece e sobra azul vazio.
4. [Markup] Nomes acessíveis: o link "3295-6000 3295-6000" (cópia decorativa sem aria-hidden) e a seta "→" lida em voz alta em "Pedir pelo WhatsApp →".
5. [Design] contato d-06: os rótulos pintados na caçamba (WHATSAPP / FIXO / E-MAILS) se perdem na textura no desktop.
6. [Design] servicos d-03: um "03" fantasma atrás de "02 MADEIRA"; servicos d-02 com metade do quadro vazia antes de o caminhão entrar.
7. [Animações] contato no celular a 43 fps (pior quadro de 917 ms) na cena das caçambas: limitar o DPR a 1,5 no celular.
8. [Design] home d-07: "Fale agora com um de nossos consultores." não divide a linha de base com o CTA e os telefones.

Não avaliado: o que screenshots não mostram (a sensação do motion, o som).
