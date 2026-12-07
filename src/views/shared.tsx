import { useEffect, useRef, useState } from "react";

export const COLORS = ["#7c9cff", "#ff8fb1", "#6fe3c1", "#ffc861", "#c59bff", "#5ed3f3", "#ff9f6b", "#b8e36d", "#f4a3ff", "#9fb4c8"];

export function useWidth<T extends HTMLElement>(): [React.RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(800);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

// Steps a playhead from 0..max while `playing` is true.
export function usePlayback(max: number, speedMs = 450) {
  const [t, setT] = useState(max);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { setT(max); setPlaying(false); }, [max]);
  useEffect(() => {
    if (!playing) return;
    if (t >= max) { setPlaying(false); return; }
    const id = setTimeout(() => setT((x) => x + 1), speedMs);
    return () => clearTimeout(id);
  }, [playing, t, max, speedMs]);
  const play = () => { if (t >= max) setT(0); setPlaying(true); };
  return { t, setT: (v: number) => { setPlaying(false); setT(v); }, playing, play, pause: () => setPlaying(false) };
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; name: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={value === o.id} className={value === o.id ? "on" : ""} onClick={() => onChange(o.id)}>
          {o.name}
        </button>
      ))}
    </div>
  );
}

export function NumberInput({ value, onChange, min = 0, max = 99, label, width = 56 }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string; width?: number }) {
  return (
    <input
      className="num-input"
      type="number"
      aria-label={label}
      value={value}
      min={min}
      max={max}
      style={{ width }}
      onChange={(e) => {
        const v = Math.round(Number(e.target.value));
        if (!Number.isNaN(v)) onChange(Math.max(min, Math.min(max, v)));
      }}
    />
  );
}

export function Scrubber({ t, max, setT, playing, play, pause, unit }: { t: number; max: number; setT: (v: number) => void; playing: boolean; play: () => void; pause: () => void; unit: string }) {
  return (
    <div className="scrubber">
      <button className="play" onClick={playing ? pause : play} aria-label={playing ? "Pause" : "Play"}>
        {playing ? (
          <svg width="14" height="14" viewBox="0 0 14 14"><rect x="2" y="1" width="3.5" height="12" fill="currentColor" /><rect x="8.5" y="1" width="3.5" height="12" fill="currentColor" /></svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 1l10 6-10 6z" fill="currentColor" /></svg>
        )}
      </button>
      <input type="range" min={0} max={max} value={t} onChange={(e) => setT(Number(e.target.value))} aria-label={`Position in ${unit}`} />
      <span className="scrub-label">{unit} {t} of {max}</span>
    </div>
  );
}
