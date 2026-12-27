// Dev-only tilt test page: /dev/round/toronto?tilt=1
// Open it on a real phone (iPhone needs HTTPS: `npm run dev:https`).
// Shows the live z value (raw and smoothed), the detector's state, the
// calibration and every trigger, with the same numbers as the game
// (content.ts → tilt), which you can try out here before changing them.
import { useEffect, useRef, useState } from 'react';
import { content } from './content';
import {
  contentRotation, feedTilt, listenMotion, motionSupported, newTiltState, requestMotion, tiltPhase, vibrate,
  type Sample, type Sign, type TiltSettings,
} from './tilt';

const KEEP_MS = 10_000; // readings kept for "Copy recording"
const GRAPH_MS = 4000;

interface Trigger { at: number; sign: Sign; meaning: string }

export function TiltLab() {
  const [cfg, setCfg] = useState<TiltSettings>(() => ({ ...content.tilt }));
  const [permission, setPermission] = useState<string>('not asked');
  const [running, setRunning] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const [downSign, setDownSign] = useState<Sign | null>(null);
  const [log, setLog] = useState<Trigger[]>([]);
  const [flash, setFlash] = useState<{ kind: 'g' | 'p' | 'cal'; at: number } | null>(null);
  const [, setFrame] = useState(0);
  const [copied, setCopied] = useState('');

  const samples = useRef<Sample[]>([]);
  const smoothed = useRef<{ t: number; z: number }[]>([]);
  const state = useRef(newTiltState());
  const rate = useRef({ n: 0, since: performance.now(), hz: 0 });
  const cfgRef = useRef(cfg); cfgRef.current = cfg;
  const calRef = useRef(calibrating); calRef.current = calibrating;
  const downRef = useRef(downSign); downRef.current = downSign;

  useEffect(() => {
    if (!running) return;
    const stop = listenMotion((s) => {
      samples.current.push(s);
      while (samples.current.length && s.t - samples.current[0].t > KEEP_MS) samples.current.shift();
      const r = feedTilt(state.current, s, cfgRef.current);
      state.current = r.state;
      smoothed.current.push({ t: s.t, z: r.state.smooth ?? 0 });
      while (smoothed.current.length && s.t - smoothed.current[0].t > GRAPH_MS) smoothed.current.shift();
      rate.current.n++;
      if (s.t - rate.current.since > 1000) rate.current = { n: 0, since: s.t, hz: Math.round((rate.current.n * 1000) / (s.t - rate.current.since)) };
      if (!r.fired) return;
      let meaning = `z ${r.fired > 0 ? '+' : '−'}`;
      if (calRef.current) {
        setDownSign(r.fired);
        setCalibrating(false);
        meaning += ' → calibrated as DOWN';
        setFlash({ kind: 'cal', at: s.t });
      } else if (downRef.current != null) {
        const got = r.fired === downRef.current;
        meaning += got ? ' → ✓ GOT IT (down)' : ' → ↷ PASS (up)';
        setFlash({ kind: got ? 'g' : 'p', at: s.t });
      }
      vibrate(60);
      setLog((l) => [{ at: s.t, sign: r.fired!, meaning }, ...l].slice(0, 30));
    });
    return stop;
  }, [running]);

  // Redraw ~15 times a second (not on every reading).
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setFrame((f) => f + 1), 66);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 500);
    return () => clearTimeout(t);
  }, [flash]);

  const enable = () => {
    // Must be called straight from the tap (iPhone rule).
    requestMotion().then((r) => {
      setPermission(r);
      if (r === 'granted') { state.current = newTiltState(); setRunning(true); }
    });
  };

  const last = samples.current[samples.current.length - 1];
  const now = performance.now();
  const phase = tiltPhase(state.current, now, cfg);
  const smooth = state.current.smooth ?? 0;
  const pageLandscape = window.innerWidth > window.innerHeight;
  const rotation = last ? contentRotation(last.x ?? 0, last.y ?? 0, pageLandscape, downSign) : 0;
  const stale = !last || now - last.t > 1000;

  // z graph: -12..12, with the trigger and reset lines.
  const W = 340, H = 140, zy = (z: number) => H / 2 - (Math.max(-12, Math.min(12, z)) / 12) * (H / 2);
  const pts = smoothed.current.map((p) => `${(W * (1 - (now - p.t) / GRAPH_MS)).toFixed(1)},${zy(p.z).toFixed(1)}`).join(' ');
  const rawPts = samples.current.filter((p) => now - p.t < GRAPH_MS).map((p) => `${(W * (1 - (now - p.t) / GRAPH_MS)).toFixed(1)},${zy(p.z).toFixed(1)}`).join(' ');

  const copy = async () => {
    const t0 = samples.current[0]?.t ?? 0;
    const text = JSON.stringify(samples.current.map((s) => ({ t: Math.round(s.t - t0), z: Math.round(s.z * 100) / 100 })));
    try { await navigator.clipboard.writeText(text); setCopied(`Copied ${samples.current.length} readings`); } catch { setCopied(text.slice(0, 2000)); }
  };

  const ctor = typeof window !== 'undefined' ? (window.DeviceMotionEvent as unknown as { requestPermission?: unknown } | undefined) : undefined;
  const num = (k: keyof TiltSettings, step: number) => (
    <label key={k} className="row" style={{ gap: 4, fontSize: 16 }}>
      {k}
      <input type="number" step={step} value={cfg[k]} onChange={(e) => setCfg((x) => ({ ...x, [k]: Number(e.target.value) }))} style={{ width: 80, fontSize: 16 }} />
    </label>
  );

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'auto', background: '#10233f', color: '#fff' }}>
      {flash && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, pointerEvents: 'none', display: 'grid', placeItems: 'center', fontSize: 120, fontWeight: 900, background: flash.kind === 'g' ? '#2f9e5b' : flash.kind === 'p' ? '#f08a24' : '#2d7dd2' }}>
          {flash.kind === 'g' ? '✓' : flash.kind === 'p' ? '↷' : '↧'}
        </div>
      )}
      <div style={{ display: 'grid', gap: 10, padding: 12, maxWidth: 520, margin: '0 auto' }}>
        <div className="row"><a href="?" style={{ color: '#9cf' }}>← Toronto lab</a><h2 style={{ margin: 0 }}>Tilt test</h2></div>
        <div style={{ fontSize: 16, opacity: 0.85 }}>
          HTTPS: {window.isSecureContext ? '✓' : '✗ (iPhone needs npm run dev:https)'} · DeviceMotion: {motionSupported() ? '✓' : '✗'} · needs permission: {typeof ctor?.requestPermission === 'function' ? 'yes (iPhone)' : 'no'} · permission: <strong>{permission}</strong>
        </div>
        {!running && <button onClick={enable} style={{ fontSize: 30, minHeight: 90 }}>📱 Enable motion</button>}
        {running && (
          <>
            <div className="row">
              <button onClick={() => { setCalibrating(true); setDownSign(null); }} style={{ fontSize: 20 }}>{calibrating ? '↧ Tilt down once now…' : '↧ Calibrate (tilt down once)'}</button>
              <button className="secondary" onClick={() => setLog([])}>Clear log</button>
              <button className="secondary" onClick={copy}>Copy recording (10 s)</button>
            </div>
            {copied && <div style={{ fontSize: 12, wordBreak: 'break-all', maxHeight: 80, overflow: 'auto' }}>{copied}</div>}
            <div style={{ fontSize: 22, fontVariantNumeric: 'tabular-nums', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              <span>raw z: <strong>{last ? last.z.toFixed(2) : '—'}</strong></span>
              <span>smooth z: <strong>{smooth.toFixed(2)}</strong></span>
              <span>x: {last ? (last.x ?? 0).toFixed(2) : '—'}</span>
              <span>y: {last ? (last.y ?? 0).toFixed(2) : '—'}</span>
              <span>state: <strong>{phase}</strong></span>
              <span>{rate.current.hz} readings/s{stale ? ' ⚠️ no data' : ''}</span>
              <span>down = <strong>{downSign == null ? 'not calibrated' : downSign > 0 ? 'z +' : 'z −'}</strong></span>
              <span>word turn: {rotation}°</span>
            </div>
            <svg width={W} height={H} style={{ background: '#0a1730', borderRadius: 8, maxWidth: '100%' }} aria-label="z over the last 4 seconds">
              {[cfg.triggerZ, -cfg.triggerZ].map((z) => <line key={z} x1={0} x2={W} y1={zy(z)} y2={zy(z)} stroke="#f08a24" strokeDasharray="6 4" />)}
              {[cfg.resetZ, -cfg.resetZ].map((z) => <line key={z} x1={0} x2={W} y1={zy(z)} y2={zy(z)} stroke="#2f9e5b" strokeDasharray="2 4" />)}
              <line x1={0} x2={W} y1={zy(0)} y2={zy(0)} stroke="#456" />
              <polyline points={rawPts} fill="none" stroke="#7a8aa0" strokeWidth={1} />
              <polyline points={pts} fill="none" stroke="#fff" strokeWidth={3} />
            </svg>
            <div style={{ fontSize: 14, opacity: 0.8 }}>White = smoothed, grey = raw. Orange dashes = trigger (±{cfg.triggerZ}), green dots = back upright (±{cfg.resetZ}).</div>
          </>
        )}
        <div className="row" style={{ gap: 10 }}>
          {num('triggerZ', 0.5)}{num('triggerMs', 10)}{num('resetZ', 0.5)}{num('cooldownMs', 50)}{num('smoothing', 0.05)}
        </div>
        <div style={{ fontSize: 14, opacity: 0.8 }}>Changes here are for this page only. Put the numbers that work in content.ts → tilt.</div>
        <div>
          <strong>Triggers</strong>
          {log.length === 0 && <div style={{ opacity: 0.7 }}>None yet. Hold the phone upright on your forehead, then tilt it to the floor or the ceiling.</div>}
          {log.map((x) => <div key={x.at} style={{ fontSize: 18 }}>{((x.at - (log[log.length - 1]?.at ?? x.at)) / 1000).toFixed(1)} s · {x.meaning}</div>)}
        </div>
      </div>
    </div>
  );
}
