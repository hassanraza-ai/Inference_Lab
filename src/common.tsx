import { useState, type ReactNode } from "react";
import {
  Check,
  ChevronDown,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Activity,
} from "lucide-react";
import type { Trace } from "./fixtures";
import type { Params } from "./simulation";
export const repo = "https://github.com/hassanraza-ai/Inference_Lab";
export type Metrics = Record<string, number | string>;
export type Run = {
  lab: number;
  mode: string;
  name: string;
  metrics: Metrics;
  trace?: Trace;
  params?: Params;
  profile?: number[];
  report?: unknown;
  when: number;
  prediction: string;
  detail?: string;
};
export type Props = {
  id: number;
  runs: Run[];
  save: (r: Omit<Run, "lab" | "when" | "prediction">) => void;
};
export const round = (v: number) => +v.toFixed(2);
export function download(name: string, body: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([body], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | number;
  options: (string | number)[];
  onChange: (v: string) => void;
}) {
  return (
    <label>
      {label}
      <span className="select">
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <ChevronDown size={15} />
      </span>
    </label>
  );
}
export function Range({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label>
      {label}
      <span className="value" aria-hidden="true">
        {value}
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
      />
    </label>
  );
}
export function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
export function Panel({
  title,
  children,
  action,
  results = false,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  results?: boolean;
}) {
  return (
    <section className="panel">
      <div className="panelhead">
        <h2>
          {results ? <Activity /> : <SlidersHorizontal />}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function MetricsRow({ metrics }: { metrics: Metrics }) {
  return (
    <div className="metrics">
      {Object.entries(metrics).map(([key, v]) => (
        <div key={key}>
          <small>{key}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
export function Buttons({
  run,
  reset,
  label = "Run experiment",
  stop,
}: {
  run: () => void;
  reset: () => void;
  label?: string;
  stop?: () => void;
}) {
  return (
    <div className="actions">
      <button className="primary" onClick={stop ?? run}>
        {stop ? (
          <span aria-hidden="true">■</span>
        ) : (
          <Play size={15} fill="currentColor" />
        )}
        {stop ? "Stop" : label}
      </button>
      <button
        title="Reset controls"
        aria-label="Reset controls"
        disabled={!!stop}
        onClick={reset}
      >
        <RotateCcw size={16} />
      </button>
    </div>
  );
}
export function Copy({ text }: { text: string }) {
  const [msg, set] = useState("Copy");
  return (
    <button
      className="small"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set("Copied");
        } catch {
          set("Select manually");
        }
        setTimeout(() => set("Copy"), 1800);
      }}
    >
      {msg === "Copied" && <Check size={12} />}
      {msg}
    </button>
  );
}
