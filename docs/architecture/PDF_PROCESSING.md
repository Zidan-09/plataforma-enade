# Arquitetura de Processamento de PDFs

## 1. Objetivo

Extrair automaticamente numeração, enunciados e alternativas de PDFs de
provas do ENADE, preservando ordem e associação. A extração é assistiva:
todo resultado deve passar por revisão administrativa antes de integrar
o banco oficial de questões.

## 2. Estratégia inicial

-   `pdfjs-dist`: leitura de páginas, texto e posições quando
    disponíveis.
-   `Tesseract.js`: OCR de páginas ou regiões sem texto utilizável.
-   Parser determinístico: identificação de padrões de questão e
    alternativas.
-   Revisão humana: correção de resultados ambíguos ou incompletos.

Não utilizar IA generativa como dependência obrigatória da primeira
versão.

## 3. Pipeline

1.  Receber arquivo.
2.  Validar extensão, MIME real, tamanho (máx. 20MB) e integridade
    (magic bytes `%PDF-`).
3.  Criar registro `PdfImport` com status PENDING e `contentHash`
    SHA-256 (sem retenção do binário, conforme ADR-007).
4.  Guardar o bytes somente em diretório temporário até a revisão.
5.  Ler o PDF página por página (máx. 1000 páginas).
6.  Avaliar qualidade/quantidade de texto extraído.
7.  Aplicar extração textual nas páginas adequadas.
8.  Aplicar OCR somente onde necessário.
9.  Normalizar texto sem perder referência à página e ordem.
10. Identificar questões, enunciados e alternativas, filtrando questões
    com elementos não textuais (ADR-006).
11. Registrar resultados, alertas e status.
12. Disponibilizar revisão administrativa.
13. Após revisão, enviar questões ao fluxo de Questions e **expurgar o
    binário temporário** (gatilho: conclusão da revisão).

## 3.1. Filtro de questões não textuais

Conforme ADR-006, a extração processa apenas questões 100% textuais.
Questões que possuam figuras, imagens, tabelas ou qualquer elemento não
textual são **ignoradas** no pipeline.

No momento da detecção de cada questão, o processamento deve:

-   Avaliar se a região da questão contém elementos gráficos (imagens,
    tabelas, diagramas, formulários, etc.).
-   Se contiver, marcar a questão como **ignorada** com motivo explícito
    (`NON_TEXTUAL_CONTENT`), sem tentar extrair enunciado ou
    alternativas.
-   Questões textuais no mesmo PDF continuam sendo extraídas
    normalmente.
-   Questões ignoradas permanecem em estado intermediário para auditoria e
    contagem, mas **não podem ser aprovadas** como questões oficiais na
    revisão administrativa.

A heurística de detecção deve ser registrada e ajustada contra um
conjunto representativo de PDFs reais, para minimizar falsos
positivos (ex.: ícones pequenos interpretados como figura) e falsos
negativos (ex.: elemento gráfico mal detectado pelo pdfjs).

## 4. Parser

O parser deve: - Reconhecer padrões de numeração configuráveis. -
Reconhecer rótulos de alternativas (A, B, C, D, E e variações
suportadas). - Preservar quebras de parágrafo relevantes. - Associar
alternativas à questão correta. - Detectar questões incompletas e
numeração duplicada. - Registrar página de origem. - Evitar assumir que
todo marcador de letra é uma alternativa. - Detectar elementos não
textuais (imagens, tabelas, figuras) e marcar a questão como ignorada
com motivo (`NON_TEXTUAL_CONTENT`), sem tentar extrair seu conteúdo.

O parser deve ser testado com PDFs reais variados. Não presumir um único
layout para todas as edições do ENADE.

## 5. Estados

`PENDING → PROCESSING → COMPLETED`

Em falha: `PROCESSING → FAILED`. Deve existir operação explícita de
retry, com controle para evitar dois processamentos simultâneos do mesmo
import.

`COMPLETED` significa que o pipeline terminou, não que as questões foram
aprovadas.

## 6. Desempenho e precisão

RNF02 estabelece até 30 segundos para PDF compatível com até 50
questões. Medir: - tempo total; - tempo de extração textual; - tempo de
OCR; - número de páginas; - memória máxima; - quantidade de questões
detectadas.

RNF03 estabelece precisão mínima de 90%. Definir dataset de referência
revisado manualmente e medir separadamente: - detecção de questões; -
identificação de enunciados; - identificação de alternativas; -
associação correta entre questão e alternativas.

Não declarar conformidade sem dataset, metodologia e resultados
documentados.

## 7. Segurança de arquivos

-   Validar conteúdo real, não confiar apenas no nome/extensão.
-   Limites do MVP: 20MB e 1000 páginas por arquivo.
-   Rejeitar arquivos corrompidos ou protegidos por senha se não houver
    suporte.
-   Não executar conteúdo ativo incorporado.
-   Sem retenção do binário (ADR-007): temporário até a revisão, com
    expurgo garantido na conclusão da revisão; paths derivados do
    importId, nunca do nome original.
-   Restringir upload e revisão a ADMIN autenticado no servidor.
-   Aplicar timeout, limites de memória e proteção contra abuso.

## 8. Execução assíncrona

Não manter uma requisição HTTP aberta durante OCR.

O upload cria um registro e dispara o trabalho. A execução deve ter: -
identificador idempotente; - lock/controle de concorrência; - retry
limitado; - timeout; - status persistido; - logs estruturados.

A Vercel tem limites de duração e recursos que variam por plano e
configuração. Validar o cenário real. Se o worker não cumprir os
requisitos, executar somente o worker em serviço compatível separado,
mantendo o restante da aplicação no Next.js.

## 9. Decisões pendentes

-   Mecanismo de fila/execução assíncrona (MVP executa na requisição;
    extrair para worker se estourar limites da Vercel).
-   Suporte a PDF protegido por senha.
-   Estratégia de renderização das páginas para OCR.
-   Conjunto de PDFs de referência para avaliação.

Decisões resolvidas: sem object storage (ADR-007); limites 20MB e
1000 páginas.
