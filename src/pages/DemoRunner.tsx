import { useEffect, useRef, useState } from "react";
import { Button, Panel } from "../ui";
import { describeError, type Api } from "../api/client";
import { ErrorNote } from "../components/Feedback";
import { FlowChart } from "../components/FlowChart";
import { approvalLink, currentDemoRun, rememberDemoRun, ticketLink } from "../demoSession";
import { PRESETS, demoCustomer, type Preset, type RunView } from "../flow";
import { describeTaskError, escalationNote } from "../taskText";

const POLL_MS = 2000;
const TERMINAL = new Set(["succeeded", "failed", "needs_approval", "expired"]);

const EMPTY: RunView = { ticketCreated: false, taskAccepted: false, status: null, error: null, result: null };

/** One click: pick an example, the console creates the ticket, starts the analysis and draws each stage as it happens. */
export function DemoRunner({ api, tenant, onCreated, guided = false }: { api: Api; tenant: string; onCreated: () => Promise<void>; guided?: boolean }) {
  const [restored] = useState(() => guided ? currentDemoRun() : null);
  const [run, setRun] = useState<RunView>(() => restored ? { ...EMPTY, ticketCreated: true, taskAccepted: true } : EMPTY);
  const [error, setError] = useState("");
  const [last, setLast] = useState<Preset | null>(() => PRESETS.find((preset) => preset.id === restored?.presetId) ?? null);
  const [busy, setBusy] = useState(Boolean(restored));
  const [ticketId, setTicketId] = useState(restored?.ticketId ?? null);
  const [taskId, setTaskId] = useState(restored?.taskId ?? null);
  const retry = useRef<{ ticketId: string; key: string } | null>(null);
  const timer = useRef(0);

  useEffect(() => {
    if (!taskId) return;
    let stopped = false;
    const poll = async () => {
      const reply = await api.GET("/v1/tasks/{task_id}", { params: { path: { task_id: taskId } } }).catch(() => null);
      if (stopped) return;
      if (!reply?.data) {
        setError(guided ? "Não foi possível consultar o resultado. Abra o caso para acompanhar a análise." : reply ? describeError(reply.response.status, reply.error) : "Não foi possível consultar a análise.");
        setBusy(false);
        return;
      }
      const { data } = reply;
      const result = data.result && typeof data.result === "object" ? (data.result as Record<string, unknown>) : null;
      setRun((before) => ({ ...before, status: data.status, error: data.error ?? null, result }));
      if (TERMINAL.has(data.status)) {
        setBusy(false);
        return;
      }
      timer.current = window.setTimeout(() => void poll(), POLL_MS);
    };
    void poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer.current);
    };
  }, [api, guided, taskId]);

  async function start(preset: Preset, reuseTicket = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    setLast(preset);
    setTaskId(null);
    const resume = reuseTicket ? retry.current : null;
    if (!resume) retry.current = null;
    setTicketId(resume?.ticketId ?? null);
    setRun({ ...EMPTY, ticketCreated: Boolean(resume) });
    try {
      let request = resume;
      if (!request) {
        const created = await api.POST("/v1/tickets", { body: { customer_id: demoCustomer(tenant), subject: preset.subject, body: preset.body } });
        if (!created.data?.id) {
          setError(guided ? "Não foi possível criar o caso. Tente iniciar a análise de novo." : describeError(created.response.status, created.error));
          setBusy(false);
          return;
        }
        request = { ticketId: created.data.id, key: crypto.randomUUID() };
        retry.current = request;
        setTicketId(request.ticketId);
        setRun({ ...EMPTY, ticketCreated: true });
        void onCreated();
      }
      const started = await api.POST("/v1/tasks", { params: { header: { "Idempotency-Key": request.key } }, body: { ticket_id: request.ticketId } });
      if (!started.data) {
        setError(guided ? "O caso foi criado, mas a análise ainda não começou. Tente iniciar a análise de novo." : describeError(started.response.status, started.error));
        setBusy(false);
        return;
      }
      retry.current = { ...request, key: crypto.randomUUID() };
      if (guided) rememberDemoRun({ ticketId: request.ticketId, taskId: started.data.id, presetId: preset.id });
      setRun({ ...EMPTY, ticketCreated: true, taskAccepted: true, status: started.data.status });
      setTaskId(started.data.id);
    } catch {
      setError("Não foi possível iniciar a análise. Verifique sua conexão e tente de novo.");
      setBusy(false);
    }
  }

  const escalated = run.result?.escalated === true;
  const answer = escalated ? "" : typeof run.result?.response === "string" ? run.result.response : "";
  const started = run.ticketCreated || error !== "";
  if (guided) {
    return (
      <Panel title={last?.subject ?? "Resolva uma cobrança duplicada"}>
        {!last && (
          <>
            <p className="lead">A IA analisa o caso e consulta a base de ajuda. Você revisa o pedido, decide e confere o reembolso simulado.</p>
            <Button onClick={() => void start(PRESETS[1])}>Analisar cobrança</Button>
          </>
        )}
        {last && (
          <GuidedOutcome run={run} ticketId={ticketId} error={error} busy={busy} pendingTask={taskId !== null}
            onRetry={() => void start(last, true)} />
        )}
        {!busy && (
          <details className="demo-details">
            <summary>{last ? "Rodar outro exemplo" : "Testar outro caso"}</summary>
            <div className="actions">
              {last && <Button variant="secondary" onClick={() => void start(PRESETS[1])}>Analisar nova cobrança</Button>}
              <Button variant="secondary" onClick={() => void start(PRESETS[0])}>Testar acesso à conta</Button>
            </div>
          </details>
        )}
      </Panel>
    );
  }
  return (
    <Panel title="Veja o projeto funcionando">
      <p className="lead">Escolha um exemplo. O console cria o ticket, analisa e mostra cada etapa e qual projeto anterior faz o trabalho.</p>
      <ul className="presets" aria-label="Exemplos de ticket">
        {PRESETS.map((preset) => (
          <li key={preset.id}>
            <Button variant="secondary" disabled={busy} disabledReason={busy ? "Aguarde a análise terminar." : undefined} onClick={() => void start(preset)}>
              {preset.label}
            </Button>
            <span className="muted preset-hint">{preset.hint}</span>
          </li>
        ))}
      </ul>
      <div aria-live="polite">
        {error && (
          <>
            <ErrorNote message={error} />
            {last && <Button onClick={() => void start(last)} disabled={busy}>Tentar de novo</Button>}
          </>
        )}
        {run.status === "failed" && <ErrorNote message={run.error ? describeTaskError(run.error) : "A análise falhou. Tente de novo."} />}
        {run.status === "failed" && last && <Button onClick={() => void start(last)} disabled={busy}>Tentar de novo</Button>}
      </div>
      {started && <FlowChart run={run} />}
      {answer && (
        <>
          <h3 className="sub">Resposta</h3>
          <p className="lead prewrap">{answer}</p>
        </>
      )}
      {escalated && <p className="note">{escalationNote(run.result as { stop_reason?: string })}</p>}
      {run.status === "needs_approval" && <p>Há um reembolso aguardando decisão. Um aprovador decide na aba Aprovações.</p>}
    </Panel>
  );
}

