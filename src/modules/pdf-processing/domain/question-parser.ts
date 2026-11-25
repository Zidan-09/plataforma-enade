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

/** Caixa de imagem em pontos, user space do PDF (origem inferior-esquerda). */
export type ImageBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Linha de texto com sua posição vertical (mesma unidade de ImageBox). */
export type TextLine = {
  text: string;
  y: number;
};

export type ParsedPage = {
  pageNumber: number;
  text: string;
  hasImage: boolean;
  /** Opcional: geometria para atribuição por questão (extrator real). */
  images?: ImageBox[];
  /** Alinhado 1:1 com text.split(/\r?\n/) quando presente. */
  lines?: TextLine[];
};

/** Lado mínimo (pt) para uma imagem contar como relevante. */
export const MIN_IMAGE_SIDE_PT = 15;
/** Margem vertical (pt) ao testar sobreposição imagem × questão. */
export const IMAGE_OVERLAP_MARGIN_PT = 24;

/** Verdadeiro quando a imagem tem tamanho de figura (não filete/ornamento). */
export function isRelevantImage(box: ImageBox): boolean {
  return box.width >= MIN_IMAGE_SIDE_PT && box.height >= MIN_IMAGE_SIDE_PT;
}

/** Verdadeiro quando a faixa vertical da questão toca a imagem. */
export function imageOverlapsQuestion(
  box: ImageBox,
  yMin: number,
  yMax: number,
  margin = IMAGE_OVERLAP_MARGIN_PT,
): boolean {
  return yMin - margin <= box.y + box.height && box.y <= yMax + margin;
}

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
  /AVALIAÇÃO GLOBAL DA PROVA|QUESTION[ÃA]RIO DE PERCEP[ÇC][ÃA]O/i;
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

type Current = {
  q: ParsedQuestion;
  yMin: number;
  yMax: number;
  /** Falso quando alguma linha não tem Y (fallback: alerta por página). */
  yOk: boolean;
  pages: Set<number>;
};

/**
 * Parser determinístico (ADR-004): numeração, enunciado e alternativas
 * A–E preservando ordem e página. Heurística v2 calibrada contra PDF
 * ENADE real (Administração 2025):
 * - questão começa em "QUESTÃO N" (ou "QUESTÃO DISCURSIVA"); numeração
 *   genérica antes da primeira QUESTÃO é capa/instruções e é descartada;
 * - blocos "TEXTO N" são apoio e anexados à questão seguinte;
 * - linha numerada dentro de questão ainda sem alternativas é
 *   continuação do enunciado (itens/tabelas/citações), não nova questão.
 * - ADR-008: IMAGE_ON_PAGE só quando uma imagem relevante se sobrepõe
 *   à faixa vertical da questão (fallback conservador: por página quando
 *   sem geometria).
 */
