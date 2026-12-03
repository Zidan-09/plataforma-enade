import { AttemptError, type AttemptErrorCode } from "../domain/attempt";

/**
 * Textos exibidos ao aluno para falhas de tentativa. As mensagens do domínio
 * são técnicas (minúsculas e internas); aqui ficam os textos de interface.
 */
const MESSAGES: Record<AttemptErrorCode, string> = {
  EXAM_NOT_PUBLISHED: "Esta prova não está disponível no momento.",
  ATTEMPT_FINISHED: "Esta tentativa já foi finalizada e não aceita mais alterações.",
  FOREIGN_QUESTION: "Esta questão não pertence à sua prova. Recarregue a página.",
  FOREIGN_ALTERNATIVE: "A alternativa escolhida não pertence a esta questão. Recarregue a página.",
  INCOMPLETE_ANSWERS: "Responda todas as questões antes de finalizar a prova.",
  ATTEMPT_NOT_FOUND: "Não encontramos esta tentativa. Volte à lista de provas.",
};

const FALLBACK_MESSAGE = "Não foi possível concluir a ação. Tente novamente.";

/**
 * Converte qualquer erro em texto seguro para o aluno. Erros que não são
 * de tentativa nunca expõem a mensagem original.
 */
export function attemptErrorMessage(err: unknown): string {
  if (err instanceof AttemptError) {
    return MESSAGES[err.code] ?? FALLBACK_MESSAGE;
  }
  return FALLBACK_MESSAGE;
}
