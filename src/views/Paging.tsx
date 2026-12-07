import { useMemo, useState } from "react";
import { PAGING_ALGOS, faultCurve, findBeladyAnomaly, parseRefs, simulatePaging, type PagingAlgo } from "../engine/paging";
import { NumberInput, Scrubber, Segmented, usePlayback, useWidth } from "./shared";

const STRINGS = [
  { name: "Textbook", refs: "7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1" },
  { name: "Belady's anomaly", refs: "1 2 3 4 1 2 5 1 2 3 4 5" },
  { name: "Loop bigger than memory", refs: "1 2 3 4 1 2 3 4 1 2 3 4" },
];
const LINE_COLORS: Record<PagingAlgo, string> = { FIFO: "#ff8fb1", LRU: "#7c9cff", OPT: "#6fe3c1", CLOCK: "#ffc861" };

export default function Paging() {
  const [text, setText] = useState(STRINGS[0].refs);
  const [frames, setFrames] = useState(3);
  const [algo, setAlgo] = useState<PagingAlgo>("LRU");
  const refs = useMemo(() => parseRefs(text), [text]);
  const valid = refs ?? [];
  const run = useMemo(() => simulatePaging(valid, frames, algo), [valid, frames, algo]);
  const curves = useMemo(() => PAGING_ALGOS.map((a) => ({ ...a, curve: faultCurve(valid, a.id, 7) })), [valid]);
  const anomaly = findBeladyAnomaly(curves[0].curve);
  const pb = usePlayback(valid.length, 420);

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Page replacement</h1>
          <p>When memory is full and a new page is needed, which page should leave? Step through each reference and count the page faults.</p>
        </div>
        <label className="preset">
          Reference string
          <select value={STRINGS.find((s) => s.refs === text)?.name ?? ""} onChange={(e) => setText(STRINGS.find((s) => s.name === e.target.value)!.refs)}>
            {STRINGS.map((s) => <option key={s.name}>{s.name}</option>)}
            {!STRINGS.some((s) => s.refs === text) && <option value="">Custom</option>}
          </select>
        </label>
      </header>

      <div className="controls">
        <label className="refs-input">
          <span className="sr-only">Page references</span>
          <input value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-invalid={!refs} />
        </label>
        <label className="inline">Frames <NumberInput label="Number of frames" value={frames} onChange={setFrames} min={1} max={7} width={52} /></label>
      </div>
      {!refs && <p className="error" role="alert">Enter up to 60 page numbers between 0 and 99, separated by spaces or commas.</p>}
      <div className="controls"><Segmented label="Algorithm" value={algo} onChange={setAlgo} options={PAGING_ALGOS} /></div>

      <section className="card">
        <div className="stats-row">
          <div><b className="tnum">{pb.t ? run.steps.slice(0, pb.t).filter((s) => s.fault).length : 0}</b> page faults so far</div>
          <div><b className="tnum">{run.faults}</b> total faults</div>
          <div><b className="tnum">{valid.length ? Math.round((run.hits / valid.length) * 100) : 0}%</b> hit ratio</div>
        </div>
        <div className="frames-scroll">
          <table className="frames">
            <thead>
              <tr><th scope="row">Page</th>{valid.map((r, i) => <th key={i} className={i === pb.t - 1 ? "cur" : i >= pb.t ? "dim" : ""}>{r}</th>)}</tr>
            </thead>
            <tbody>
              {Array.from({ length: frames }, (_, f) => (
                <tr key={f}>
                  <th scope="row">Frame {f + 1}</th>
                  {run.steps.map((s, i) => {
                    const shown = i < pb.t;
                    const v = s.frames[f];
                    const isSlot = s.slot === f;
                    return (
                      <td key={i} className={`${shown ? "" : "dim"} ${shown && isSlot ? (s.fault ? "fault" : "hit") : ""} ${i === pb.t - 1 ? "cur" : ""}`}>
                        {shown && v !== null ? v : ""}
                        {shown && algo === "CLOCK" && v !== null && s.refBits?.[f] && <sup>•</sup>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="outcome">
                <th scope="row">Result</th>
                {run.steps.map((s, i) => (
                  <td key={i} className={i < pb.t ? (s.fault ? "f" : "h") : "dim"}>
                    {i < pb.t ? (s.fault ? (s.victim !== null ? `out ${s.victim}` : "miss") : "hit") : ""}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <Scrubber {...pb} max={valid.length} unit="reference" />
        {algo === "CLOCK" && <p className="hint">A dot marks a page whose reference bit is set; the clock hand gives it a second chance before evicting it.</p>}
      </section>

      <section className="card">
        <h2>Faults as memory grows</h2>
        <p className="hint">More frames should never mean more faults. FIFO can break that rule; this is Belady's anomaly.</p>
        <FaultChart curves={curves} current={frames} />
        {anomaly ? (
          <p className="callout">
            Belady's anomaly found: FIFO makes {curves[0].curve[anomaly.to - 1]} faults with {anomaly.to} frames but only {curves[0].curve[anomaly.from - 1]} with {anomaly.from}. LRU and Optimal can't do this, because the pages they keep with n frames are always a subset of what they keep with n + 1.
          </p>
        ) : (
          <p className="hint">No anomaly for this string. Try the "Belady's anomaly" string.</p>
        )}
      </section>
    </div>
  );
}

function FaultChart({ curves, current }: { curves: { id: PagingAlgo; name: string; curve: number[] }[]; current: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const W = Math.max(320, Math.min(width, 760)), H = 250, L = 40, B = 44, T = 12, R = 120;
  const maxY = Math.max(1, ...curves.flatMap((c) => c.curve));
  const x = (f: number) => L + ((f - 1) / 6) * (W - L - R);
  const y = (v: number) => T + (1 - v / maxY) * (H - T - B);
  // Spread the end-of-line labels so they never overlap when lines finish at the same value.
  const labelY = new Map<PagingAlgo, number>();
  [...curves].sort((a, b) => y(a.curve[6]) - y(b.curve[6])).forEach((c, i, arr) => {
    const prev = i ? labelY.get(arr[i - 1].id)! : -Infinity;
    labelY.set(c.id, Math.max(y(c.curve[6]) + 4, prev + 15));
  });
  return (
    <div ref={ref}>
      <svg width={W} height={H} role="img" aria-label="Page faults for 1 to 7 frames, per algorithm">
        {[0, 0.5, 1].map((k) => (
          <g key={k}>
            <line x1={L} x2={W - R} y1={y(maxY * k)} y2={y(maxY * k)} className="gridline" />
            <text x={L - 8} y={y(maxY * k) + 4} textAnchor="end" className="axis">{Math.round(maxY * k)}</text>
          </g>
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <text key={i} x={x(i + 1)} y={H - B + 18} textAnchor="middle" className={`axis ${i + 1 === current ? "strong" : ""}`}>{i + 1}</text>
        ))}
        <line x1={x(current)} x2={x(current)} y1={T} y2={H - B} className="playhead faint" />
        {curves.map((c) => (
          <g key={c.id}>
            <polyline points={c.curve.map((v, i) => `${x(i + 1)},${y(v)}`).join(" ")} fill="none" stroke={LINE_COLORS[c.id]} strokeWidth={2.2} />
            {c.curve.map((v, i) => <circle key={i} cx={x(i + 1)} cy={y(v)} r={3.2} fill={LINE_COLORS[c.id]} />)}
            <text x={W - R + 10} y={labelY.get(c.id)} className="legend-label" fill={LINE_COLORS[c.id]}>{c.id === "OPT" ? "Optimal" : c.id === "CLOCK" ? "Clock" : c.id}</text>
          </g>
        ))}
        <text x={(W - R + L) / 2} y={H - 4} textAnchor="middle" className="axis">number of frames</text>
      </svg>
    </div>
  );
}
