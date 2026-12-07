import { useMemo, useState } from "react";
import { ALGORITHMS, simulate, type Algorithm, type Proc } from "../engine/scheduling";
import { COLORS, NumberInput, Scrubber, Segmented, usePlayback, useWidth } from "./shared";

const PRESETS: Record<string, { procs: Proc[]; note: string }> = {
  "Convoy effect": {
    note: "One long job arrives first. Watch how FCFS makes the short jobs wait behind it.",
    procs: [{ id: "P1", arrival: 0, burst: 24, priority: 2 }, { id: "P2", arrival: 0, burst: 3, priority: 1 }, { id: "P3", arrival: 0, burst: 3, priority: 3 }],
  },
  "Staggered arrivals": {
    note: "Jobs arrive while others run, so preemptive algorithms get to change their minds.",
    procs: [{ id: "P1", arrival: 0, burst: 8, priority: 3 }, { id: "P2", arrival: 1, burst: 4, priority: 1 }, { id: "P3", arrival: 2, burst: 9, priority: 4 }, { id: "P4", arrival: 3, burst: 5, priority: 2 }],
  },
  Starvation: {
    note: "A low-priority job keeps losing to newer high-priority work. Compare its waiting time across algorithms.",
    procs: [
      { id: "P1", arrival: 0, burst: 6, priority: 5 }, { id: "P2", arrival: 1, burst: 3, priority: 1 }, { id: "P3", arrival: 3, burst: 3, priority: 1 },
      { id: "P4", arrival: 5, burst: 3, priority: 1 }, { id: "P5", arrival: 7, burst: 3, priority: 1 },
    ],
  },
};

type Metric = "avgWaiting" | "avgTurnaround" | "avgResponse" | "contextSwitches";
const METRICS: { id: Metric; name: string }[] = [
  { id: "avgWaiting", name: "Average waiting time" },
  { id: "avgTurnaround", name: "Average turnaround" },
  { id: "avgResponse", name: "Average response time" },
  { id: "contextSwitches", name: "Context switches" },
];

