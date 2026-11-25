export type ParsedAlternative = {
  label: string;
  content: string;
};

export type ParsedQuestion = {
  detectedNumber: number | null;
  statement: string;
  alternatives: ParsedAlternative[];
  page: number;
  /** Questão sem texto extraído em página com imagem: figura provável. */
  probablyNonTextual: boolean;
  alerts: string[];
};

export type ParsedPage = {
  pageNumber: number;
  text: string;
  hasImage: boolean;
};

// "QUESTÃO 12 ..." / "QUESTAO 12 ..." (ENADE marca as questões assim).
const QUESTION_PREFIXED = /^\s*QUEST[ÃA]O\s+(\d{1,3})\s*[.)\-–:]?\s*(.*)$/;
// "QUESTÃO" sozinha na linha (quebra de linha do extrator); o número
// vem na linha seguinte.
const QUESTION_PREFIXED_BARE = /^\s*QUEST[ÃA]O\s*$/;
// "QUESTÃO DISCURSIVA ..." (sem número).
const QUESTION_DISCURSIVE = /^\s*QUEST[ÃA]O\s+(DISCURSIVA.*)$/i;
// Numeração genérica "12. ..."/"12) ...": só vale como questão após a
// primeira QUESTÃO do documento (antes disso é capa/instruções).
const QUESTION_NUMBERED = /^\s*(\d{1,3})\s*[.)\-–:]\s*(.*)$/;
// "TEXTO 1 ...": material de apoio da questão seguinte, nunca questão.
// Maiúsculo + número obrigatório para não capturar palavras comuns.
const SUPPORT_TEXT = /^\s*TEXTO\s+(\d{1,3})\b\s*(.*)$/;
const ALTERNATIVE_START = /^\s*\(?([A-E])\)?\s*[.)\-–:]\s*(.+)\s*$/;
// ENADE 2025: "A   texto" (letra + 2 ou mais espaços, sem pontuação).
const ALTERNATIVE_SPACED = /^\s*([A-E])\s{2,}(.+)\s*$/;
// Seção de percepção do aluno no fim do caderno: não são questões.
const SURVEY_SENTINEL =
  /AVALIAÇÃO GLOBAL DA PROVA|QUESTION[ÃA]RIO DE PERCEP[ÇÃA]O/i;
// Lixo de diagramação: marca d'água, cabeçalhos com marca, código de
// barras, "Área livre".
const WATERMARK_RUN = /(ENADE\s?20\d{2}){2,}/;
const PAGE_HEADER = /^(FORMAÇÃO GERAL|COMPONENTE ESPECÍFICO|ADMINISTRAÇÃO)\b.*ENADE\s?20\d{2}/;
const BARCODE = /^\*[^*\n]+\*$/;
const FREE_AREA = /^Área livre$/i;
// Slug de diagramação InDesign ("R18012025 - 18_Administracao.indb ...").
const INDESIGN_SLUG = /\.indb\b/;

function isBoilerplate(line: string): boolean {
  return (
    WATERMARK_RUN.test(line) ||
    PAGE_HEADER.test(line) ||
    BARCODE.test(line) ||
    FREE_AREA.test(line) ||
    INDESIGN_SLUG.test(line)
  );
}

function matchAlternative(line: string): { label: string; content: string } | null {
  const punct = line.match(ALTERNATIVE_START);
  if (punct) return { label: punct[1], content: (punct[2] ?? "").trim() };
  const spaced = line.match(ALTERNATIVE_SPACED);
  if (spaced && (spaced[2] ?? "").trim()) {
    return { label: spaced[1], content: spaced[2].trim() };
  }
  return null;
}

function matchQuestionStart(line: string): {
  number: number | null;
  rest: string;
} | null {
  const prefixed = line.match(QUESTION_PREFIXED);
  if (prefixed) return { number: Number(prefixed[1]), rest: (prefixed[2] ?? "").trim() };
  const discursive = line.match(QUESTION_DISCURSIVE);
  if (discursive) return { number: null, rest: discursive[1].trim() };
  return null;
}

/**
 * Parser determinístico (ADR-004): numeração, enunciado e alternativas
 * A–E preservando ordem e página. Heurística v2 calibrada contra PDF
 * ENADE real (Administração 2025):
 * - questão começa em "QUESTÃO N" (ou "QUESTÃO DISCURSIVA"); numeração
 *   genérica antes da primeira QUESTÃO é capa/instruções e é descartada;
 * - blocos "TEXTO N" são apoio e anexados à questão seguinte;
 * - linha numerada dentro de questão ainda sem alternativas é
 *   continuação do enunciado (itens/tabelas/citações), não nova questão.
 */
