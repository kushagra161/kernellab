// Banker's algorithm: safety check with a step-by-step trace, and resource-request evaluation.

export interface BankState {
  available: number[];
  max: number[][];
  allocation: number[][];
}

export interface SafetyStep {
  process: number;
  need: number[];
  workBefore: number[];
  workAfter: number[];
}

export interface SafetyResult {
  safe: boolean;
  sequence: number[];
  steps: SafetyStep[];
  stuck: number[]; // processes that could never finish (when unsafe)
}

export const need = (s: BankState) => s.max.map((row, i) => row.map((m, j) => m - s.allocation[i][j]));
const le = (a: number[], b: number[]) => a.every((x, i) => x <= b[i]);

export function validate(s: BankState): string | null {
  for (let i = 0; i < s.max.length; i++)
    for (let j = 0; j < s.available.length; j++) {
      if (s.allocation[i][j] > s.max[i][j]) return `P${i} holds more ${String.fromCharCode(65 + j)} than its maximum.`;
      if (s.allocation[i][j] < 0 || s.max[i][j] < 0) return "Values cannot be negative.";
    }
  if (s.available.some((x) => x < 0)) return "Available cannot be negative.";
  return null;
}

export function safety(s: BankState): SafetyResult {
  const nd = need(s);
  let work = [...s.available];
  const finish = s.max.map(() => false);
  const sequence: number[] = [];
  const steps: SafetyStep[] = [];
  let progress = true;
  while (progress) {
    progress = false;
    for (let i = 0; i < finish.length; i++) {
      if (!finish[i] && le(nd[i], work)) {
        const after = work.map((w, j) => w + s.allocation[i][j]);
        steps.push({ process: i, need: nd[i], workBefore: work, workAfter: after });
        work = after;
        finish[i] = true;
        sequence.push(i);
        progress = true;
      }
    }
  }
  return { safe: finish.every(Boolean), sequence, steps, stuck: finish.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0) };
}

export type RequestOutcome =
  | { granted: true; state: BankState; result: SafetyResult }
  | { granted: false; reason: string; result?: SafetyResult };

export function request(s: BankState, p: number, req: number[]): RequestOutcome {
  const nd = need(s);
  if (!le(req, nd[p])) return { granted: false, reason: `P${p} asked for more than it declared it would ever need.` };
  if (!le(req, s.available)) return { granted: false, reason: `Not enough resources free right now, so P${p} must wait.` };
  const next: BankState = {
    available: s.available.map((a, j) => a - req[j]),
    max: s.max,
    allocation: s.allocation.map((row, i) => (i === p ? row.map((x, j) => x + req[j]) : row)),
  };
  const result = safety(next);
  if (!result.safe) return { granted: false, reason: `Granting this would leave the system in an unsafe state (possible deadlock), so P${p} must wait.`, result };
  return { granted: true, state: next, result };
}