export default function Scheduling() {
  const [preset, setPreset] = useState("Staggered arrivals");
  const [procs, setProcs] = useState<Proc[]>(PRESETS["Staggered arrivals"].procs);
  const [algo, setAlgo] = useState<Algorithm>("SRTF");
  const [quantum, setQuantum] = useState(2);
  const [metric, setMetric] = useState<Metric>("avgWaiting");

  const result = useMemo(() => simulate(procs, algo, quantum), [procs, algo, quantum]);
  const all = useMemo(() => ALGORITHMS.map((a) => ({ ...a, r: simulate(procs, a.id, quantum) })), [procs, quantum]);
  const pb = usePlayback(result.makespan, 380);
  const color = (id: string | null) => (id === null ? "transparent" : COLORS[procs.findIndex((p) => p.id === id) % COLORS.length]);

  const update = (i: number, k: keyof Proc, v: number) => setProcs(procs.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  const addProc = () => {
    if (procs.length >= 8) return;
    const used = new Set(procs.map((p) => p.id));
    let n = 1;
    while (used.has(`P${n}`)) n++;
    setProcs([...procs, { id: `P${n}`, arrival: 0, burst: 3, priority: 3 }]);
  };
  const loadPreset = (name: string) => { setPreset(name); setProcs(PRESETS[name].procs); };

  const tick = result.ticks[Math.min(pb.t, result.ticks.length - 1)];
  const best = Math.min(...all.map((a) => a.r[metric]));
  const worst = Math.max(...all.map((a) => a.r[metric]), 0.0001);

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>CPU scheduling</h1>
          <p>Decide which process gets the CPU next. Edit the jobs, pick an algorithm, then press play to watch the schedule unfold.</p>
        </div>
        <label className="preset">
          Scenario
          <select value={preset} onChange={(e) => loadPreset(e.target.value)}>
            {Object.keys(PRESETS).map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
      </header>
      <p className="note">{PRESETS[preset].note}</p>

      <div className="controls">
        <Segmented label="Algorithm" value={algo} onChange={setAlgo} options={ALGORITHMS} />
        {algo === "RR" && (
          <label className="inline">Time quantum <NumberInput label="Time quantum" value={quantum} onChange={setQuantum} min={1} max={10} width={52} /></label>
        )}
      </div>

      <section className="card gantt-card">
        <Gantt segments={result.segments} t={pb.t} color={color} makespan={result.makespan} />
        <Scrubber {...pb} max={result.makespan} unit="time" />
        <div className="queues" aria-live="polite">
          <div><span className="q-label">On the CPU</span>{tick.running ? <Chip id={tick.running} color={color(tick.running)} /> : <span className="idle">idle</span>}</div>
          <div><span className="q-label">Ready queue</span>{tick.ready.length ? tick.ready.map((id) => <Chip key={id} id={id} color={color(id)} />) : <span className="idle">empty</span>}</div>
          <div><span className="q-label">Finished</span>{tick.done.length ? tick.done.map((id) => <Chip key={id} id={id} color={color(id)} faded />) : <span className="idle">none yet</span>}</div>
        </div>
      </section>

      <div className="two-col">
        <section className="card">
          <h2>Processes</h2>
          <table className="grid-table">
            <thead><tr><th>Process</th><th>Arrives</th><th>Burst</th><th>Priority</th><th className="r">Waits</th><th className="r">Turnaround</th><th className="r">Response</th><th /></tr></thead>
            <tbody>
              {procs.map((p, i) => {
                const s = result.stats[i];
                return (
                  <tr key={p.id}>
                    <td><Chip id={p.id} color={color(p.id)} /></td>
                    <td><NumberInput label={`${p.id} arrival`} value={p.arrival} onChange={(v) => update(i, "arrival", v)} max={50} /></td>
                    <td><NumberInput label={`${p.id} burst`} value={p.burst} onChange={(v) => update(i, "burst", v)} min={1} max={30} /></td>
                    <td><NumberInput label={`${p.id} priority`} value={p.priority} onChange={(v) => update(i, "priority", v)} min={1} max={9} /></td>
                    <td className="r tnum">{s.waiting}</td>
                    <td className="r tnum">{s.turnaround}</td>
                    <td className="r tnum">{s.response}</td>
                    <td><button className="icon" aria-label={`Remove ${p.id}`} disabled={procs.length <= 1} onClick={() => setProcs(procs.filter((_, j) => j !== i))}>×</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="table-foot">
            <button className="ghost" onClick={addProc} disabled={procs.length >= 8}>Add process</button>
            <span className="hint">Lower priority number runs first. CPU busy {Math.round(result.utilization * 100)}% of the time.</span>
          </div>
        </section>

        <section className="card">
          <h2>Compare algorithms on these jobs</h2>
          <Segmented label="Metric" value={metric} onChange={setMetric} options={METRICS.map((m) => ({ id: m.id, name: m.name.replace("Average ", "Avg ") }))} />
          <ul className="bars">
            {all.map((a) => {
              const v = a.r[metric];
              return (
                <li key={a.id} className={a.id === algo ? "current" : ""}>
                  <button className="bar-label" onClick={() => setAlgo(a.id)}>{a.name}</button>
                  <div className="bar-track"><div className={`bar ${v === best ? "best" : ""}`} style={{ width: `${Math.max((v / worst) * 100, 2)}%` }} /></div>
                  <span className="tnum bar-val">{Number.isInteger(v) ? v : v.toFixed(2)}{v === best && <em> lowest</em>}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Chip({ id, color, faded }: { id: string; color: string; faded?: boolean }) {
  return <span className={`chip ${faded ? "faded" : ""}`} style={{ "--c": color } as React.CSSProperties}>{id}</span>;
}

function Gantt({ segments, t, color, makespan }: { segments: { id: string | null; start: number; end: number }[]; t: number; color: (id: string | null) => string; makespan: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const W = Math.max(width, 240), H = 86, pad = 12;
  const x = (v: number) => pad + (v / Math.max(makespan, 1)) * (W - 2 * pad);
  const step = makespan > 40 ? 5 : makespan > 20 ? 2 : 1;
  return (
    <div ref={ref} className="gantt">
      <svg width={W} height={H} role="img" aria-label="Gantt chart of the schedule">
        <defs>
          <pattern id="idle" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#1c1927" /><line x1="0" y1="0" x2="0" y2="6" stroke="#38324c" strokeWidth="2" />
          </pattern>
        </defs>
        {segments.map((s, i) => {
          const future = s.start >= t;
          const partial = s.start < t && s.end > t;
          const w = x(s.end) - x(s.start);
          return (
            <g key={i}>
              <rect x={x(s.start)} y={8} width={w - 1.5} height={44} rx={4} fill={s.id ? color(s.id) : "url(#idle)"} opacity={future ? 0.13 : 1} />
              {partial && <rect x={x(t)} y={8} width={x(s.end) - x(t) - 1.5} height={44} fill="#14121c" opacity={0.85} />}
              {s.id && w > 26 && <text x={x(s.start) + w / 2} y={35} textAnchor="middle" className={`seg-label ${future ? "dim" : ""}`}>{s.id}</text>}
            </g>
          );
        })}
        {Array.from({ length: Math.floor(makespan / step) + 1 }, (_, i) => i * step).map((v) => (
          <text key={v} x={x(v)} y={72} textAnchor="middle" className="axis">{v}</text>
        ))}
        <line x1={x(t)} x2={x(t)} y1={2} y2={58} className="playhead" />
      </svg>
    </div>
  );
}
