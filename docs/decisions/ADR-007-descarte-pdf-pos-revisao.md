# ADR-007 --- Extração sem retenção do PDF original

-   **Status:** Accepted
-   **Data:** 2026-11-24
-   **Responsáveis:** equipe do projeto

## Contexto

O pipeline inicial previa armazenar o PDF original em object storage
para reprocessamento, mas nenhum provedor foi escolhido e a retenção
permanente implica custo operacional, gestão de ciclo de vida e maior
superfície de dados. A decisão de produto é ler o PDF, guardar as
questões extraídas e descartar o binário após a revisão administrativa.

## Decisão

O binário do PDF vive somente em diretório temporário entre o upload e
a conclusão da revisão (`reviewedAt`). A conclusão da revisão é o
gatilho obrigatório do expurgo. Permanecem no banco apenas metadados
de auditoria (`originalFileName`, `contentHash` SHA-256, `pageCount`,
método e alertas) e o resultado estruturado (`ExtractedQuestion`).
Tetos do MVP: 20MB e 1000 páginas por arquivo.

## Alternativas consideradas

-   **Retenção permanente em object storage:** permite reprocessamento
    e auditoria forense, porém exige provedor, IAM, ciclo de vida e
    custo contínuo. Rejeitada para o MVP.
-   **Descarte imediato após extração:** mais simples, porém impede
    re-tentativa de extração antes da revisão sem reenvio. Rejeitada:
    o temporário até a revisão preserva retry com custo mínimo.
-   **Descarte após revisão (escolhida):** equilíbrio entre
    simplicidade e capacidade de retry/auditoria curta. Desvantagem:
    sem re-extração após melhoria futura do parser sem reenvio.

## Consequências

### Positivas

-   Sem dependência de S3/MinIO no MVP; custo zero de storage.
-   Menor superfície de dados (LGPD/minimização).
-   Auditoria curta preservada via hash e metadados.

### Negativas / riscos

-   Sem o original não há reprocessamento futuro nem debug forense;
    re-extração exige reenvio do arquivo.
-   Dataset de avaliação RNF02/RNF03 depende de fixtures versionadas,
    não de uploads de produção.

## Validação

-   Teste de integração: após `completePdfReview`, nenhum byte resta
    no diretório temporário.
-   Teste negativo: re-extração sem reenvio é impossível por desenho.
-   Revisar a decisão se o volume de reenvios por falha de extração
    se mostrar operacionalmente custoso.
