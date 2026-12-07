# JM Caçambas BH: nota do júri (rodada 4)
Estimativa, sem afiliação com a Awwwards. Crítico independente e novo (não viu as rodadas anteriores), 6 páginas, build de produção, 06/12/2026.
Rodadas anteriores: scorecard-1.md, scorecard-2.md, scorecard-3.md.

**A ideia, como o crítico leu:** uma locadora de caçambas de BH contada como uma história de rolagem sobre o caminhão e a caçamba. O caminhão recolhe a "carga 1 de 3", espera as lojas fecharem às 20h e mostra as regras do Hipercentro numa porta de aço com relógio ao vivo. Depois alerta contra golpes com fita zebrada e uma caçamba laranja falsa, e pinta os contatos reais na própria caçamba. A fonte estêncil, o trapézio e as cores do caminhão amarram todas as páginas.

**Nota do crítico: 6.9** (0.4×7 + 0.3×6 + 0.2×8 + 0.1×7)
**Estimativa do júri: cerca de 8.0** (crítico + 1.1; desvio medido em só dois Sites of the Day, ambos vencedores)
**Faixa pela estimativa:** faixa de Site of the Day (7.2 ou mais)

| Critério | R1 | R2 | R3 | R4 | Evidência principal da rodada 4 |
|---|---|---|---|---|---|
| Design (40%) | 7 | 7 | 7 | 7 | Estêncil, trapézio e paleta consistentes; momentos fortes em home d-05, contato d-06 e home r-02. Contra: fotos da galeria; caçamba sozinha no cinza (home d-02); "placa cinza" em a-empresa d-02/d-03 |
| Usabilidade (30%) | 6 | 6 | 6.5 | **6** | Navegação clara, 404 com duas saídas, movimento reduzido legível. Contra: loader do celular de 3,3 a 3,8 s; "nenhum link clicável na home" (contestado abaixo); quadros vazios no celular |
| Criatividade (20%) | 8 | 8 | 8 | 8 | O conceito comanda o layout: carga 1 de 3, 20h no Hipercentro, caçamba falsa com fita, contatos pintados, 404 "vaga vazia", transição com o telefone em estêncil |
| Conteúdo (10%) | 6 | 7 | 7 | 7 | Números, CNPJ, pix na entrega, horários por dia, comunicado antigolpe, política real. Contra: "4,7 m³" contra "5 m³" (contestado); Segurança/Experiência genéricos; "8 hr às 18 hr" |

| Desenvolvedor | R1 | R2 | R3 | R4 | Evidência |
|---|---|---|---|---|---|
| Semântica/SEO | 8 | 8 | 8 | 8 | 0 FAIL, 0 WARN; um h1 e título único por página; 404 real |
| Animações | 7 | 7 | 7.5 | **7** | Transição contínua, CTAs com preenchimento, cursor em trapézio. Contra: "placa cinza" no meio da pintura; hover do WhatsApp do hero quase só cor |
| Acessibilidade | 6 | 7 | 7 | 7 | 0 violações axe; foco visível; movimento reduzido sem texto escondido |
| WPO | 6 | 6 | 7 | 7 | LCP do celular entre 2,03 e 2,38 s, CLS 0, JS 71 KB gz. Contra: loader de 3,3 a 3,8 s |
| Responsivo | 5 | 6 | 6.5 | **6** | Sem overflow nem alvos pequenos. Contra: servicos m-04/m-05 (caminhão num vazio preto), home m-02, contato m-03 |
| Markup/Metadados | 7 | 8 | 7.5 | **8** | 0 FAIL em OG/Twitter, favicon, alt e nomes acessíveis |

## O que mudou nesta rodada: o site ficou mais curto
| Página | Desktop antes → depois | Celular antes → depois |
|---|---|---|
| Home | 36,9 → 30,6 telas | 33,8 → 27,8 telas |
| A Empresa | 15,2 → 10,3 | 11,9 → 7,7 |
| Serviços | 13,2 → 12,2 | 13,2 → 12,3 |
| Contato | 9,2 → 7,3 | 8,9 → 7,2 |

- **Comunicado:** de 8,2 para 6,2 telas (celular de 7,3 para 5,5). As regras entram mais rápido e ficam paradas cerca de meia tela, em vez de uma tela inteira. O mergulho pela fechadura ficou um pouco mais curto, e o verificador ganhou um pouco mais de tempo na tela.
- **Final:** a cena 3D de 4,2 telas caiu para 2,7 (celular de 3,6 para 2,3). As fotos caindo e a câmera descendo ficaram. A entrega do caminhão, que repete a do hero, virou uma recapitulação curta. O contato agora fica parado cerca de meia tela para ser lido, em vez de 0,2.
- **Galeria:** de 5 para 3,6 telas. A grade parada no fim caiu de cerca de 1,3 tela para menos de 0,8. As fotos começam a voltar ainda com a faixa saindo, então não há quadro vazio entre as duas fases.
- **Materiais:** cerca de 1 tela por carga (antes cerca de 1,5).
- **Serviços:** 0,4 tela a menos no desktop e 0,7 no celular.
- **A Empresa:** sem o Final da home. A página termina na grade de fotos e no contato simples.
- **Rolagem parada no celular** (varredura de ¼ em ¼ de tela): o maior trecho sem mudança caiu de 1 tela para 0,5. Na Galeria, a rolagem parada caiu de 24% para 9%.

