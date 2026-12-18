import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, DataTable, EmptyState, Field, Panel } from "../ui";
import { describeError, type Api, type Ticket } from "../api/client";
import { ErrorNote, Loading, Seal } from "../components/Feedback";
import { PageTitle } from "../components/Layout";
import { DemoRunner } from "./DemoRunner";

export function TicketsPage({ api, canWrite, tenant = "", guided = false }: { api: Api; canWrite: boolean; tenant?: string; guided?: boolean }) {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: failure, response } = await api.GET("/v1/tickets");
    if (data) setTickets(data);
    else setError(describeError(response.status, failure));
  }, [api]);

  useEffect(() => void load(), [load]);

  const newest = tickets ? [...tickets].reverse() : [];
  const history = (
    <>
      {tickets === null && !error && <Loading />}
      {tickets?.length === 0 && <EmptyState numeral="00" text={guided ? "Nenhum ticket por aqui. Comece analisando um caso." : "Nenhum ticket neste tenant ainda."} />}
      {newest.length > 0 && (
        <DataTable<Ticket>
          caption="Tickets, do mais recente ao mais antigo"
          rowKey={(ticket) => ticket.id ?? ticket.subject}
          rows={newest}
          columns={[
            { key: "subject", label: "Assunto", render: (ticket) => <a href={`#/tickets/${encodeURIComponent(ticket.id ?? "")}`}>{ticket.subject}</a> },
            { key: "customer", label: "Cliente", render: (ticket) => ticket.customer_id },
            { key: "status", label: "Status", render: (ticket) => <Seal status={ticket.status ?? "open"} /> },
            { key: "created", label: "Aberto em", render: (ticket) => new Date(ticket.created_at ?? "").toLocaleString("pt-BR") },
          ]}
        />
      )}
    </>
  );
  return (
    <>
      <PageTitle>{guided ? "Atendimento" : "Tickets"}</PageTitle>
      {canWrite && <DemoRunner api={api} tenant={tenant} onCreated={load} guided={guided} />}
      {canWrite && (
        <details className="own-ticket">
          <summary>{guided ? "Criar um caso fictício" : "Criar um ticket com meus próprios dados"}</summary>
          {guided && <p className="muted">Os casos da demo são compartilhados. Use somente dados fictícios.</p>}
          <NewTicket api={api} onCreated={load} />
        </details>
      )}
      {guided ? (
        <details className="own-ticket">
          <summary>Histórico da demo</summary>
          {error && <ErrorNote message={error} />}
          {history}
        </details>
      ) : <section><h2 className="sub">Tickets deste tenant</h2>{error && <ErrorNote message={error} />}{history}</section>}
    </>
  );
}

function NewTicket({ api, onCreated }: { api: Api; onCreated: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setError("");
    const { data, error: failure, response } = await api.POST("/v1/tickets", {
      body: {
        customer_id: String(values.get("customer_id")),
        subject: String(values.get("subject")),
        body: String(values.get("body")),
      },
    });
    setBusy(false);
    if (data) {
      form.reset();
      await onCreated();
    } else {
      setError(describeError(response.status, failure));
    }
  }

  return (
    <Panel as="form" title="Novo ticket" onSubmit={(event) => void submit(event)}>
      {error && <ErrorNote message={error} />}
      <Field label="Cliente" name="customer_id" required maxLength={100} />
      <Field label="Assunto" name="subject" required maxLength={200} />
      <Field label="Descrição" name="body" multiline required maxLength={10000} />
      <Button type="submit" disabled={busy}>{busy ? "Enviando…" : "Criar ticket"}</Button>
    </Panel>
  );
}
