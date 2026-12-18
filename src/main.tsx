import "./styles/office.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Button, Headline } from "./ui";
import { App } from "./App";
import { ErrorNote } from "./components/Feedback";
import { loadConfig } from "./config";

const root = createRoot(document.getElementById("root") as HTMLElement);

loadConfig()
  .then((config) =>
    root.render(
      <StrictMode>
        <App config={config} />
      </StrictMode>,
    ),
  )
  .catch(() =>
    root.render(
      <main className="wrap">
        <Headline>Console indisponível</Headline>
        <ErrorNote message="Não foi possível carregar a configuração. Tente novamente em instantes." />
        <Button onClick={() => window.location.reload()}>Tentar de novo</Button>
      </main>,
    ),
  );
