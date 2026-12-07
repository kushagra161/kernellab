# KernelLab: an interactive operating systems lab

**Live demo: https://kushagra161.github.io/kernellab/**

KernelLab turns three core operating-system algorithms into interactive simulations you can edit, replay and compare. The simulation engines are tested against the worked examples in Silberschatz, Galvin & Gagne, *Operating System Concepts*, so they produce exactly the textbook answers.

![CPU scheduling with Gantt chart playback and algorithm comparison](docs/scheduling.png)

## Modules

### CPU scheduling
- FCFS, SJF, SRTF, Round Robin (adjustable quantum), Priority and preemptive Priority.
- **Gantt chart playback:** scrub or play through time and see what is on the CPU, the ready queue in order, and finished processes at every tick.
- **Compare all six algorithms on the same jobs:** average waiting, turnaround and response time, plus context switches, with the lowest highlighted.
- Editable processes and three scenarios that show classic behaviour: the convoy effect, staggered arrivals and starvation.

### Page replacement
- FIFO, LRU, Optimal (Belady's MIN) and Clock (second chance, with visible reference bits).
- Step-by-step frame grid showing hits, faults and the evicted page.
- **Faults-vs-frames chart for all algorithms, with automatic Belady's anomaly detection**: it explains when FIFO gets *more* faults with *more* memory and why stack algorithms like LRU can't.

![Page replacement](docs/paging.png)

### Deadlock avoidance (Banker's algorithm)
- Editable Allocation/Max/Available matrices with Need computed live and input validation.
- Safety algorithm with a **step-by-step trace** of the work vector and the resulting safe sequence, or the processes that are stuck when the state is unsafe.
- Resource requests: granted, must wait (not enough free), refused (more than declared), or refused because it would make the state unsafe. Granted requests can be applied and chained.

![Banker's algorithm](docs/bankers.png)

## Verified against the textbook
| Example | Expected | Test |
|---|---|---|
| FCFS, bursts 24/3/3 | avg wait 17 | ✅ |
| SJF, same jobs | avg wait 3 | ✅ |
| RR q=4, same jobs | avg wait 17/3 | ✅ |
| SRTF with arrivals 0–3 | avg wait 6.5 | ✅ |
| Priority, 5 processes | avg wait 8.2 | ✅ |
| Reference string 7 0 1 2 0 3…, 3 frames | FIFO 15, LRU 12, OPT 9 faults | ✅ |
| 1 2 3 4 1 2 5 1 2 3 4 5 with FIFO | 9 faults with 3 frames, 10 with 4 (Belady) | ✅ |
| Banker's 5×3 example | safe sequence P1 P3 P4 P0 P2; P1 (1,0,2) granted | ✅ |

## Run locally
```bash
npm install
npm run dev    # http://localhost:5173/kernellab/
npm test       # 14 engine tests (Vitest)
```

## Design
The simulation engines (`src/engine`) are pure TypeScript functions with no UI code, which keeps them easy to test. The scheduler runs tick by tick and records the ready queue at every tick, and that recording drives the playback. The UI is React with hand-drawn SVG charts, is keyboard accessible, works on mobile, and respects reduced-motion settings.
