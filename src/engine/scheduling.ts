// CPU scheduling simulator. One tick = one time unit, integer arrival/burst times.
// Records the full timeline plus the ready queue at every tick so the UI can replay it.

export interface Proc {
  id: string;
  arrival: number;
  burst: number;
  priority: number; // lower number = higher priority
}

export type Algorithm = "FCFS" | "SJF" | "SRTF" | "RR" | "PRIORITY" | "PRIORITY_P";

export const ALGORITHMS: { id: Algorithm; name: string; preemptive: boolean }[] = [
  { id: "FCFS", name: "First come, first served", preemptive: false },
  { id: "SJF", name: "Shortest job first", preemptive: false },
  { id: "SRTF", name: "Shortest remaining time", preemptive: true },
  { id: "RR", name: "Round robin", preemptive: true },
  { id: "PRIORITY", name: "Priority", preemptive: false },
  { id: "PRIORITY_P", name: "Priority (preemptive)", preemptive: true },
];

export interface Segment { id: string | null; start: number; end: number } // id null = CPU idle
export interface Tick { time: number; running: string | null; ready: string[]; done: string[] }
export interface ProcStats { id: string; completion: number; turnaround: number; waiting: number; response: number }
export interface Result {
  segments: Segment[];
  ticks: Tick[];
  stats: ProcStats[];
  avgWaiting: number;
  avgTurnaround: number;
  avgResponse: number;
  contextSwitches: number;
  utilization: number; // 0..1
  makespan: number;
}

export function simulate(input: Proc[], algo: Algorithm, quantum = 2): Result {
  const procs = input.map((p, i) => ({ ...p, idx: i, remaining: p.burst, start: -1, completion: -1 }));
  const n = procs.length;
  const ready: typeof procs = [];
  const ticks: Tick[] = [];
  const segments: Segment[] = [];
  let time = 0, finished = 0, running: (typeof procs)[number] | null = null, sliceUsed = 0, switches = 0, busy = 0;
  let lastRunning: string | null | undefined = undefined;
  const arrived = new Set<number>();

  const admit = (t: number) => {
    procs.filter((p) => p.arrival <= t && !arrived.has(p.idx)).sort((a, b) => a.arrival - b.arrival || a.idx - b.idx)
      .forEach((p) => { arrived.add(p.idx); ready.push(p); });
  };
  // Picks the best candidate according to the algorithm; ties go to earlier arrival, then input order.
  const better = (a: (typeof procs)[number], b: (typeof procs)[number]) => {
    const key = (p: (typeof procs)[number]) =>
      algo === "SJF" ? p.burst : algo === "SRTF" ? p.remaining : algo === "PRIORITY" || algo === "PRIORITY_P" ? p.priority : 0;
    return key(a) - key(b) || a.arrival - b.arrival || a.idx - b.idx;
  };
  const pickBest = () => {
    if (!ready.length) return null;
    if (algo === "FCFS" || algo === "RR") return ready.shift()!;
    let best = 0;
    for (let i = 1; i < ready.length; i++) if (better(ready[i], ready[best]) < 0) best = i;
    return ready.splice(best, 1)[0];
  };

  const limit = procs.reduce((s, p) => Math.max(s, p.arrival), 0) + procs.reduce((s, p) => s + p.burst, 0) + 1;
  while (finished < n && time <= limit) {
    admit(time);

    if (running) {
      const preemptByQuantum = algo === "RR" && sliceUsed >= quantum && ready.length > 0;
      const preemptByBetter =
        (algo === "SRTF" || algo === "PRIORITY_P") && ready.some((p) => better(p, running!) < 0);
      if (preemptByQuantum || preemptByBetter) {
        ready.push(running);
        running = null;
      } else if (algo === "RR" && sliceUsed >= quantum) sliceUsed = 0; // nobody waiting: keep running
    }
    if (!running) { running = pickBest(); sliceUsed = 0; }

    const id = running ? running.id : null;
    if (lastRunning !== undefined && id !== lastRunning && lastRunning !== null && id !== null) switches++;
    ticks.push({ time, running: id, ready: ready.map((p) => p.id), done: procs.filter((p) => p.completion >= 0 && p.completion <= time).map((p) => p.id) });
    const last = segments[segments.length - 1];
    if (last && last.id === id && last.end === time) last.end = time + 1;
    else segments.push({ id, start: time, end: time + 1 });
    lastRunning = id;

    if (running) {
      if (running.start < 0) running.start = time;
      running.remaining--;
      sliceUsed++;
      busy++;
      if (running.remaining === 0) {
        running.completion = time + 1;
        finished++;
        running = null;
      }
    }
    time++;
  }
  ticks.push({ time, running: null, ready: [], done: procs.map((p) => p.id) });

  const stats = procs.map((p) => ({
    id: p.id,
    completion: p.completion,
    turnaround: p.completion - p.arrival,
    waiting: p.completion - p.arrival - p.burst,
    response: p.start - p.arrival,
  }));
  const avg = (k: keyof Omit<ProcStats, "id">) => (n ? stats.reduce((s, x) => s + x[k], 0) / n : 0);
  // drop a trailing idle segment if any
  while (segments.length && segments[segments.length - 1].id === null) segments.pop();
  const makespan = segments.length ? segments[segments.length - 1].end : 0;
  return {
    segments, ticks, stats,
    avgWaiting: avg("waiting"), avgTurnaround: avg("turnaround"), avgResponse: avg("response"),
    contextSwitches: switches, utilization: makespan ? busy / makespan : 0, makespan,
  };
}
