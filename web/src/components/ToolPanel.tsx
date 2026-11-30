"use client";

import { useState, type FormEvent } from "react";
import { InputError, type Solution } from "@/engine/numberTheory";
import type { Tool, Values } from "@/lib/tools";
import SolutionView from "./SolutionView";

type Result = { solution: Solution; error?: undefined } | { error: string; solution?: undefined };

function attempt(tool: Tool, values: Values): Result {
  try {
    return { solution: tool.solve(values) };
  } catch (error) {
    if (error instanceof InputError) return { error: error.message };
    throw error;
  }
}

const control =
  "h-11 w-full rounded-md border border-border bg-background px-3 font-mono text-base text-foreground transition-colors placeholder:text-muted/50 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 sm:text-sm";

/** One calculator: its inputs, example buttons, and the solution box. */
export default function ToolPanel({ tool, num, hidden }: { tool: Tool; num: number; hidden: boolean }) {
  // Each tool opens on its first example, already solved, so the page never starts empty.
  const [values, setValues] = useState<Values>(tool.examples[0].values);
  const [result, setResult] = useState<Result>(() => attempt(tool, tool.examples[0].values));

  function submit(event: FormEvent) {
    event.preventDefault();
    setResult(attempt(tool, values));
  }

  function loadExample(example: Values) {
    setValues(example);
    setResult(attempt(tool, example));
  }

  return (
    <div hidden={hidden}>
      <section aria-labelledby={`${tool.id}-title`} className="rounded-lg border border-border bg-surface p-5 sm:p-6">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Tool {num}</p>
        <h2 id={`${tool.id}-title`} className="mt-2 text-xl font-semibold tracking-tight">
          {tool.title}
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{tool.about}</p>

        <form onSubmit={submit} noValidate className="mt-5 flex flex-wrap items-end gap-3">
          {tool.fields.map((field) => (
            <label
              key={field.key}
              className={`flex flex-col gap-1.5 ${field.wide ? "min-w-56 flex-[3]" : "min-w-20 flex-1"}`}
            >
              <span className="text-xs font-medium text-muted">{field.label}</span>
              {field.options ? (
                <select
                  value={values[field.key]}
                  onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                  className={`${control} font-sans`}
                >
                  {field.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={values[field.key] ?? ""}
                  onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                  placeholder={field.placeholder}
                  inputMode={field.numeric ? "numeric" : "text"}
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  className={control}
                />
              )}
            </label>
          ))}
          <button
            type="submit"
            className="h-11 basis-full rounded-md bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:basis-auto"
          >
            Solve
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[11px] uppercase tracking-wider text-muted">Try</span>
          {tool.examples.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => loadExample(example.values)}
              className="rounded border border-border bg-background px-2 py-1 font-mono text-[11px] text-muted transition-colors hover:border-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {example.label}
            </button>
          ))}
        </div>

        {result.error && (
          <p
            role="alert"
            className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300"
          >
            {result.error}
          </p>
        )}
      </section>

      {result.solution && <SolutionView solution={result.solution} />}
    </div>
  );
}