export function parseQuestionsFromPages(pages: ParsedPage[]): ParsedQuestion[] {
  const questions: ParsedQuestion[] = [];
  // Estado mutável em objeto (não em `let` capturado): narrowing de
  // propriedade reseta a cada chamada, evitando o never do TS 5.9 em
  // releituras após closures que atribuem.
  const st = {
    current: null as Current | null,
    currentAlt: null as ParsedAlternative | null,
    started: false,
    pendingBarePrefix: false,
    inSupport: false,
  };
  let support: string[] = [];
  const seenNumbers = new Set<number>();
  const pageByNumber = new Map(pages.map((p) => [p.pageNumber, p]));

  const markImageAlert = (cur: Current) => {
    const touched = [...cur.pages]
      .map((n) => pageByNumber.get(n))
      .filter((p): p is ParsedPage => !!p);
    const withGeometry = touched.filter((p) => (p.lines?.length ?? 0) > 0);
    if (withGeometry.length > 0 && cur.yOk) {
      const relevant = withGeometry.flatMap((p) => p.images ?? []).filter(isRelevantImage);
      if (relevant.some((b) => imageOverlapsQuestion(b, cur.yMin, cur.yMax))) {
        if (!cur.q.alerts.includes("IMAGE_ON_PAGE")) cur.q.alerts.push("IMAGE_ON_PAGE");
      }
      return;
    }
    // Fallback conservador (ex.: páginas montadas à mão nos testes):
    // qualquer imagem na página mantém o alerta.
    if (touched.some((p) => p.hasImage || (p.images?.length ?? 0) > 0)) {
      if (!cur.q.alerts.includes("IMAGE_ON_PAGE")) cur.q.alerts.push("IMAGE_ON_PAGE");
    }
  };

  const pushCurrent = () => {
    if (!st.current) return;
    markImageAlert(st.current);
    finalizeQuestion(st.current.q, seenNumbers);
    // Questões vazias são mantidas: o post-pass marca probablyNonTextual
    // e o use-case as registra como ignoradas (ADR-006/auditoria).
    questions.push(st.current.q);
    st.current = null;
    st.currentAlt = null;
  };

  const startQuestion = (number: number | null, rest: string, page: number) => {
    pushCurrent();
    st.inSupport = false;
    st.started = true;
    const statement = [...support, rest].filter(Boolean).join("\n\n");
    support = [];
    st.current = {
      q: {
        detectedNumber: number,
        statement,
        alternatives: [],
        page,
        probablyNonTextual: false,
        alerts: [],
      },
      yMin: Number.POSITIVE_INFINITY,
      yMax: Number.NEGATIVE_INFINITY,
      yOk: true,
      pages: new Set([page]),
    };
    st.currentAlt = null;
  };

  const noteY = (page: ParsedPage, lineIndex: number) => {
    const cur = st.current;
    if (!cur) return;
    cur.pages.add(page.pageNumber);
    const y = page.lines?.[lineIndex]?.y;
    if (typeof y !== "number" || Number.isNaN(y)) {
      cur.yOk = false;
      return;
    }
    if (y < cur.yMin) cur.yMin = y;
    if (y > cur.yMax) cur.yMax = y;
  };

  outer: for (const page of pages) {
    // Página com imagem e sem nenhum texto: provável página
    // digitalizada/figura — sem o que parsear aqui (OCR trata em outra
    // etapa); apenas ignora a página vazia.
    const lines = page.text.split(/\r?\n/);
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li].trim();
      if (!line) continue;
      if (SURVEY_SENTINEL.test(line)) break outer;
      if (isBoilerplate(line)) continue;
      if (st.current) noteY(page, li);

      const qMatch = matchQuestionStart(line);
      if (qMatch) {
        st.pendingBarePrefix = false;
        startQuestion(qMatch.number, qMatch.rest, page.pageNumber);
        continue;
      }

      if (QUESTION_PREFIXED_BARE.test(line)) {
        st.pendingBarePrefix = true;
        continue;
      }

      if (st.pendingBarePrefix) {
        // Número na linha seguinte a "QUESTÃO", com ou sem pontuação.
        const bareNumber = line.match(/^\s*(\d{1,3})\b\s*(.*)$/);
        st.pendingBarePrefix = false;
        if (bareNumber) {
          startQuestion(
            Number(bareNumber[1]),
            (bareNumber[2] ?? "").trim().replace(/^[.)\-–:]\s*/, ""),
            page.pageNumber,
          );
          continue;
        }
      }

      const numbered = line.match(QUESTION_NUMBERED);
      if (numbered) {
        if (!st.started) {
          // Capa/instruções antes da primeira questão: descarta.
          continue;
        }
        const curN = st.current;
        if (curN && curN.q.alternatives.length === 0) {
          // Item numerado dentro do enunciado (lista, tabela, citação):
          // continuação, não nova questão.
          curN.q.statement += curN.q.statement ? ` ${line}` : line;
          continue;
        }
        pushCurrent();
        startQuestion(Number(numbered[1]), (numbered[2] ?? "").trim(), page.pageNumber);
        continue;
      }
      st.pendingBarePrefix = false;

      const supportMatch = line.match(SUPPORT_TEXT);
      if (supportMatch) {
        let curS = st.current;
        if (curS && curS.q.alternatives.length > 0) {
          // Apoio da PRÓXIMA questão após questão completa: fecha a
          // atual para não contaminar a última alternativa.
          pushCurrent();
          curS = st.current;
        }
        if (curS && !curS.q.statement) {
          // "TEXTO N" abrindo a questão (padrão ENADE: apoio antes do
          // enunciado): anexa ao enunciado em vez de quebrar.
          curS.q.statement = line;
        } else if (!curS) {
          support.push(line);
          st.inSupport = true;
        } else {
          curS.q.statement += ` ${line}`;
        }
        continue;
      }

      const curA = st.current;
      const aMatch = curA ? matchAlternative(line) : null;
      if (aMatch && curA) {
        const alt = { label: aMatch.label, content: aMatch.content };
        curA.q.alternatives.push(alt);
        st.currentAlt = alt;
        continue;
      }

      // Linha de continuação: completa a alternativa ou o enunciado.
      // Texto órfão fora de questão (cabeçalho/rodapé) é descartado,
      // exceto continuação de bloco de apoio.
      const curC = st.current;
      if (st.currentAlt) {
        st.currentAlt.content += ` ${line}`;
      } else if (curC) {
        curC.q.statement += curC.q.statement ? ` ${line}` : line;
      } else if (st.inSupport) {
        support.push(line);
      }
    }
    // Não fecha a questão no fim da página: ENADE usa 2 colunas e
    // questões podem continuar na página seguinte.
  }
  pushCurrent();

  // Marca questões sem texto em páginas com imagem relevante como não
  // textuais (fallback: qualquer imagem, como antes).
  for (const q of questions) {
    const page = pages.find((p) => p.pageNumber === q.page);
    if (!page || q.statement || q.alternatives.length > 0) continue;
    const images = page.images ?? [];
    if (images.length > 0 ? images.some(isRelevantImage) : page.hasImage) {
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