function GuidedOutcome({ run, ticketId, error, busy, pendingTask, onRetry }: {
  run: RunView;
  ticketId: string | null;
  error: string;
  busy: boolean;
  pendingTask: boolean;
  onRetry: () => void;
}) {
  const result = run.result;
  const refund = Boolean(result?.refund && typeof result.refund === "object");
  const rejected = result?.approval_state === "rejected";
  const review = run.status === "needs_approval";
  const escalated = result?.escalated === true;
  const blocked = result?.blocked === true;
  const failed = run.status === "failed" || run.status === "expired";
  const answer = !escalated && !blocked && typeof result?.response === "string" ? result.response : "";
  const sources = Array.isArray(result?.citations) ? result.citations as { title?: string; document_id?: string }[] : [];
  const approvalId = typeof result?.approval_id === "string" ? result.approval_id : undefined;
  const title = error || failed ? "Análise interrompida"
    : review ? "Reembolso pronto para revisão"
    : refund ? "Reembolso simulado registrado"
    : rejected ? "Reembolso recusado"
    : escalated ? "Caso encaminhado para revisão"
    : blocked ? "Caso bloqueado pela checagem de segurança"
    : run.status === "succeeded" ? "Resposta pronta"
    : run.ticketCreated ? "Estamos analisando o caso"
    : "Estamos criando o caso";
  return (
    <>
      <div role="status" className="demo-status">
        <strong>{title}</strong>
        {review && <p>A análise sugeriu um reembolso. Revise o valor e decida na aba Aprovações.</p>}
        {refund && <p>A decisão foi registrada e a simulação terminou.</p>}
        {rejected && <p>A decisão encerrou o pedido de reembolso.</p>}
        {escalated && <p>{escalationNote({ stop_reason: typeof result?.stop_reason === "string" ? result.stop_reason : undefined })}</p>}
        {busy && <p>Você pode acompanhar o resultado nesta tela.</p>}
      </div>
      {error && <ErrorNote message={error} />}
      {failed && <ErrorNote message={run.error ? describeTaskError(run.error, false) : "Não foi possível concluir o caso."} />}
      {(failed || (error && !pendingTask)) && <Button onClick={onRetry}>Tentar análise de novo</Button>}
      {review && ticketId && <a className="btn btn-primary demo-action" href={approvalLink(ticketId, approvalId)}>Revisar reembolso</a>}
      {answer && <p className="answer prewrap">{answer}</p>}
      {sources.length > 0 && (
        <details className="demo-details">
          <summary>Fontes da resposta ({sources.length})</summary>
          <ul>{sources.map((source, index) => <li key={index}>{source.title ?? source.document_id}</li>)}</ul>
        </details>
      )}
      {ticketId && !review && <a href={ticketLink(ticketId)}>{error && pendingTask ? "Consultar resultado no caso" : "Abrir caso"}</a>}
      {run.ticketCreated && (
        <details className="demo-details">
          <summary>Detalhes técnicos</summary>
          {run.error && <p className="muted">Código da falha <code>{run.error}</code></p>}
          <FlowChart run={run} guided />
        </details>
      )}
    </>
  );
}
