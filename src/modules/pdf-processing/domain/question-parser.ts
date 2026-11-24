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

const QUESTION_PREFIXED = /^\s*QUEST[ÃA]O\s+(\d{1,3})\s*[.)\-–:]?\s*(.*)$/;
const QUESTION_NUMBERED = /^\s*(\d{1,3})\s*[.)\-–:]\s*(.*)$/;
const ALTERNATIVE_START = /^\s*\(?([A-E])\)?\s*[.)\-–:]\s*(.+)\s*$/;

function matchQuestionStart(line: string): {
  number: number;
  rest: string;
} | null {
  const prefixed = line.match(QUESTION_PREFIXED);
  if (prefixed) return { number: Number(prefixed[1]), rest: (prefixed[2] ?? "").trim() };
  const numbered = line.match(QUESTION_NUMBERED);
  if (numbered) return { number: Number(numbered[1]), rest: (numbered[2] ?? "").trim() };
  return null;
}

/**
 * Parser determinístico (ADR-004): numeração, enunciado e alternativas
 * A–E preservando ordem e página. Heurística v1 a ajustar contra PDFs
 * reais (ver ADR-006 e plano de validação RNF03).
 */
export function parseQuestionsFromPages(pages: ParsedPage[]): ParsedQuestion[] {
  const questions: ParsedQuestion[] = [];
  let current: ParsedQuestion | null = null;
  let currentAlt: ParsedAlternative | null = null;
  const seenNumbers = new Set<number>();

  const pushCurrent = () => {
    if (!current) return;
    finalizeQuestion(current, seenNumbers);
    questions.push(current);
    current = null;
    currentAlt = null;
  };

  for (const page of pages) {
    // Página com imagem e sem nenhum texto: provável página
    // digitalizada/figura — sem o que parsear aqui (OCR trata em outra
    // etapa); registra alerta agregado na questão sentinela? Não:
    // apenas ignora a página vazia.
    const lines = page.text.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const qMatch = matchQuestionStart(line);
      const aMatch = line.match(ALTERNATIVE_START);

      if (qMatch) {
        pushCurrent();
        current = {
          detectedNumber: qMatch.number,
          statement: qMatch.rest,
          alternatives: [],
          page: page.pageNumber,
          probablyNonTextual: false,
          alerts: page.hasImage ? ["IMAGE_ON_PAGE"] : [],
        };
        currentAlt = null;
        continue;
      }

      if (aMatch && current) {
        currentAlt = { label: aMatch[1], content: aMatch[2].trim() };
        current.alternatives.push(currentAlt);
        continue;
      }

      // Linha de continuação: completa a alternativa ou o enunciado.
      if (currentAlt) {
        currentAlt.content += ` ${line}`;
      } else if (current) {
        current.statement += current.statement ? ` ${line}` : line;
      }
      // Texto fora de qualquer questão é descartado (cabeçalho/rodapé).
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
  if (q.alternatives.length === 0) {
    q.alerts.push("INCOMPLETE_NO_ALTERNATIVES");
  }
  const labels = q.alternatives.map((a) => a.label);
  if (new Set(labels).size !== labels.length) {
    q.alerts.push("DUPLICATE_ALTERNATIVE_LABEL");
  }
}
