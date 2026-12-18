import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";
import { mkdirSync } from "node:fs";

const API = "http://api.test";
const ISSUER = "http://idp.test/realms/supportops";
const CLIENT = "supportops-web";
const evidence = "artifacts/evidence/frontend-platform";
const sizes = [{ width: 1000, height: 800 }, { width: 360, height: 740 }];

const TICKET = { id: "t-1", tenant_id: "tenant-a", customer_id: "customer-a", subject: "Dúvida na fatura", body: "Explique a cobrança desta fatura, por favor.", status: "open", created_at: "2026-10-30T12:00:00Z" };
const APPROVAL = { id: "a-1", ticket_id: "t-1", action: "issue_refund", amount_cents: 2500, requested_by: "agent-a", state: "pending" };

function b64url(value: unknown) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

async function signedIn(page: Page, roles: string[], tenant = "tenant-a", username = "approver-a") {
  const token = `${b64url({ alg: "none" })}.${b64url({ preferred_username: username, tenant_id: tenant, roles })}.sig`;
  const user = { access_token: token, token_type: "Bearer", scope: "openid", profile: { sub: "u1" }, expires_at: Math.floor(Date.now() / 1000) + 3600 };
  await page.addInitScript(([key, value]) => sessionStorage.setItem(key as string, value as string), [`oidc.user:${ISSUER}:${CLIENT}`, JSON.stringify(user)]);
}

async function mock(page: Page, seen: { auth: string[] }) {
  await page.route("**/config.json", (route) => route.fulfill({ json: { oidcIssuer: ISSUER, oidcClientId: CLIENT, apiBaseUrl: API } }));
  await page.route(`${API}/**`, async (route: Route) => {
    const cors = { "access-control-allow-origin": "http://localhost:44175", "access-control-allow-headers": "authorization,traceparent,content-type,idempotency-key", "access-control-allow-methods": "GET,POST,OPTIONS" };
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    seen.auth.push(request.headers()["authorization"] ?? "");
    const path = new URL(request.url()).pathname;
    const body = path === "/v1/tickets" ? [TICKET] : path === "/v1/tickets/t-1" ? TICKET : path === "/v1/approvals" ? [APPROVAL] : {};
    return route.fulfill({ json: body, headers: cors });
  });
}

