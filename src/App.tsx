import { useEffect, useState } from "react";
import Scheduling from "./views/Scheduling";
import Paging from "./views/Paging";
import Bankers from "./views/Bankers";

const VIEWS = [
  { id: "scheduling", name: "CPU scheduling", desc: "Who runs next", Comp: Scheduling },
  { id: "paging", name: "Page replacement", desc: "What leaves memory", Comp: Paging },
  { id: "deadlock", name: "Deadlock avoidance", desc: "Banker's algorithm", Comp: Bankers },
] as const;
type ViewId = (typeof VIEWS)[number]["id"];

const fromHash = (): ViewId => (VIEWS.find((v) => `#${v.id}` === window.location.hash)?.id ?? "scheduling");

export default function App() {
  const [view, setView] = useState<ViewId>(fromHash);
  useEffect(() => {
    const on = () => setView(fromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const Current = VIEWS.find((v) => v.id === view)!.Comp;
  return (
    <div className="shell">
      <aside className="sidebar">
        <a className="brand" href="#scheduling">
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
            <rect x="5" y="5" width="18" height="18" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
            <rect x="10" y="10" width="8" height="8" rx="1.5" fill="#7c9cff" />
            {[9, 14, 19].map((v) => (
              <g key={v} stroke="currentColor" strokeWidth="1.6"><line x1={v} y1="1" x2={v} y2="5" /><line x1={v} y1="23" x2={v} y2="27" /><line x1="1" y1={v} x2="5" y2={v} /><line x1="23" y1={v} x2="27" y2={v} /></g>
            ))}
          </svg>
          KernelLab
        </a>
        <nav aria-label="Topics">
          {VIEWS.map((v) => (
            <a key={v.id} href={`#${v.id}`} className={view === v.id ? "on" : ""} aria-current={view === v.id ? "page" : undefined}>
              <span>{v.name}</span>
              <small>{v.desc}</small>
            </a>
          ))}
        </nav>
        <p className="side-foot">
          Interactive operating-systems lab. Results match the worked examples in <cite>Operating System Concepts</cite>.
          <br />
          <a href="https://github.com/kushagra161/kernellab">Source on GitHub</a>
        </p>
      </aside>
      <main className="main"><Current /></main>
    </div>
  );
}
