// Checked against the worked examples in Silberschatz, Galvin & Gagne, "Operating System Concepts".
import { describe, expect, it } from "vitest";
import { simulate, type Proc } from "../src/engine/scheduling";
import { simulatePaging, faultCurve, findBeladyAnomaly, parseRefs } from "../src/engine/paging";
import { safety, request, need, validate, type BankState } from "../src/engine/bankers";

const p = (id: string, arrival: number, burst: number, priority = 0): Proc => ({ id, arrival, burst, priority });

describe("CPU scheduling", () => {
  const convoy = [p("P1", 0, 24), p("P2", 0, 3), p("P3", 0, 3)];

  it("FCFS: convoy effect, average wait 17", () => {
    const r = simulate(convoy, "FCFS");
    expect(r.avgWaiting).toBe(17);
    expect(r.segments.map((s) => s.id)).toEqual(["P1", "P2", "P3"]);
  });

  it("SJF: same jobs, average wait 3", () => {
    expect(simulate(convoy, "SJF").avgWaiting).toBe(3);
  });

  it("Round robin q=4: average wait 17/3", () => {
    const r = simulate(convoy, "RR", 4);
    expect(r.avgWaiting).toBeCloseTo(17 / 3, 5);
    expect(r.segments.map((s) => `${s.id}:${s.start}-${s.end}`).slice(0, 4)).toEqual(["P1:0-4", "P2:4-7", "P3:7-10", "P1:10-30"]);
  });

  it("SRTF with arrivals: average wait 6.5", () => {
    const r = simulate([p("P1", 0, 8), p("P2", 1, 4), p("P3", 2, 9), p("P4", 3, 5)], "SRTF");
    expect(r.avgWaiting).toBe(6.5);
    expect(r.segments.map((s) => s.id)).toEqual(["P1", "P2", "P4", "P1", "P3"]);
  });

  it("Non-preemptive priority: average wait 8.2", () => {
    const r = simulate([p("P1", 0, 10, 3), p("P2", 0, 1, 1), p("P3", 0, 2, 4), p("P4", 0, 1, 5), p("P5", 0, 5, 2)], "PRIORITY");
    expect(r.avgWaiting).toBeCloseTo(8.2, 5);
    expect(r.segments.map((s) => s.id)).toEqual(["P2", "P5", "P1", "P3", "P4"]);
  });

  it("handles idle CPU gaps and counts context switches", () => {
    const r = simulate([p("A", 0, 2), p("B", 5, 1)], "FCFS");
    expect(r.segments).toEqual([{ id: "A", start: 0, end: 2 }, { id: null, start: 2, end: 5 }, { id: "B", start: 5, end: 6 }]);
    expect(r.utilization).toBeCloseTo(3 / 6, 5);
    expect(simulate(convoy, "RR", 4).contextSwitches).toBe(3); // P1→P2, P2→P3, P3→P1
  });

  it("records the ready queue at each tick for playback", () => {
    const r = simulate(convoy, "FCFS");
    expect(r.ticks[0]).toMatchObject({ time: 0, running: "P1", ready: ["P2", "P3"] });
    expect(r.ticks[24]).toMatchObject({ running: "P2", ready: ["P3"], done: ["P1"] });
  });
});

describe("Page replacement", () => {
  const refs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
  it("textbook string with 3 frames: FIFO 15, LRU 12, OPT 9", () => {
    expect(simulatePaging(refs, 3, "FIFO").faults).toBe(15);
    expect(simulatePaging(refs, 3, "LRU").faults).toBe(12);
    expect(simulatePaging(refs, 3, "OPT").faults).toBe(9);
  });
  it("Clock never does better than OPT and evicts something on each full fault", () => {
    const r = simulatePaging(refs, 3, "CLOCK");
    expect(r.faults).toBeGreaterThanOrEqual(9);
    r.steps.filter((s, i) => s.fault && i >= 3).forEach((s) => expect(s.victim).not.toBeNull());
  });
  it("detects Belady's anomaly for FIFO", () => {
    const b = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
    const curve = faultCurve(b, "FIFO", 5);
    expect(curve[2]).toBe(9);
    expect(curve[3]).toBe(10);
    expect(findBeladyAnomaly(curve)).toEqual({ from: 3, to: 4 });
    expect(findBeladyAnomaly(faultCurve(b, "LRU", 5))).toBeNull(); // stack algorithms are immune
  });
  it("parses reference strings", () => {
    expect(parseRefs("7, 0 1,2")).toEqual([7, 0, 1, 2]);
    expect(parseRefs("1 x 2")).toBeNull();
  });
});

describe("Banker's algorithm", () => {
  const state: BankState = {
    available: [3, 3, 2],
    max: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]],
    allocation: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]],
  };
  it("computes Need and finds the safe sequence P1 P3 P4 P0 P2", () => {
    expect(need(state)[0]).toEqual([7, 4, 3]);
    const r = safety(state);
    expect(r.safe).toBe(true);
    expect(r.sequence).toEqual([1, 3, 4, 0, 2]);
  });
  it("grants P1 (1,0,2), refuses P4 (3,3,0) for lack of resources and P0 (0,2,0) as unsafe after that", () => {
    const g = request(state, 1, [1, 0, 2]);
    expect(g.granted).toBe(true);
    if (!g.granted) return;
    expect(request(g.state, 4, [3, 3, 0]).granted).toBe(false);
    const unsafe = request(g.state, 0, [0, 2, 0]);
    expect(unsafe.granted).toBe(false);
    if (!unsafe.granted) expect(unsafe.reason).toMatch(/unsafe/);
  });
  it("rejects requests above declared need and invalid states", () => {
    const r = request(state, 3, [1, 1, 1]);
    expect(r.granted).toBe(false);
    expect(validate({ ...state, allocation: [[9, 9, 9], ...state.allocation.slice(1)] })).toMatch(/more/);
  });
});
