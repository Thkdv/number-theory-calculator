"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { SECTIONS } from "@/lib/tools";
import ToolPanel from "./ToolPanel";

const sectionOf = (toolId: string) => SECTIONS.find((s) => s.tools.some((t) => t.id === toolId));
const firstTools = () => Object.fromEntries(SECTIONS.map((s) => [s.id, s.tools[0].id]));

/** The numbered tool buttons (1–7) and the panel for the chosen one. */
export default function Calculator() {
  const [sectionId, setSectionId] = useState(SECTIONS[0].id);
  // Section 7 holds two tools; remember which one was showing.
  const [toolIn, setToolIn] = useState<Record<string, string>>(firstTools);

  function open(toolId: string) {
    const section = sectionOf(toolId);
    if (!section) return false;
    setSectionId(section.id);
    setToolIn((current) => ({ ...current, [section.id]: toolId }));
    return true;
  }

  // A link like /#gcd opens that tool; back and forward follow the hash.
  useEffect(() => {
    const fromHash = () => open(decodeURIComponent(window.location.hash.slice(1)));
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  function show(toolId: string) {
    if (open(toolId)) window.history.replaceState(null, "", `#${toolId}`);
  }

  // Arrow keys move between tabs, as in any tab list.
  function onTabKey(event: KeyboardEvent, index: number) {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next: number;
    if (event.key in moves) next = (index + moves[event.key] + SECTIONS.length) % SECTIONS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = SECTIONS.length - 1;
    else return;
    event.preventDefault();
    const section = SECTIONS[next];
    show(toolIn[section.id]);
    document.getElementById(`tab-${section.id}`)?.focus();
  }

  return (
    <div className="pb-20">
      <div role="tablist" aria-label="Calculator tools" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {SECTIONS.map((section, index) => {
          const selected = section.id === sectionId;
          return (
            <button
              key={section.id}
              id={`tab-${section.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`panel-${section.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => show(toolIn[section.id])}
              onKeyDown={(event) => onTabKey(event, index)}
              className={`group flex items-center gap-2.5 rounded-lg border p-2.5 text-left sm:flex-col sm:items-start sm:p-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                selected ? "border-accent bg-accent-soft" : "border-border bg-surface hover:border-accent"
              }`}
            >
              <span
                className={`flex size-7 items-center justify-center rounded-md border font-mono text-xs font-medium ${
                  selected
                    ? "border-accent bg-accent text-background"
                    : "border-border text-muted group-hover:text-foreground"
                }`}
              >
                {section.num}
              </span>
              <span
                className={`text-sm font-medium leading-snug ${
                  selected ? "text-foreground" : "text-muted group-hover:text-foreground"
                }`}
              >
                {section.tab}
              </span>
            </button>
          );
        })}
      </div>

      {SECTIONS.map((section) => (
        <div
          key={section.id}
          id={`panel-${section.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${section.id}`}
          hidden={section.id !== sectionId}
          className="mt-6"
        >
          {section.tools.length > 1 && (
            <div
              role="group"
              aria-label={`${section.tab} tools`}
              className="mb-4 inline-flex rounded-lg border border-border bg-surface p-1"
            >
              {section.tools.map((tool) => {
                const active = toolIn[section.id] === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => show(tool.id)}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      active ? "bg-background text-foreground shadow-sm" : "text-muted hover:text-foreground"
                    }`}
                  >
                    {tool.mode}
                  </button>
                );
              })}
            </div>
          )}
          {section.tools.map((tool) => (
            <ToolPanel key={tool.id} tool={tool} num={section.num} hidden={toolIn[section.id] !== tool.id} />
          ))}
        </div>
      ))}
    </div>
  );
}
