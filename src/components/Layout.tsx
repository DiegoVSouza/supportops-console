import type { ReactNode } from "react";
import { AppFooter, AppHeader, Button, Headline, SkipLink } from "../ui";
import type { Session } from "../auth";
import type { Route } from "../useRoute";

export function Logo() {
  return <span className="logo">SupportOps <span className="logo-sub">Console</span></span>;
}

export function Layout({ session, route, guided = false, canApprove, onSignOut, children }: {
  session: Session;
  route: Route;
  guided?: boolean;
  canApprove: boolean;
  onSignOut: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <SkipLink href="#content">Pular para o conteúdo</SkipLink>
      <AppHeader
        brand={<Logo />}
        brandHref="#/tickets"
        navLabel="Principal"
        nav={
          <>
            <a href="#/tickets" aria-current={route.name !== "approvals" ? "page" : undefined}>{guided ? "Atendimento" : "Tickets"}</a>
            {canApprove && <a href="#/approvals" aria-current={route.name === "approvals" ? "page" : undefined}>Aprovações</a>}
          </>
        }
      >
        <span className="who">{guided ? "Conta de demonstração" : `${session.username} · ${session.tenant}`}</span>
        <Button size="sm" variant="secondary" onClick={onSignOut}>Sair</Button>
      </AppHeader>
      <main id="content" tabIndex={-1} className="wrap">{children}</main>
      <AppFooter>{guided ? "Dados de exemplo · reembolsos simulados" : "SupportOps Console · decisões sensíveis passam por aprovação humana"}</AppFooter>
    </>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <Headline focusOnMount>{children}</Headline>;
}
