const RUN_KEY = "supportops-guided-run";

export interface DemoRunRef {
  ticketId: string;
  taskId: string;
  presetId: string;
}

export function currentDemoRun(): DemoRunRef | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(RUN_KEY) ?? "null") as Partial<DemoRunRef> | null;
    if (value && typeof value.ticketId === "string" && typeof value.taskId === "string" && typeof value.presetId === "string") {
      return { ticketId: value.ticketId, taskId: value.taskId, presetId: value.presetId };
    }
  } catch {
    // The current page still works when browser storage is unavailable.
  }
  return null;
}

export function rememberDemoRun(run: DemoRunRef) {
  rememberTicketTask(run.ticketId, run.taskId);
  try {
    sessionStorage.setItem(RUN_KEY, JSON.stringify(run));
  } catch {
    // Reload recovery is optional.
  }
}

export function readTicketTask(ticketId: string): string | null {
  try {
    return sessionStorage.getItem(`triage-task:${ticketId}`);
  } catch {
    return null;
  }
}

export function rememberTicketTask(ticketId: string, taskId: string) {
  try {
    sessionStorage.setItem(`triage-task:${ticketId}`, taskId);
  } catch {
    // Reload recovery is optional.
  }
}

export function ticketLink(ticketId: string) {
  return `#/tickets/${encodeURIComponent(ticketId)}`;
}

export function approvalLink(ticketId: string, approvalId?: string) {
  const query = new URLSearchParams({ ticket: ticketId });
  if (approvalId) query.set("pedido", approvalId);
  return `#/approvals?${query}`;
}
