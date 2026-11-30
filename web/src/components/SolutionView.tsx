import type { Line, Solution, Table } from "@/engine/numberTheory";

function Lines({ lines }: { lines: Line[] }) {
  if (!lines.length) return null;
  return (
    <div className="mt-2 space-y-1.5">
      {lines.map((line, i) =>
        line.math ? (
          <p key={i} className="font-mono text-[13px] leading-relaxed text-foreground [overflow-wrap:anywhere]">
            {line.text}
          </p>
        ) : (
          <p key={i} className="text-sm leading-relaxed text-muted">
            {line.text}
          </p>
        ),
      )}
    </div>
  );
}

function StepTable({ table }: { table: Table }) {
  return (
    <div className="mt-3 overflow-x-auto rounded-md border border-border">
      <table className="w-full border-collapse text-left font-mono text-[13px] tabular-nums">
        <thead>
          <tr className="bg-surface">
            {table.head.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-3 py-2 text-xs font-medium text-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r} className="border-t border-border">
              {row.map((cell, c) => (
                <td key={c} className="whitespace-nowrap px-3 py-1.5">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The "Solution" box: the answer up top, then every step of the working. */
export default function SolutionView({ solution }: { solution: Solution }) {
  return (
    <section aria-label="Solution" className="mt-4 overflow-hidden rounded-lg border border-border">
      <header className="px-5 py-5 sm:px-6">
        <h3 className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-muted">Solution</h3>
        <p className="mt-3 font-mono text-[13px] text-muted [overflow-wrap:anywhere]">{solution.problem}</p>
        <p
          className={`mt-1.5 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-3xl ${
            solution.ok ? "text-foreground" : "text-red-600 dark:text-red-400"
          }`}
        >
          {solution.answer}
        </p>
        {solution.detail && (
          <p className="mt-2 text-sm leading-relaxed text-muted [overflow-wrap:anywhere]">{solution.detail}</p>
        )}
      </header>

      <ol className="border-t border-border">
        {solution.steps.map((step, i) => (
          <li key={i} className="flex gap-4 border-b border-border px-5 py-5 last:border-b-0 sm:px-6">
            <span
              aria-hidden="true"
              className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full border border-border font-mono text-[11px] text-muted"
            >
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-medium leading-6">{step.title}</h4>
              <Lines lines={step.lines} />
              {step.table && <StepTable table={step.table} />}
              {step.after.length > 0 && <Lines lines={step.after} />}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
