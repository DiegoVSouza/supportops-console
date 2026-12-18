import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Field, Panel, SelectField, Toast } from "../ui";
import { describeError, formatCents, type Api, type Task, type Ticket } from "../api/client";
import { ErrorNote, Loading, Seal } from "../components/Feedback";
import { PageTitle } from "../components/Layout";
import { approvalLink, currentDemoRun, readTicketTask, rememberDemoRun, rememberTicketTask } from "../demoSession";
import { describeTaskError, escalationNote } from "../taskText";

const POLL_MS = 3000;
const TERMINAL = new Set(["succeeded", "failed", "needs_approval", "expired"]);

interface Citation { document_id?: string; title?: string; text?: string }

export function TicketPage({ api, id, canAct, guided = false }: { api: Api; id: string; canAct: boolean; guided?: boolean }) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [taskId, setTaskId] = useState(() => readTicketTask(id));
  const closeToast = useCallback(() => setToast(""), []);
  const followTask = useCallback((task: string) => {
    const demo = guided ? currentDemoRun() : null;
    if (demo?.ticketId === id) rememberDemoRun({ ...demo, taskId: task });
    else rememberTicketTask(id, task);
    setTaskId(task);
  }, [guided, id]);

  useEffect(() => {
    void api.GET("/v1/tickets/{ticket_id}", { params: { path: { ticket_id: id } } }).then(({ data, error: failure, response }) => {
      if (data) setTicket(data);
      else setError(describeError(response.status, failure));
    });
  }, [api, id]);

  if (error) return <><PageTitle>Ticket</PageTitle><ErrorNote message={error} /><p><a href="#/tickets">Voltar para tickets</a></p></>;
  if (!ticket) return <Loading />;
  const details = (
      <section className="panel" aria-labelledby="ticket-details">
        <h2 id="ticket-details" className="panel-title">Detalhes</h2>
        <div className="panel-body">
          <dl className="details">
            <dt>Status</dt><dd><Seal status={ticket.status ?? "open"} /></dd>
            <dt>Cliente</dt><dd>{ticket.customer_id}</dd>
            <dt>Aberto em</dt><dd>{new Date(ticket.created_at ?? "").toLocaleString("pt-BR")}</dd>
          </dl>
          <h3 className="sub">Descrição</h3>
          <p className="prewrap">{ticket.body}</p>
        </div>
      </section>
  );
  return (
    <>
      <p><a href="#/tickets">{guided ? "← Voltar a Atendimento" : "← Voltar para tickets"}</a></p>
      <PageTitle>{ticket.subject}</PageTitle>
      {!guided && details}
      <Triage api={api} ticketId={id} canAct={canAct} taskId={taskId} onStarted={followTask} guided={guided} />
      {guided && <details className="own-ticket"><summary>Dados do caso</summary>{details}</details>}
      {canAct && (guided
        ? <details className="own-ticket"><summary>Pedir reembolso manual</summary><Refund api={api} ticketId={id} onDone={setToast} onTask={followTask} guided /></details>
        : <Refund api={api} ticketId={id} onDone={setToast} onTask={followTask} />)}
      {canAct && (guided
        ? <details className="own-ticket"><summary>Avaliar atendimento</summary><Rating api={api} ticketId={id} onDone={setToast} /></details>
        : <Rating api={api} ticketId={id} onDone={setToast} />)}
      {toast && <Toast kind="ok" onClose={closeToast} closeLabel="Fechar aviso">{toast}</Toast>}
    </>
  );
}

function Triage({ api, ticketId, canAct, taskId, onStarted, guided }: {
  api: Api;
  ticketId: string;
  canAct: boolean;
  taskId: string | null;
  onStarted: (task: string) => void;
  guided: boolean;
}) {
  const [task, setTask] = useState<Task | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef(0);

  useEffect(() => {
    if (!taskId) return;
    let stopped = false;
    const poll = async () => {
      const { data, error: failure, response } = await api.GET("/v1/tasks/{task_id}", { params: { path: { task_id: taskId } } });
      if (stopped) return;
      if (data) setTask(data);
      else setError(describeError(response.status, failure));
      if (data && !TERMINAL.has(data.status)) timer.current = window.setTimeout(() => void poll(), POLL_MS);
    };
    void poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer.current);
    };
  }, [api, taskId]);

  async function start() {
    setBusy(true);
    setError("");
    setTask(null);
    const { data, error: failure, response } = await api.POST("/v1/tasks", {
      params: { header: { "Idempotency-Key": crypto.randomUUID() } },
      body: { ticket_id: ticketId },
    });
    setBusy(false);
    if (!data) {
      setError(describeError(response.status, failure));
      return;
    }
    onStarted(data.id);
  }

  const running = Boolean(taskId && !error && (!task || !TERMINAL.has(task.status)));
  const result = task?.result as { response?: string; citations?: Citation[]; approval_id?: string; approval_state?: string; refund?: { amount_cents?: number }; llm_steps?: ModelCall[]; escalated?: boolean; stop_reason?: string } | null | undefined;
  const expired = task?.error === "authorization_expired" || task?.status === "expired";
  const canStart = canAct && (!guided || !taskId || expired || task?.status === "failed");
  return (
    <Panel title={guided ? "Resultado do caso" : "Análise"}>
      {error && <ErrorNote message={error} />}
      {canStart && <Button onClick={() => void start()} disabled={busy || running} disabledReason={running ? "A análise está em andamento." : undefined}>{task ? "Analisar novamente" : "Analisar ticket"}</Button>}
      {!task && !taskId && <p className="muted">{guided ? "Analise o caso para receber uma resposta e ver o próximo passo." : "Nenhuma análise nesta sessão."}</p>}
      <div role="status" className={guided ? "demo-status" : undefined}>
        {guided && running && <p>Aguardando a conclusão do caso.</p>}
        {task && <p><Seal status={task.status} /></p>}
        {guided && expired && <p>O prazo terminou antes da execução. Inicie uma nova análise para abrir outro pedido.</p>}
        {result?.escalated && <p className="note">{escalationNote(result)}</p>}
        {task?.status === "needs_approval" && <p>{guided ? "Reembolso aguardando decisão. Revise o pedido para continuar." : "Reembolso aguardando decisão. A tarefa continua depois que um aprovador decidir."}</p>}
        {result?.refund && <p>✓ Reembolso simulado registrado.</p>}
        {guided && typeof result?.refund?.amount_cents === "number" && <p>Valor registrado na simulação {formatCents(result.refund.amount_cents)}.</p>}
        {result?.approval_state === "rejected" && <p>✕ Reembolso rejeitado pelo aprovador.</p>}
      </div>
      {task?.error && !(guided && expired) && <ErrorNote message={describeTaskError(task.error, !guided)} />}
      {guided && task?.status === "needs_approval" && <a className="btn btn-primary demo-action" href={approvalLink(ticketId, result?.approval_id)}>Revisar reembolso</a>}
      {result?.response && !result.escalated && !(guided && (result.refund || result.approval_state === "rejected")) && <p className="answer prewrap">{result.response}</p>}
      {result?.citations && result.citations.length > 0 && (
        <>
          <h3 className="sub">Fontes</h3>
          <ul className="citations">
            {result.citations.map((citation, index) => (
              <li key={index}><strong>{citation.title ?? citation.document_id}</strong><p className="muted">{citation.text}</p></li>
            ))}
          </ul>
        </>
      )}
      {result?.llm_steps && result.llm_steps.length > 0 && (guided
        ? <details className="demo-details"><summary>Detalhes técnicos</summary><ModelCalls steps={result.llm_steps} /></details>
        : <ModelCalls steps={result.llm_steps} />)}
    </Panel>
  );
}

