# ADR-008 — Atribuição de imagem por questão (refino do ADR-006)

-   **Status:** Accepted
-   **Data:** 2026-11-25
-   **Responsáveis:** equipe do projeto

## Contexto

O ADR-006 definiu que questões com elementos não textuais são ignoradas
e que o parser sinaliza `IMAGE_ON_PAGE`. A detecção era **por página**
(qualquer operador de imagem no `getOperatorList` do pdfjs marcava todas
as questões da página). Medição contra PDF ENADE real (Administração
2025, 40 páginas) mostrou o problema: a capa contém 171 micro-fatias de
imagem (checkboxes exibidos a ~10pt, fonte de 439px) e filetes de 2pt —
todos gerariam alerta, enquanto figuras reais (págs. 12–13, 2111px)
precisam ser sinalizadas. Tamanho-fonte engana; só a geometria de
exibição distingue.

## Decisão

O extrator coleta caixas de exibição das imagens (quadrado unitário da
imagem × matriz CTM vigente no `paintImage*`, em pontos, origem
inferior-esquerda) e a posição Y de cada linha de texto. O parser marca
`IMAGE_ON_PAGE` **somente quando uma imagem relevante se sobrepõe à
faixa vertical da questão** (margem de 24pt), e `probablyNonTextual`
exige imagem relevante (lado ≥ 15pt) na página.

Concretamente:

-   Imagem relevante: largura e altura ≥ 15pt (filetes, checkboxes e
    pontos degenerados são ignorados).
-   Sem geometria (ex.: páginas montadas à mão em testes), vale o
    fallback conservador anterior: qualquer imagem na página mantém o
    alerta (viés conservador: na dúvida, alerta).
-   Tamanho-fonte da imagem é ignorado (enganoso); vale só a exibição.
-   `OCR_REQUIRED` inalterado: página sem texto + qualquer imagem continua
    falhando explicitamente.

## Alternativas consideradas

-   **Só filtro de tamanho-fonte:** simples, mas fonte é enganosa
    (checkbox de 439px exibido a 10pt); rejeitada pela medição.
-   **Recorte e storage das figuras:** modelagem de mídia fora do escopo
    do MVP (ver ADR-006); não adotado.
-   **Margem zero (sobreposição estrita):** menos alertas, mas figura
    colada ao enunciado passaria despercebida; rejeitada pelo viés
    conservador.

## Consequências

### Positivas

-   Falsos positivos de ornamento/rodapé eliminados sem perder figuras
    reais (validado: 6 alertas verdadeiros mantidos no PDF real).
-   Calibragem é testável: fixtures pdf-lib com posições conhecidas
    prendem a semântica de coordenadas (user space, y-up).

### Negativas / riscos

-   Depende de semântica interna do pdfjs (`opList`, `save`/`restore`/
    `transform`); versão pinnada no lockfile — upgrade futuro exige
    rodar os testes de geometria.
-   Atribuição é por faixa vertical (2 colunas do ENADE podem gerar
    alerta em questão vizinha lateral — aceito pelo viés conservador).

## Validação

-   Unit: `isRelevantImage` (filete/ponto/ornamento ignorados),
    `imageOverlapsQuestion` (sobreposição, distância, margem).
-   Parser: figura sobre Q1 alerta só Q1; figura longe não alerta ninguém;
    ornamento sobre o texto não alerta; sem geometria, fallback por página.
-   Extrator real: fixture com imagem em (50,100,200×200) retorna a caixa
    exata; fim a fim próximo-alerta/longe-silêncio.
-   PDF real: 46 extraídas, 44 com alternativas, 6 `IMAGE_ON_PAGE` todos
    verdadeiros, 0 regressão.