async function check(page: Page, name: string, folder = "office-look-005") {
  await page.evaluate(() => document.fonts.ready);
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => `${name} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  const wide = await page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth ? [] : [...document.querySelectorAll("body *")]
      .filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5)
      .map((e) => `${e.tagName.toLowerCase()}.${String(e.className)}`).slice(0, 6));
  expect(wide, `${name} overflows horizontally`).toEqual([]);
  await page.screenshot({ path: `artifacts/evidence/${folder}/${name}-${page.viewportSize()?.width}.png`, fullPage: true });
}

for (const size of sizes) {
  test(`signed-out screen passes axe with contrast at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await mock(page, { auth: [] });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    await check(page, "signin");
  });

  test(`console screens pass axe with contrast at ${size.width}px and call the API cross-origin with the bearer token`, async ({ page }) => {
    await page.setViewportSize(size);
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    const seen = { auth: [] as string[] };
    await signedIn(page, ["agent", "approver"]);
    await mock(page, seen);
    await page.goto("/#/tickets");
    await expect(page.getByRole("heading", { level: 1, name: "Tickets" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Dúvida na fatura" })).toBeVisible();
    await check(page, "tickets");
    await page.goto("/#/tickets/t-1");
    await expect(page.getByRole("heading", { name: "Análise" })).toBeVisible();
    await check(page, "ticket");
    await page.goto("/#/approvals");
    await expect(page.getByText("25,00", { exact: true })).toBeVisible();
    await check(page, "approvals");
    expect(seen.auth.length).toBeGreaterThan(0);
    expect(seen.auth.every((h) => h.startsWith("Bearer "))).toBe(true);
    expect(errors).toEqual([]);
  });
}

for (const size of sizes) {
  test(`guided demo uses one session from analysis to simulated refund at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await signedIn(page, ["agent", "approver", "demo-visitor"], "tenant-demo", "demo");
    await page.route("**/config.json", (route) => route.fulfill({ json: { oidcIssuer: ISSUER, oidcClientId: CLIENT, apiBaseUrl: "/api" } }));
    let approved = false;
    let taskCreated = false;
    const verbs: string[] = [];
    const ticket = { ...TICKET, subject: "Fui cobrado duas vezes", tenant_id: "tenant-demo", customer_id: "customer-demo" };
    const approval = { ...APPROVAL, requested_by: "demo" };
    await page.route("**/api/v1/**", async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (request.method() === "POST") {
        verbs.push(path);
        if (path.endsWith("/tickets")) return route.fulfill({ status: 201, json: ticket });
        if (path.endsWith("/tasks")) {
          expect(request.postDataJSON()).toEqual({ ticket_id: "t-1" });
          taskCreated = true;
          return route.fulfill({ status: 202, json: { id: "task-demo", status: "queued" } });
        }
        expect(path).toBe("/api/v1/approvals/a-1/decision");
        expect(request.postDataJSON()).toEqual({ decision: "approved" });
        approved = true;
        return route.fulfill({ json: { id: "a-1", state: "approved" } });
      }
      if (path.endsWith("/tickets")) return route.fulfill({ json: taskCreated ? [ticket] : [] });
      if (path.endsWith("/tickets/t-1")) return route.fulfill({ json: ticket });
      if (path.endsWith("/approvals")) return route.fulfill({ json: approved ? [] : [approval, { ...approval, id: "other-approval", ticket_id: "other-ticket" }] });
      return route.fulfill({ json: approved
        ? { id: "task-demo", status: "succeeded", result: { approval_state: "approved", refund: { amount_cents: 2500 } } }
        : { id: "task-demo", status: "needs_approval", result: { approval_id: "a-1", approval_state: "pending", response: "Encontramos a cobrança no exemplo.", citations: [{ title: "Cobranças duplicadas" }] } },
      });
    });

    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Principal" }).getByRole("link")).toHaveCount(2);
    await expect(page.getByRole("link", { name: "Atendimento" })).toHaveAttribute("aria-current", "page");
    await check(page, "atendimento", "guided-demo-007");
    await page.getByRole("link", { name: "Aprovações" }).click();
    await expect(page.getByRole("link", { name: "Ir para Atendimento" })).toBeVisible();
    await page.getByRole("link", { name: "Ir para Atendimento" }).click();
    await page.getByRole("button", { name: "Analisar cobrança" }).click();
    await expect(page.getByRole("status")).toHaveText(/Reembolso pronto para revisão/);
    await expect(page.getByText("Encontramos a cobrança no exemplo.")).toBeVisible();
    await expect(page.getByText("Cobranças duplicadas", { exact: true })).toBeHidden();
    await page.getByText("Detalhes técnicos", { exact: true }).click();
    await expect(page.getByText("Na demo, você simula a revisão na aba Aprovações.")).toBeVisible();
    await page.reload();
    const review = page.getByRole("link", { name: "Revisar reembolso" });
    await expect(review).toHaveAttribute("href", "#/approvals?ticket=t-1&pedido=a-1");
    await check(page, "analysis-result", "guided-demo-007");
    await review.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("link", { name: "Aprovações" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("25,00", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Aprovar reembolso" })).toHaveCount(1);
    await check(page, "review", "guided-demo-007");
    await page.getByRole("button", { name: "Aprovar reembolso" }).click();
    await expect(page.getByText("Confirme a aprovação do reembolso simulado de 25,00.")).toBeFocused();
    await page.getByRole("button", { name: "Confirmar aprovação" }).click();
    await expect(page.getByRole("heading", { name: "Aprovação registrada" })).toBeVisible();
    await expect(page.getByText("Reembolso simulado registrado.", { exact: false })).toHaveCount(0);
    await page.getByRole("link", { name: "Ver resultado do caso" }).click();
    await expect(page.getByRole("status")).toContainText("Reembolso simulado registrado.");
    await check(page, "refund-complete", "guided-demo-007");
    expect(verbs).toEqual(["/api/v1/tickets", "/api/v1/tasks", "/api/v1/approvals/a-1/decision"]);
  });
}

test("a cold API shows the wake notice with elapsed time instead of an endless spinner", async ({ page }) => {
  await signedIn(page, ["agent"]);
  await page.route("**/config.json", (route) => route.fulfill({ json: { oidcIssuer: ISSUER, oidcClientId: CLIENT, apiBaseUrl: API } }));
  await page.route(`${API}/**`, async (route) => {
    const cors = { "access-control-allow-origin": "http://localhost:44175", "access-control-allow-headers": "authorization,traceparent,content-type", "access-control-allow-methods": "GET,OPTIONS" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    await new Promise((resolve) => setTimeout(resolve, 6000));
    return route.fulfill({ json: [], headers: cors });
  });
  await page.goto("/#/tickets");
  await expect(page.getByRole("status")).toContainText(/Acordando a API: \d+ s de cerca de 20 s/, { timeout: 15_000 });
});

test("reduced motion keeps every screen readable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signedIn(page, ["agent"]);
  await mock(page, { auth: [] });
  await page.goto("/#/tickets");
  await expect(page.getByRole("heading", { level: 1, name: "Tickets" })).toBeVisible();
});

test("squint screenshots for the owner (DS-006, human review pending)", async ({ page }) => {
  mkdirSync(evidence, { recursive: true });
  await page.setViewportSize({ width: 1000, height: 800 });
  await signedIn(page, ["agent", "approver"]);
  await mock(page, { auth: [] });
  for (const [name, route] of [["p06-tickets", "#/tickets"], ["p06-ticket", "#/tickets/t-1"], ["p06-approvals", "#/approvals"]] as const) {
    await page.goto(`/${route}`);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({ path: `${evidence}/${name}.png` });
    await page.evaluate(() => { document.documentElement.style.filter = "blur(10px)"; });
    await page.screenshot({ path: `${evidence}/${name}-squint.png` });
    await page.evaluate(() => { document.documentElement.style.filter = ""; });
  }
});