/** A failed analysis names its cause in plain words. The code comes from a fixed list; anything else stays generic. */

/** One row per real model call of the run. Every number comes from the provider receipt, none is computed here. */
interface ModelCall {
  step?: number;
  agent?: string;
  model?: string;
  input_tokens?: number;
  output_tokens?: number;
  latency_ms?: number;
  estimated_cost_usd?: number;
}

function ModelCalls({ steps }: { steps: ModelCall[] }) {
  return (
    <>
      <h3 className="sub">Chamadas ao modelo</h3>
      <table className="table">
        <thead>
          <tr><th scope="col">Agente</th><th scope="col">Modelo</th><th scope="col">Tokens (entrada / saída)</th><th scope="col">Latência</th><th scope="col">Custo estimado</th></tr>
        </thead>
        <tbody>
          {steps.map((s, index) => (
            <tr key={s.step ?? index}>
              <td>{s.agent}</td>
              <td>{s.model}</td>
              <td>{s.input_tokens} / {s.output_tokens}</td>
              <td>{s.latency_ms} ms</td>
              <td>USD {s.estimated_cost_usd?.toFixed(6)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Refund({ api, ticketId, onDone, onTask, guided = false }: {
  api: Api;
  ticketId: string;
  onDone: (message: string) => void;
  onTask: (task: string) => void;
  guided?: boolean;
}) {
  const [error, setError] = useState("");
  const key = useRef(crypto.randomUUID());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    const { data, error: failure, response } = await api.POST("/v1/tickets/{ticket_id}/refund-approvals", {
      params: { path: { ticket_id: ticketId }, header: { "Idempotency-Key": key.current } },
      body: { amount_cents: Number(new FormData(form).get("amount_cents")) },
    });
    if (data) {
      key.current = crypto.randomUUID();
      form.reset();
      if (data.task_id) onTask(data.task_id);
      onDone("Solicitação enviada para aprovação");
    } else {
      setError(describeError(response.status, failure));
    }
  }

  return (
    <Panel as="form" title="Solicitar reembolso" onSubmit={(event) => void submit(event)}>
      {error && <ErrorNote message={error} />}
      <Field label="Valor em centavos (1 a 5000)" name="amount_cents" type="number" min={1} max={5000} required hint={guided ? "Revise o pedido na aba Aprovações. O prazo para decidir é de 15 minutos." : "Um aprovador decide. Aprovado, o reembolso é executado no valor pedido. A autorização vale 15 minutos."} />
      <Button type="submit" variant="secondary">Pedir aprovação</Button>
    </Panel>
  );
}

function Rating({ api, ticketId, onDone }: { api: Api; ticketId: string; onDone: (message: string) => void }) {
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setError("");
    const { data, error: failure, response } = await api.POST("/v1/tickets/{ticket_id}/feedback", {
      params: { path: { ticket_id: ticketId } },
      body: { rating: Number(values.get("rating")), comment: String(values.get("comment")) },
    });
    if (data) {
      form.reset();
      onDone("Avaliação registrada");
    } else {
      setError(describeError(response.status, failure));
    }
  }

  return (
    <Panel as="form" title="Avaliar atendimento" onSubmit={(event) => void submit(event)}>
      {error && <ErrorNote message={error} />}
      <SelectField label="Nota" name="rating" defaultValue="5">
        {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value}</option>)}
      </SelectField>
      <Field label="Comentário" name="comment" multiline maxLength={1000} />
      <Button type="submit" variant="secondary">Enviar avaliação</Button>
    </Panel>
  );
}

export { describeTaskError };
