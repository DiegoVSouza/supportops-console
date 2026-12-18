/**
 * The console's own plain components: an office tool look (system font, white surfaces, grey borders, one blue accent).
 * They keep the prop names the pages already use, so a page reads the same; the look lives in src/styles/office.css.
 */
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type FormHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

export type GlyphKind = "none" | "partial" | "full" | "warn" | "fail" | "ok";

const TONE: Record<GlyphKind, string> = { none: "neutral", partial: "pending", full: "ok", ok: "ok", warn: "pending", fail: "fail" };

export function StatusSeal({ kind, label }: { kind: GlyphKind; label: string }) {
  return <span className={`badge badge-${TONE[kind]}`}>{label}</span>;
}

export function SkipLink({ href = "#content", children }: { href?: string; children: ReactNode }) {
  return <a className="skip" href={href}>{children}</a>;
}

export function AppHeader({ brand, brandHref, nav, children, navLabel }: {
  brand: ReactNode;
  brandHref?: string;
  nav?: ReactNode;
  children?: ReactNode;
  navLabel: string;
}) {
  return (
    <header className="topbar">
      <a className="brand" href={brandHref ?? "#"}>{brand}</a>
      {nav && <nav aria-label={navLabel} className="topnav">{nav}</nav>}
      <div className="topbar-tools">{children}</div>
    </header>
  );
}

export function AppFooter({ children }: { children?: ReactNode }) {
  return <footer className="footbar">{children}</footer>;
}

export function Headline({ children, id, focusOnMount }: { children: ReactNode; id?: string; focusOnMount?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusOnMount) ref.current?.focus();
  }, [focusOnMount]);
  return <h1 ref={ref} id={id} tabIndex={focusOnMount ? -1 : undefined} className="page-title">{children}</h1>;
}

export function Lead({ children }: { children: ReactNode }) {
  return <p className="lead">{children}</p>;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger";
  size?: "md" | "sm";
  disabledReason?: string;
};

export function Button({ variant = "primary", size = "md", disabledReason, disabled, children, className, ...rest }: ButtonProps) {
  const reasonId = useId();
  const showReason = Boolean(disabled && disabledReason);
  return (
    <>
      <button
        type="button"
        {...rest}
        disabled={disabled}
        aria-describedby={showReason ? reasonId : rest["aria-describedby"]}
        className={["btn", `btn-${variant}`, size === "sm" ? "btn-sm" : "", className ?? ""].filter(Boolean).join(" ")}
      >
        {children}
      </button>
      {showReason && <span id={reasonId} className="hint">{disabledReason}</span>}
    </>
  );
}

export function Field({ label, error, hint, multiline, ...input }: {
  label: string;
  error?: string;
  hint?: string;
  multiline?: boolean;
} & InputHTMLAttributes<HTMLInputElement> & InputHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const common = { id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined, className: "input" };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {multiline ? <textarea rows={4} {...input} {...common} /> : <input {...input} {...common} />}
      {hint && <p id={hintId} className="hint">{hint}</p>}
      {error && <p id={errorId} className="field-error">{error}</p>}
    </div>
  );
}

export function SelectField({ label, children, ...select }: { label: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="input" {...select}>{children}</select>
    </div>
  );
}

export function Panel({ title, as = "section", children, ...rest }: {
  title: string;
  as?: "section" | "form";
  children: ReactNode;
} & Omit<FormHTMLAttributes<HTMLFormElement>, "title">) {
  const id = useId();
  const body = (
    <>
      <h2 id={id} className="panel-title">{title}</h2>
      <div className="panel-body">{children}</div>
    </>
  );
  if (as === "form") return <form className="panel" aria-labelledby={id} {...rest}>{body}</form>;
  return <section className="panel" aria-labelledby={id}>{body}</section>;
}

export interface Column<T> {
  key: string;
  label: string;
  numeric?: boolean;
  render: (row: T) => ReactNode;
}

export function DataTable<T>({ caption, columns, rows, rowKey }: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
}) {
  return (
    <div className="table-wrap">
      <table className="table">
        <caption>{caption}</caption>
        <thead>
          <tr>{columns.map((c) => <th key={c.key} scope="col" className={c.numeric ? "num" : undefined}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) => <td key={c.key} data-label={c.label} className={c.numeric ? "num" : undefined}>{c.render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Toast({ kind, children, onClose, closeLabel, duration = 6000 }: {
  kind: "ok" | "warn" | "fail";
  children: ReactNode;
  onClose: () => void;
  closeLabel: string;
  duration?: number;
}) {
  useEffect(() => {
    if (!duration) return;
    const timer = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(timer);
  }, [duration, onClose]);
  return (
    <div role={kind === "fail" ? "alert" : "status"} className={`toast toast-${kind}`}>
      <span>{children}</span>
      <button type="button" className="toast-close" aria-label={closeLabel} onClick={onClose}>×</button>
    </div>
  );
}

export function EmptyState({ text, action }: { numeral?: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <p>{text}</p>
      {action}
    </div>
  );
}

export function WakeNotice({ service, elapsed, expected, failed, onRetry, labels }: {
  service: string;
  elapsed: number;
  expected: number;
  failed?: boolean;
  onRetry: () => void;
  labels: {
    waking: (service: string, elapsed: number, expected: number) => string;
    failed: (service: string) => string;
    retry: string;
  };
}) {
  const value = Math.min(100, Math.round((elapsed / Math.max(1, expected)) * 100));
  return (
    <div className="notice" role="status">
      <p>{failed ? labels.failed(service) : labels.waking(service, elapsed, expected)}</p>
      {!failed && <progress max={100} value={value} aria-label={labels.waking(service, elapsed, expected)} />}
      <Button size="sm" variant="secondary" onClick={onRetry}>{labels.retry}</Button>
    </div>
  );
}

/** Whole seconds since `active` turned true; 0 while it is false. */
export function useElapsed(active: boolean): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    setElapsed(0);
    if (!active) return;
    const started = Date.now();
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  return elapsed;
}
