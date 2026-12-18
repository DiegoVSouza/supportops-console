import { useEffect, useState } from "react";

export type Route = { name: "tickets" } | { name: "ticket"; id: string } | { name: "approvals"; ticketId?: string; approvalId?: string };

export function parseRoute(hash: string): Route {
  const [path = "", search] = hash.replace(/^#/, "").split("?", 2);
  const [, first, second] = path.split("/");
  if (first === "approvals") {
    const query = new URLSearchParams(search);
    const ticketId = query.get("ticket");
    const approvalId = query.get("pedido");
    return { name: "approvals", ...(ticketId ? { ticketId } : {}), ...(approvalId ? { approvalId } : {}) };
  }
  if (first === "tickets" && second) return { name: "ticket", id: decodeURIComponent(second) };
  return { name: "tickets" };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const update = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return route;
}
