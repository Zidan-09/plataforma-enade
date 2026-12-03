/**
 * Opções de divulgação após a finalização (RN06: independentes entre si).
 * Usado no cadastro e na edição de metadados da prova.
 */
export function DisclosureOptions({
  defaultShowAnswerKey = false,
  defaultShowPerformance = false,
}: {
  defaultShowAnswerKey?: boolean;
  defaultShowPerformance?: boolean;
}) {
  return (
    <fieldset className="field-group">
      <legend>Divulgação após a finalização</legend>
      <label className="check-row">
        <input type="checkbox" name="showAnswerKey" defaultChecked={defaultShowAnswerKey} />
        <span>
          Divulgar gabarito
          <span className="check-hint">Após a entrega, o aluno vê a alternativa correta de cada questão.</span>
        </span>
      </label>
      <label className="check-row">
        <input type="checkbox" name="showPerformance" defaultChecked={defaultShowPerformance} />
        <span>
          Divulgar desempenho
          <span className="check-hint">Após a entrega, o aluno vê a nota e os acertos. Independe do gabarito.</span>
        </span>
      </label>
    </fieldset>
  );
}
