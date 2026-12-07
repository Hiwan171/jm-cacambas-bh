# JM Caçambas BH: nota do júri (rodada 2)
Estimativa, sem afiliação com a Awwwards. Crítico independente e novo (não viu a rodada 1), 6 páginas, build de produção, 06/12/2026.
Rodada anterior: scorecard-1.md.

**A ideia, como o crítico leu:** o dia de trabalho de uma caçamba em BH. O loader enche a caçamba em m³, o caminhão 3D sai do hero, passa pelos materiais que carrega e chega a uma loja do hipercentro com o relógio da regra ao vivo. Depois a caçamba falsa é isolada com fita de alerta e os contatos aparecem pintados na caçamba azul verdadeira.

**Nota do crítico: 6.9** (0.4×7 + 0.3×6 + 0.2×8 + 0.1×7)
**Estimativa do júri: cerca de 8.0** (crítico + 1.1; desvio medido em só dois Sites of the Day, ambos vencedores)
**Faixa pela estimativa:** faixa de Site of the Day (7.2 ou mais)

| Critério | Rodada 1 | Rodada 2 | Evidência principal da rodada 2 |
|---|---|---|---|
| Design (40%) | 7 | 7 | Sistema e composições fortes; quadros intermediários vazios (home/d-05, d-06, a-empresa/d-04) |
| Usabilidade (30%) | 6 | 6 | Loader de 3,1 a 3,9 s no celular; história 3D estática no celular lento |
| Criatividade (20%) | 8 | 8 | Conceito comanda tudo; "específico do assunto e novo" |
| Conteúdo (10%) | 6 | **7** | Política LGPD real, regras do hipercentro, verificador antigolpe |

| Desenvolvedor | Rodada 1 | Rodada 2 | Evidência |
|---|---|---|---|
| Semântica/SEO | 8 | 8 | 0 FAIL, 0 WARN |
| Animações | 7 | 7 | noHoverChange e colorOnly vazios; contato 38 fps no celular |
| Acessibilidade | 6 | **7** | 0 violações axe em todas as páginas (antes: 7 serious) |
| WPO | 6 | 6 | loader do celular > 2,6 s; LCP de serviços 2,52 s |
| Responsivo | 5 | **6** | smallTargets 0 (antes 14); a história 3D ainda não se adapta ao celular lento |
| Markup/Metadados | 7 | **8** | sem nomes duplicados |

## Medido (rodada 1 → rodada 2)
- Audit: 0 FAIL / 4 WARN → 0 FAIL / 0 WARN
- axe serious: 7 (home e servicos) → 0
- smallTargets (soma): 14 → 0 · invisibleFocus: 1 → 0
- FPS celular: home 59 → 60, a-empresa 60 → 60, servicos 60 → 60, contato 34 → 38
- LCP celular servicos: 2604 → 2524 ms (variou de 2368 a 2524 entre execuções)
- Loader celular (primeira visita): 3,1 a 3,7 s → 3,1 a 3,9 s; nas visitas seguintes da sessão o loader não aparece
- Modelos 3D: 3,64 MB → 2,91 MB (2,53 MB com gzip)

## Contestações (verificadas por mim, fora do crítico)
- "Links da home não clicáveis" (nota do --nav): falso positivo. Os 9 links do rodapé recebem o clique (elementFromPoint) e a navegação fica no menu fechado.
- `skipLinkFirst: false`: falso positivo. O script procura "skip" em inglês; o primeiro foco é "Pular para o conteúdo" apontando para #main com tabindex="-1" (k-01).
- "História 3D congelada no celular": as capturas pulam direto para 1/5, 2/5… da página numa CPU 4× mais lenta com 4G de 1,6 Mbps. O que aparece é o poster, que existe justamente para isso. Rolando de forma contínua, a história inteira renderiza no celular (montagem da cidade, loja, entrega).

## Próximas correções (rodada 2)
1. [Responsivo/Usabilidade] Celular lento: a história depende de 2,9 MB de modelos. Servir .glb com gzip/brotli no host; considerar uma versão mais leve dos modelos no celular.
2. [WPO] Loader da primeira visita no celular: limitado pelo download e boot de 88 KB gz de JS; dividir o bundle principal.
3. [Design] Quadros intermediários vazios: home/d-05 (campo vermelho com uma caçamba), home/d-06 (galeria pela metade), a-empresa/d-04.
4. [Responsivo] contato/m-04: a fita 01 corta "NÃO FALE COM NENHUM OUTRO NÚMERO" na borda direita a 390 px.
5. [Design] servicos/h-05: a tag "LIGAR" ainda cai sobre o segundo número, que fica logo abaixo; mover a tag para a direita do link.
6. [Acessibilidade] Texto cinza "Fale agora com um de nossos consultores." sobre concreto (home/d-07): escurecer.
7. [Conteúdo] Trocar a frase de SEO genérica ("barata e confiável") por fatos: tamanhos de caçamba, prazo de entrega, bairros atendidos, período de locação.

Não avaliado: o que screenshots não mostram (a sensação do motion, o som).