export function parseQuestionsFromPages(pages: ParsedPage[]): ParsedQuestion[] {
  const questions: ParsedQuestion[] = [];
  let current: ParsedQuestion | null = null;
  let currentAlt: ParsedAlternative | null = null;
  let started = false;
  let pendingBarePrefix = false;
  let support: string[] = [];
  // Linhas após um marcador TEXTO, antes da próxima questão: parte do
  // bloco de apoio.
  let inSupport = false;
  const seenNumbers = new Set<number>();

  const pushCurrent = () => {
    if (!current) return;
    finalizeQuestion(current, seenNumbers);
    questions.push(current);
    current = null;
    currentAlt = null;
  };

  const startQuestion = (
    number: number | null,
    rest: string,
    page: number,
    hasImage: boolean,
  ) => {
    pushCurrent();
    inSupport = false;
    started = true;
    const statement = [...support, rest].filter(Boolean).join("\n\n");
    support = [];
    current = {
      detectedNumber: number,
      statement,
      alternatives: [],
      page,
      probablyNonTextual: false,
      alerts: hasImage ? ["IMAGE_ON_PAGE"] : [],
    };
    currentAlt = null;
  };

  outer: for (const page of pages) {
    // Página com imagem e sem nenhum texto: provável página
    // digitalizada/figura — sem o que parsear aqui (OCR trata em outra
    // etapa); apenas ignora a página vazia.
    const lines = page.text.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (SURVEY_SENTINEL.test(line)) break outer;
      if (isBoilerplate(line)) continue;

      const qMatch = matchQuestionStart(line);
      if (qMatch) {
        pendingBarePrefix = false;
        startQuestion(qMatch.number, qMatch.rest, page.pageNumber, page.hasImage);
        continue;
      }

      if (QUESTION_PREFIXED_BARE.test(line)) {
        pendingBarePrefix = true;
        continue;
      }

      if (pendingBarePrefix) {
        // Número na linha seguinte a "QUESTÃO", com ou sem pontuação.
        const bareNumber = line.match(/^\s*(\d{1,3})\b\s*(.*)$/);
        pendingBarePrefix = false;
        if (bareNumber) {
          startQuestion(
            Number(bareNumber[1]),
            (bareNumber[2] ?? "").trim().replace(/^[.)\-–:]\s*/, ""),
            page.pageNumber,
            page.hasImage,
          );
          continue;
        }
      }

      const numbered = line.match(QUESTION_NUMBERED);
      if (numbered) {
        if (!started) {
          // Capa/instruções antes da primeira questão: descarta.
          continue;
        }
        if (current && current.alternatives.length === 0) {
          // Item numerado dentro do enunciado (lista, tabela, citação):
          // continuação, não nova questão.
          current.statement += current.statement ? ` ${line}` : line;
          continue;
        }
        pushCurrent();
        inSupport = false;
        started = true;
        const statement = [...support, (numbered[2] ?? "").trim()].filter(Boolean).join("\n\n");
        support = [];
        current = {
          detectedNumber: Number(numbered[1]),
          statement,
          alternatives: [],
          page: page.pageNumber,
          probablyNonTextual: false,
          alerts: page.hasImage ? ["IMAGE_ON_PAGE"] : [],
        };
        currentAlt = null;
        continue;
      }
      pendingBarePrefix = false;

      const supportMatch = line.match(SUPPORT_TEXT);
      if (supportMatch) {
        if (current && current.alternatives.length > 0) {
          // Apoio da PRÓXIMA questão após questão completa: fecha a
          // atual para não contaminar a última alternativa.
          pushCurrent();
        }
        if (current && !current.statement) {
          // "TEXTO N" abrindo a questão (padrão ENADE: apoio antes do
          // enunciado): anexa ao enunciado em vez de quebrar.
          current.statement = line;
        } else if (!current) {
          support.push(line);
          inSupport = true;
        } else {
          current.statement += ` ${line}`;
        }
        continue;
      }

      const aMatch = current ? matchAlternative(line) : null;
      if (aMatch && current) {
        currentAlt = { label: aMatch.label, content: aMatch.content };
        current.alternatives.push(currentAlt);
        continue;
      }

      // Linha de continuação: completa a alternativa ou o enunciado.
      // Texto órfão fora de questão (cabeçalho/rodapé) é descartado,
      // exceto continuação de bloco de apoio.
      if (currentAlt) {
        currentAlt.content += ` ${line}`;
      } else if (current) {
        current.statement += current.statement ? ` ${line}` : line;
      } else if (inSupport) {
        support.push(line);
      }
    }
    // Não fecha a questão no fim da página: ENADE usa 2 colunas e
    // questões podem continuar na página seguinte.
  }
  pushCurrent();

  // Marca questões sem texto em páginas com imagem como não textuais.
  for (const q of questions) {
    const page = pages.find((p) => p.pageNumber === q.page);
    if (page?.hasImage && !q.statement && q.alternatives.length === 0) {
      q.probablyNonTextual = true;
    }
  }
  return questions;
}

function finalizeQuestion(q: ParsedQuestion, seen: Set<number>): void {
  if (q.detectedNumber != null) {
    if (seen.has(q.detectedNumber)) {
      q.alerts.push("DUPLICATE_NUMBER");
    } else {
      seen.add(q.detectedNumber);
    }
  }
  // Discursiva (sem número) nunca tem alternativas: sem alerta.
  if (q.alternatives.length === 0 && q.detectedNumber != null) {
    q.alerts.push("INCOMPLETE_NO_ALTERNATIVES");
  }
  const labels = q.alternatives.map((a) => a.label);
  if (new Set(labels).size !== labels.length) {
    q.alerts.push("DUPLICATE_ALTERNATIVE_LABEL");
  }
}