## Depois da avaliação (o crítico não viu)
- **servicos m-04/m-05, "caminhão num vazio preto": era real.** Num celular lento (CPU 4×, 4G a 1,6 Mbps), os modelos da loja terminam de baixar por volta de 19 s e a cena aparece por volta de 27 s. Até lá o palco mostrava a foto do caminhão sobre o fundo escuro. Agora a loja tem um pôster próprio, renderizado da própria cena (fachada, letreiro, relógio e caminhão; 115 KB no desktop, 50 KB no celular). Verificado no mesmo celular lento.
- **home d-02, "caçamba sozinha no cinza": era real** e já tinha aparecido na rodada 3. Entre a saída do texto do Diferencial e a entrada do título dos Serviços ficavam de 0,35 a 0,4 tela sem texto. Agora os dois se cruzam. Verificado em quadros de 0,1 tela no celular e no desktop.
- **Hover do WhatsApp do hero (h-02):** agora o número ganha o mesmo sublinhado desenhado dos telefones do rodapé.
- **"8 hr às 18 hr":** a notação de horas foi padronizada para 8h às 18h, 20h às 7h etc. em todo o site.
- **Final:** a cena 3D começa a carregar uma tela e meia antes da Galeria, porque a Galeria mais curta dá menos tempo para isso.

## Contestações (verificadas por mim, fora do crítico)
- **"Nenhum link da home pôde ser clicado":** falso positivo, que já aparecia na rodada 3. Na primeira tela da home o único link interno visível é o logo; os outros ficam atrás do botão MENU. Testei clicando de verdade: o link "A Empresa" do rodapé da home está desobstruído e navega para /a-empresa/.
- **"4,7 m³ no loader contra 5 m³ no texto":** o loader é um medidor que enche a caçamba até 5,0 m³; d-00 é o primeiro quadro, pego no meio da contagem.
- **`skipLinkFirst: false`:** falso positivo, como nas rodadas anteriores. O primeiro foco é "Pular para o conteúdo" (k-01).
- **Loader em toda página:** cada página é aberta num contexto novo do navegador.
- **`scrollFps` de 4 a 13 no desktop:** o próprio relatório avisa que é o piso de uma GPU por software.
- **"Placa cinza" em a-empresa d-02/d-03:** é o molde de estêncil no meio da pintura, de propósito. Mas, se num quadro parado parece defeito, vale tratar (item 4 abaixo).
- **contato m-03, fita cortada:** a fita está entrando pela lateral; o quadro pegou o movimento.

## Por que a nota caiu de 7.05 para 6.9
Usabilidade e Responsivo caíram meio ponto cada. O crítico citou o "link não clicável" (falso positivo, presente também na rodada 3), o vazio preto da loja no celular (real, já corrigido) e a caçamba sozinha (real, já corrigida). Markup subiu meio ponto. Cada rodada usa um crítico diferente, e uma variação de ±0,2 entre críticos é esperada. Os cortes de comprimento não aparecem como queixa em nenhum lugar do relatório.

## Próximas correções (rodada 4)
1. [WPO/Usabilidade] Loader do celular de 3,3 a 3,8 s. Encurtar o tempo máximo do loader no celular, para que o h1 vire o LCP.
2. [Design/Conteúdo] Fotos da galeria borradas e saturadas. Só se resolve com fotos novas da frota (pelo menos 1600 px). Uma alternativa provisória é dar às fotos um tratamento único (duotone azul e amarelo) para que pareçam parte da direção de arte.
3. [Conteúdo] Segurança e Experiência com texto genérico ("atua há anos no mercado"). Trocar por fatos (anos de empresa, tamanho da frota, local de descarte licenciado), que só o cliente pode dar.
4. [Design/Animações] a-empresa d-02/d-03: o molde de estêncil cinza translúcido parece artefato num quadro parado. Fazer o molde parecer chapa de aço (borda, rebites e sombra) ou encurtar o tempo em que ele fica sobre o texto.
5. [Design] contato d-06: na caçamba pintada, o "B" de JMCACAMBASBH parece um "3", e o e-mail perde nitidez. Aumentar a textura para 2048 px.
6. [Animações] contato no celular a 43 fps (pior quadro de 867 ms): limitar o DPR a 1,5 na cena das caçambas.

Não avaliado: o que screenshots não mostram (a sensação do motion, o som).
