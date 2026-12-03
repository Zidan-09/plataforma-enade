type Severity = "error" | "warning" | "info";

const ALERT_DICT: Record<string, { severity: Severity; label: string; hint: string }> = {
  IMAGE_ON_PAGE: {
    severity: "warning",
    label: "Contém figura",
    hint: "Há imagem na região desta questão. Confira se o enunciado faz sentido sem a figura antes de aprovar.",
  },
  INCOMPLETE_NO_ALTERNATIVES: {
    severity: "error",
    label: "Sem alternativas",
    hint: "Nenhuma alternativa foi detectada. Complete na correção manual antes de concluir a revisão.",
  },
  DUPLICATE_NUMBER: {
    severity: "warning",
    label: "Numeração duplicada",
    hint: "Outra questão com este número já apareceu nesta importação. Confira a ordem.",
  },
  DUPLICATE_ALTERNATIVE_LABEL: {
    severity: "warning",
    label: "Alternativa repetida",
    hint: "Há dois rótulos iguais entre as alternativas. Corrija e confira o gabarito.",
  },
};

const SEVERITY_ICON: Record<Severity, string> = {
  error: "✕",
  warning: "!",
  info: "i",
};

export function alertInfo(code: string): { severity: Severity; label: string; hint: string } {
  return (
    ALERT_DICT[code] ?? {
      severity: "info" as Severity,
      label: code,
      hint: "",
    }
  );
}

export function worstSeverity(alerts: string[]): Severity | null {
  let worst: Severity | null = null;
  for (const code of alerts) {
    const s = alertInfo(code).severity;
    if (s === "error") return "error";
    if (s === "warning") worst = "warning";
    else if (!worst) worst = "info";
  }
  return worst;
}

/**
 * Faixa de aviso + chips por alerta (revisão de extração).
 * Rótulo amigável em PT-BR com o código técnico ao lado (auditoria).
 */
export function AlertChips({ alerts }: { alerts: string[] }) {
  if (alerts.length === 0) return null;
  return (
    <div className="alert-band" role="status">
      <ul className="chip-list">
        {alerts.map((code) => {
          const info = alertInfo(code);
          return (
            <li key={code} className={`chip chip-${info.severity}`} title={info.hint || code}>
              <span aria-hidden="true">{SEVERITY_ICON[info.severity]}</span>{" "}
              {info.label}
              <code className="chip-code">{code}</code>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
