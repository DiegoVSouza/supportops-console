import { useEffect, useRef, useState } from "react";
import { formatCents, type Api, type Approval, type Ticket } from "../api/client";
import { ErrorNote, Loading } from "../components/Feedback";
import { PageTitle } from "../components/Layout";
import { currentDemoRun, ticketLink } from "../demoSession";
import { Button, Panel } from "../ui";

type Decision = "approved" | "rejected";
type Outcome = Decision | "expired";

export function GuidedApprovals({ api, ticketId, approvalId }: { api: Api; ticketId?: string; approvalId?: string }) {
  const selectedTicket = ticketId ?? currentDemoRun()?.ticketId;
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [approvals, setApprovals] = useState<Approval[] | null>(null);
  const [confirming, setConfirming] = useState<{ id: string; decision: Decision } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const confirmation = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!selectedTicket) return;
    let active = true;
    void Promise.all([
      api.GET("/v1/tickets/{ticket_id}", { params: { path: { ticket_id: selectedTicket } } }),
      api.GET("/v1/approvals", { params: { query: { state: "pending" } } }),
    ]).then(([found, queue]) => {
      if (!active) return;
      if (!found.data || !queue.data) {
        setError("Não foi possível consultar o pedido. Tente carregar de novo.");
        return;
      }
      setTicket(found.data);
      setApprovals(queue.data.filter((item) => item.ticket_id === selectedTicket && (!approvalId || item.id === approvalId)));
    }).catch(() => {
      if (active) setError("Não foi possível consultar o pedido. Tente carregar de novo.");
    });
    return () => { active = false; };
  }, [api, selectedTicket, approvalId, reload]);

  useEffect(() => {
    if (confirming) confirmation.current?.focus();
  }, [confirming]);

  async function decide() {
    if (busy || !confirming) return;
    const { id, decision } = confirming;
    setBusy(true);
    setError("");
    try {
      const { data, error: failure, response } = await api.POST("/v1/approvals/{approval_id}/decision", {
        params: { path: { approval_id: id } }, body: { decision },
      });
      const detail: unknown = failure?.detail;
      const expired = response.status === 409 && typeof detail === "string" && detail.includes("authorization lease expired");
      if (data || expired) {
        setApprovals((items) => items?.filter((item) => item.id !== id) ?? []);
        setConfirming(null);
        setOutcome(expired ? "expired" : data?.state === "rejected" ? "rejected" : "approved");
      } else {
        setError(response.status === 409
          ? "Este pedido mudou enquanto você revisava. Atualize a página para ver a situação."
          : "Não foi possível registrar a decisão. Tente de novo.");
      }
    } catch {
      setError("Não foi possível confirmar a decisão. Atualize a lista para conferir se ela foi registrada.");
    } finally {
      setBusy(false);
    }
  }

  const outcomeTitle = outcome === "expired" ? "Prazo do pedido expirado" : outcome === "rejected" ? "Recusa registrada" : "Aprovação registrada";
  return (
    <>
      <PageTitle>Aprovações</PageTitle>
      {error && (
        <Panel title="Atualizar pedido">
          <ErrorNote message={error} />
          <Button variant="secondary" onClick={() => { setError(""); setConfirming(null); setReload((attempt) => attempt + 1); }}>Atualizar lista</Button>
        </Panel>
      )}
      {!selectedTicket && (
        <Panel title="Ainda não há um caso para revisar">
          <p>Analise uma cobrança em Atendimento. O pedido de reembolso aparecerá aqui.</p>
          <a className="btn btn-primary demo-action" href="#/tickets">Ir para Atendimento</a>
        </Panel>
      )}
      {selectedTicket && approvals === null && !error && <Loading />}
      {ticket && approvals?.map((approval) => {
        const decision = confirming?.id === approval.id ? confirming.decision : null;
        const amount = formatCents(approval.amount_cents);
        return (
          <Panel key={approval.id} title={ticket.subject}>
            <p>Revise o valor sugerido. Sua decisão será aplicada à simulação deste caso.</p>
            <p className="demo-amount"><span>Valor do reembolso</span><strong>{amount}</strong></p>
            {decision ? (
              <>
                <p ref={confirmation} tabIndex={-1}>{decision === "approved" ? "Confirme a aprovação" : "Confirme a recusa"} do reembolso simulado de {amount}.</p>
                <div className="actions">
                  <Button onClick={() => void decide()} disabled={busy}>{busy ? "Salvando…" : decision === "approved" ? "Confirmar aprovação" : "Confirmar recusa"}</Button>
                  <Button variant="secondary" onClick={() => setConfirming(null)} disabled={busy}>Voltar à revisão</Button>
                </div>
              </>
            ) : (
              <div className="actions">
                <Button disabled={busy} onClick={() => setConfirming({ id: approval.id, decision: "approved" })}>Aprovar reembolso</Button>
                <Button variant="secondary" disabled={busy} onClick={() => setConfirming({ id: approval.id, decision: "rejected" })}>Recusar</Button>
              </div>
            )}
          </Panel>
        );
      })}
      {selectedTicket && (outcome || approvals?.length === 0) && (
        <Panel title={outcome ? outcomeTitle : "Sem decisão pendente neste caso"}>
          <p role="status">{outcome === "expired"
            ? "O prazo terminou antes da execução. Abra o caso e inicie uma nova análise se quiser simular outro pedido."
            : outcome === "approved"
              ? "A decisão foi salva. Abra o caso para acompanhar a execução do reembolso simulado."
              : outcome === "rejected"
                ? "A decisão foi salva. Abra o caso para acompanhar o encerramento do pedido."
                : "Abra o caso para conferir o resultado da análise."}</p>
          <a className="btn btn-primary demo-action" href={ticketLink(selectedTicket)}>Ver resultado do caso</a>
        </Panel>
      )}
    </>
  );
}
