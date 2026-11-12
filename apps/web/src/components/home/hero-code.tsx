const TOKEN =
  /('[^']*'|\b(?:CREATE TABLE|PRIMARY KEY|NOT NULL|REFERENCES|DEFAULT|CHECK|UNIQUE|INSERT INTO|VALUES|ON CONFLICT|DO NOTHING|IN)\b)/;

const lines: readonly string[] = [
  "-- A duplicate webhook is a no-op, not a double credit.",
  "CREATE TABLE payments (",
  "  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),",
  "  tenant_id   uuid NOT NULL REFERENCES tenants (id),",
  "  receipt_no  text NOT NULL,",
  "  amount      numeric(12,2) NOT NULL CHECK (amount > 0),",
  "  status      text NOT NULL",
  "              CHECK (status IN ('pending', 'paid', 'failed')),",
  "  UNIQUE (tenant_id, receipt_no)",
  ");",
  "",
  "INSERT INTO payments (tenant_id, receipt_no, amount, status)",
  "VALUES ($1, $2, $3, 'paid')",
  "ON CONFLICT (tenant_id, receipt_no) DO NOTHING;",
];

function renderLine(line: string) {
  if (line.trimStart().startsWith("--")) {
    return <span className="text-text-secondary">{line}</span>;
  }
  return line.split(TOKEN).map((part, i) => {
    if (part.startsWith("'")) {
      return (
        <span key={i} className="text-signal">
          {part}
        </span>
      );
    }
    if (i % 2 === 1) {
      return (
        <span key={i} className="text-accent">
          {part}
        </span>
      );
    }
    return part;
  });
}

export function HeroCode() {
  return (
    <figure className="min-w-0 rounded-card border border-border bg-surface-1">
      <figcaption className="flex items-center justify-between border-b border-border px-5 py-3 font-mono text-xs uppercase tracking-[0.04em] text-text-secondary">
        <span>payments.sql</span>
        <span>Illustrative example</span>
      </figcaption>
      <pre
        tabIndex={0}
        className="overflow-x-auto p-5 font-mono text-[13px] leading-5 text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <code>
          {lines.map((line, i) => (
            <span key={i} className="block min-h-5">
              {renderLine(line)}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}