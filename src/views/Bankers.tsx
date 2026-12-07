import { useMemo, useState } from "react";
import { need, request, safety, validate, type BankState, type RequestOutcome } from "../engine/bankers";
import { COLORS, NumberInput } from "./shared";

const TEXTBOOK: BankState = {
  available: [3, 3, 2],
  max: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]],
  allocation: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]],
};
const RES = ["A", "B", "C"];

export default function Bankers() {
  const [state, setState] = useState<BankState>(TEXTBOOK);
  const [proc, setProc] = useState(1);
  const [req, setReq] = useState([1, 0, 2]);
  const [outcome, setOutcome] = useState<RequestOutcome | null>(null);
  const invalid = validate(state);
  const nd = useMemo(() => need(state), [state]);
  const result = useMemo(() => (invalid ? null : safety(state)), [state, invalid]);

  const edit = (key: "max" | "allocation", i: number, j: number, v: number) => {
    setOutcome(null);
    setState({ ...state, [key]: state[key].map((row, a) => (a === i ? row.map((x, b) => (b === j ? v : x)) : row)) });
  };

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Deadlock avoidance (Banker's algorithm)</h1>
          <p>The OS only grants a request if, afterwards, there is still some order in which every process can finish. Edit the tables and test requests.</p>
        </div>
        <button className="ghost" onClick={() => { setState(TEXTBOOK); setOutcome(null); }}>Reset to textbook example</button>
      </header>

      <section className="card">
        <div className="matrices">
          <table className="grid-table matrix">
            <thead>
              <tr><th rowSpan={2}>Process</th><th colSpan={3}>Allocated</th><th colSpan={3}>Maximum</th><th colSpan={3}>Still needs</th></tr>
              <tr>{[0, 1, 2].flatMap((g) => RES.map((r) => <th key={`${g}${r}`} className="sub">{r}</th>))}</tr>
            </thead>
            <tbody>
              {state.max.map((_, i) => (
                <tr key={i} className={result && !result.safe && result.stuck.includes(i) ? "stuck" : ""}>
                  <td><span className="chip" style={{ "--c": COLORS[i] } as React.CSSProperties}>P{i}</span></td>
                  {state.allocation[i].map((v, j) => <td key={`a${j}`}><NumberInput label={`P${i} allocated ${RES[j]}`} value={v} onChange={(x) => edit("allocation", i, j, x)} width={46} /></td>)}
                  {state.max[i].map((v, j) => <td key={`m${j}`}><NumberInput label={`P${i} maximum ${RES[j]}`} value={v} onChange={(x) => edit("max", i, j, x)} width={46} /></td>)}
                  {nd[i].map((v, j) => <td key={`n${j}`} className={`tnum need ${v < 0 ? "neg" : ""}`}>{v}</td>)}
                </tr>
              ))}
              <tr className="avail">
                <td>Free now</td>
                {state.available.map((v, j) => (
                  <td key={j}><NumberInput label={`Available ${RES[j]}`} value={v} onChange={(x) => { setOutcome(null); setState({ ...state, available: state.available.map((a, b) => (b === j ? x : a)) }); }} width={46} /></td>
                ))}
                <td colSpan={6} />
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {invalid ? (
        <p className="error" role="alert">{invalid}</p>
      ) : result && (
        <section className={`card verdict ${result.safe ? "safe" : "unsafe"}`}>
          <h2>{result.safe ? "Safe state" : "Unsafe state: a deadlock is possible"}</h2>
          {result.safe ? (
            <>
              <p>Every process can finish if they run in this order:</p>
              <ol className="sequence">
                {result.sequence.map((p) => <li key={p}><span className="chip" style={{ "--c": COLORS[p] } as React.CSSProperties}>P{p}</span></li>)}
              </ol>
            </>
          ) : (
            <p>{result.stuck.map((p) => `P${p}`).join(", ")} can never get what they still need, whatever order the others run in.</p>
          )}
          <table className="grid-table trace">
            <thead><tr><th>Step</th><th>Runs</th><th>Needs</th><th>Free before</th><th>Free after it finishes and releases</th></tr></thead>
            <tbody>
              {result.steps.map((s, k) => (
                <tr key={k}>
                  <td className="tnum">{k + 1}</td>
                  <td><span className="chip" style={{ "--c": COLORS[s.process] } as React.CSSProperties}>P{s.process}</span></td>
                  <td className="tnum">({s.need.join(", ")})</td>
                  <td className="tnum">({s.workBefore.join(", ")})</td>
                  <td className="tnum">({s.workAfter.join(", ")})</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="card">
        <h2>Test a request</h2>
        <div className="request-row">
          <label className="inline">Process
            <select value={proc} onChange={(e) => { setProc(Number(e.target.value)); setOutcome(null); }}>
              {state.max.map((_, i) => <option key={i} value={i}>P{i}</option>)}
            </select>
          </label>
          {RES.map((r, j) => (
            <label key={r} className="inline">{r}<NumberInput label={`Request ${r}`} value={req[j]} onChange={(v) => { setReq(req.map((x, b) => (b === j ? v : x))); setOutcome(null); }} width={52} /></label>
          ))}
          <button onClick={() => setOutcome(request(state, proc, req))} disabled={!!invalid}>Request resources</button>
        </div>
        {outcome && (
          <div className={`outcome-box ${outcome.granted ? "ok" : "no"}`} role="status">
            {outcome.granted ? (
              <>
                <p><strong>Granted.</strong> The system stays safe; one finishing order is {outcome.result.sequence.map((p) => `P${p}`).join(" → ")}.</p>
                <button className="ghost" onClick={() => { setState(outcome.state); setOutcome(null); }}>Apply to the tables</button>
              </>
            ) : (
              <p><strong>P{proc} must wait.</strong> {outcome.reason}</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
