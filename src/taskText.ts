/** Plain Portuguese for a task's outcome codes. Shared by the ticket page and the example runner. */
export const TASK_ERRORS: Record<string, string> = {
  model_contract: "O modelo respondeu fora do formato esperado. Tente analisar de novo.",
  provider_unavailable: "O provedor do modelo está indisponível ou no limite de uso agora. Tente de novo em alguns minutos.",
  budget_unavailable: "O orçamento da demonstração não permite outra análise agora.",
  retrieval_refused: "A base de conhecimento não trouxe fontes seguras para este ticket.",
  execution_limit: "A análise passou do limite de tempo ou de tokens.",
  timeout: "A análise demorou demais. Tente de novo.",
  dependency_failure: "Um serviço interno não respondeu. Tente de novo.",
  authorization_expired: "A autorização da análise expirou. Inicie de novo.",
  authorization_failure: "Sem permissão para concluir a análise.",
  invalid_input: "A análise não pôde ser concluída com os dados deste ticket.",
};

export function describeTaskError(code: string, showCode = true): string {
  const message = `Falha na análise: ${TASK_ERRORS[code] ?? "erro interno do serviço."}`;
  return showCode ? `${message} (código: ${code})` : message;
}

/** Why the run went to a person: the sources had no answer, or an agent asked for human review. */
export function escalationNote(result: { stop_reason?: string }): string {
  return result.stop_reason === "no_evidence"
    ? "Encaminhado para um atendente: a base de conhecimento não tem um artigo que responda a este ticket."
    : "Encaminhado para um atendente: os agentes pediram revisão humana deste ticket.";
}
