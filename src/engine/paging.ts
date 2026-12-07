// Page replacement simulator: FIFO, LRU, Optimal (Belady's MIN) and Clock (second chance).

export type PagingAlgo = "FIFO" | "LRU" | "OPT" | "CLOCK";
export const PAGING_ALGOS: { id: PagingAlgo; name: string }[] = [
  { id: "FIFO", name: "FIFO" },
  { id: "LRU", name: "Least recently used" },
  { id: "OPT", name: "Optimal" },
  { id: "CLOCK", name: "Clock" },
];

export interface Step {
  page: number;
  frames: (number | null)[]; // frame contents after this reference
  fault: boolean;
  victim: number | null; // page evicted, if any
  slot: number; // frame index that was used or hit
  refBits?: boolean[]; // CLOCK only
  hand?: number; // CLOCK only
}

export interface PagingResult { steps: Step[]; faults: number; hits: number }

export function simulatePaging(refs: number[], frameCount: number, algo: PagingAlgo): PagingResult {
  const frames: (number | null)[] = Array(frameCount).fill(null);
  const loadedAt: number[] = Array(frameCount).fill(-1); // FIFO
  const lastUsed: number[] = Array(frameCount).fill(-1); // LRU
  const ref: boolean[] = Array(frameCount).fill(false); // CLOCK
  let hand = 0;
  const steps: Step[] = [];
  let faults = 0;

  refs.forEach((page, t) => {
    const at = frames.indexOf(page);
    if (at >= 0) {
      lastUsed[at] = t;
      ref[at] = true;
      steps.push({ page, frames: [...frames], fault: false, victim: null, slot: at, refBits: algo === "CLOCK" ? [...ref] : undefined, hand: algo === "CLOCK" ? hand : undefined });
      return;
    }
    faults++;
    let slot = frames.indexOf(null);
    if (slot < 0) {
      if (algo === "FIFO") slot = loadedAt.indexOf(Math.min(...loadedAt));
      else if (algo === "LRU") slot = lastUsed.indexOf(Math.min(...lastUsed));
      else if (algo === "OPT") {
        // evict the page whose next use is farthest away (or never)
        let far = -1;
        frames.forEach((p, i) => {
          const next = refs.indexOf(p!, t + 1);
          const dist = next < 0 ? Infinity : next;
          if (dist > far) { far = dist; slot = i; }
        });
      } else {
        while (ref[hand]) { ref[hand] = false; hand = (hand + 1) % frameCount; }
        slot = hand;
        hand = (hand + 1) % frameCount;
      }
    } else if (algo === "CLOCK") hand = (slot + 1) % frameCount;
    const victim = frames[slot];
    frames[slot] = page;
    loadedAt[slot] = t;
    lastUsed[slot] = t;
    ref[slot] = algo === "CLOCK" ? false : true;
    steps.push({ page, frames: [...frames], fault: true, victim, slot, refBits: algo === "CLOCK" ? [...ref] : undefined, hand: algo === "CLOCK" ? hand : undefined });
  });
  return { steps, faults, hits: refs.length - faults };
}

// Faults for 1..maxFrames frames, and whether FIFO shows Belady's anomaly
// (more frames causing more faults).
export function faultCurve(refs: number[], algo: PagingAlgo, maxFrames: number): number[] {
  return Array.from({ length: maxFrames }, (_, i) => simulatePaging(refs, i + 1, algo).faults);
}

export function findBeladyAnomaly(curve: number[]): { from: number; to: number } | null {
  for (let i = 1; i < curve.length; i++) if (curve[i] > curve[i - 1]) return { from: i, to: i + 1 };
  return null;
}

export function parseRefs(s: string): number[] | null {
  const parts = s.split(/[\s,]+/).filter(Boolean);
  if (!parts.length || parts.length > 60) return null;
  const nums = parts.map(Number);
  return nums.every((n) => Number.isInteger(n) && n >= 0 && n < 100) ? nums : null;
}
