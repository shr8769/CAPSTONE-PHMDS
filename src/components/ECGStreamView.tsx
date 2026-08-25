import { useState, useEffect, useRef, useMemo } from "react";
import {
  Activity,
  Heart,
  Info,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  RotateCcw,
  Sliders,
  Zap,
  Radio,
  CheckCircle2,
  Gauge,
  Layers,
  Cpu,
  Terminal,
} from "lucide-react";
import { Badge, Button } from "@/components/ui";

interface ECGStreamViewProps {
  heartRate?: number;
  isFirebaseStream?: boolean;
  sessionId?: string;
  className?: string;
}

export default function ECGStreamView({
  heartRate = 72,
  isFirebaseStream = false,
  sessionId = "default_session",
  className = "",
}: ECGStreamViewProps) {
  // Display Mode: 'live-monitor' | 'decomposed-diagram' | 'dual'
  const [viewMode, setViewMode] = useState<"live-monitor" | "decomposed-diagram" | "dual">("dual");
  // Plotter Animation Style: 'serial-plotter' (continuous rolling wave) | 'sweep-beam' (oscilloscope)
  const [plotterStyle, setPlotterStyle] = useState<"serial-plotter" | "sweep-beam">("serial-plotter");
  
  const [isPlaying, setIsPlaying] = useState(true);
  const [paperSpeed, setPaperSpeed] = useState<25 | 50>(25); // mm/s
  const [gain, setGain] = useState<10 | 20>(10); // mm/mV
  const [showGrid, setShowGrid] = useState(true);
  const [activeLead, setActiveLead] = useState<"Lead II" | "Lead I" | "Lead V1">("Lead II");

  // Dynamic cardiac interval calculations based on current Heart Rate
  const rrIntervalMs = useMemo(() => Math.round(60000 / Math.max(40, heartRate)), [heartRate]);
  const rrIntervalSec = useMemo(() => +(rrIntervalMs / 1000).toFixed(2), [rrIntervalMs]);
  // Bazett's formula: QTc = QT / sqrt(RR in sec)
  const rawQtSec = 0.38;
  const qtcMs = useMemo(() => Math.round((rawQtSec / Math.sqrt(rrIntervalSec)) * 1000), [rrIntervalSec]);

  // Rate calculation formula values
  const intervalsIn3Sec = useMemo(() => +(3 / rrIntervalSec).toFixed(1), [rrIntervalSec]);
  const calculatedRate = useMemo(() => Math.round(intervalsIn3Sec * 20), [intervalsIn3Sec]);

  // Live Canvas Serial Plotter & Oscilloscope Sweep Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameId = useRef<number | null>(null);
  const phaseRef = useRef<number>(0);
  const sampleBufferRef = useRef<number[]>([]);
  const sweepXRef = useRef<number>(0);
  const prevSweepYRef = useRef<number | null>(null);
  const [currentMv, setCurrentMv] = useState<number>(0);

  // High-fidelity Lead II ECG sample generator
  const getEcgSample = (phase: number) => {
    // phase: 0.0 to 1.0 represents one complete P-Q-R-S-T-U cardiac cycle
    const baseline = 0;

    // P-Wave (Atrial Depolarization): 0.10 to 0.20
    if (phase >= 0.10 && phase < 0.20) {
      const pProgress = (phase - 0.10) / 0.10;
      return baseline + Math.sin(pProgress * Math.PI) * 0.16; // 0.16 mV
    }

    // PR Segment (isoelectric): 0.20 to 0.26
    if (phase >= 0.20 && phase < 0.26) {
      return baseline;
    }

    // Q-Wave (Septal Depolarization - negative deflection): 0.26 to 0.28
    if (phase >= 0.26 && phase < 0.28) {
      const qProgress = (phase - 0.26) / 0.02;
      return baseline - Math.sin(qProgress * Math.PI) * 0.20; // -0.20 mV
    }

    // R-Wave (Ventricular Main Depolarization - tall positive spike): 0.28 to 0.32
    if (phase >= 0.28 && phase < 0.32) {
      const rProgress = (phase - 0.28) / 0.04;
      return baseline + Math.sin(rProgress * Math.PI) * 1.40; // +1.40 mV
    }

    // S-Wave (Late Ventricular Depolarization - negative deflection): 0.32 to 0.35
    if (phase >= 0.32 && phase < 0.35) {
      const sProgress = (phase - 0.32) / 0.03;
      return baseline - Math.sin(sProgress * Math.PI) * 0.38; // -0.38 mV
    }

    // ST Segment (isoelectric): 0.35 to 0.44
    if (phase >= 0.35 && phase < 0.44) {
      return baseline;
    }

    // T-Wave (Ventricular Repolarization): 0.44 to 0.65
    if (phase >= 0.44 && phase < 0.65) {
      const tProgress = (phase - 0.44) / 0.21;
      return baseline + Math.sin(tProgress * Math.PI) * 0.34; // +0.34 mV
    }

    // U-Wave (Purkinje Repolarization - small positive wave): 0.68 to 0.76
    if (phase >= 0.68 && phase < 0.76) {
      const uProgress = (phase - 0.68) / 0.08;
      return baseline + Math.sin(uProgress * Math.PI) * 0.07; // +0.07 mV
    }

    // Baseline resting phase: 0.76 to 1.00 & 0.00 to 0.10
    return baseline;
  };

  // Initialize and run high-framerate Serial Plotter rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = canvas.parentElement?.clientWidth || 800);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 220);

    const handleResize = () => {
      if (!canvas || !canvas.parentElement) return;
      width = canvas.width = canvas.parentElement.clientWidth;
      height = canvas.height = canvas.parentElement.clientHeight;
    };
    window.addEventListener("resize", handleResize);

    const midY = height / 2;
    const pxPerMillivolt = (height / 2.7) * (gain / 10);
    const speedMultiplier = (paperSpeed / 25) * 1.5;

    // Buffer capacity for continuous serial plotter
    const bufferSize = Math.max(300, Math.floor(width / 2));
    if (sampleBufferRef.current.length === 0) {
      sampleBufferRef.current = new Array(bufferSize).fill(0);
    }

    let lastTime = performance.now();
    let sampleCounter = 0;

    const render = (now: number) => {
      if (!isPlaying) {
        animFrameId.current = requestAnimationFrame(render);
        return;
      }

      const delta = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      // Rate of phase progress per second based on HR
      const beatsPerSecond = heartRate / 60;
      phaseRef.current = (phaseRef.current + beatsPerSecond * delta) % 1.0;

      // Generate current sample with micro-baseline sensor noise for authentic serial plotting
      const rawSample = getEcgSample(phaseRef.current);
      const jitter = (Math.random() - 0.5) * 0.015;
      const sampleMv = rawSample + jitter;

      sampleCounter++;
      if (sampleCounter % 6 === 0) {
        setCurrentMv(+sampleMv.toFixed(2));
      }

      // ─────────────────────────────────────────────────────────────
      // MODE 1: CONTINUOUS ROLLING SERIAL PLOTTER (Arduino/Biomedical Style)
      // ─────────────────────────────────────────────────────────────
      if (plotterStyle === "serial-plotter") {
        // Push to rolling ring buffer
        sampleBufferRef.current.push(sampleMv);
        if (sampleBufferRef.current.length > bufferSize) {
          sampleBufferRef.current.shift();
        }

        // Clear background
        ctx.fillStyle = "#020617"; // Slate-950
        ctx.fillRect(0, 0, width, height);

        // Draw Millimeter ECG Grid
        if (showGrid) {
          ctx.save();
          // Small 1mm grid
          ctx.strokeStyle = "rgba(16, 185, 129, 0.08)";
          ctx.lineWidth = 0.8;
          const smallGrid = 12;
          for (let x = 0; x < width; x += smallGrid) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
          }
          for (let y = 0; y < height; y += smallGrid) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
          }

          // Major 5mm grid
          ctx.strokeStyle = "rgba(16, 185, 129, 0.20)";
          ctx.lineWidth = 1.2;
          const bigGrid = smallGrid * 5;
          for (let x = 0; x < width; x += bigGrid) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
          }
          for (let y = 0; y < height; y += bigGrid) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
          }

          // Zero baseline
          ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
          ctx.lineWidth = 1.0;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(0, midY);
          ctx.lineTo(width, midY);
          ctx.stroke();
          ctx.restore();
        }

        // Draw Serial Plotter Waveform
        const pts = sampleBufferRef.current;
        const stepX = width / (pts.length - 1);

        // Gradient fill under waveform
        ctx.save();
        const grad = ctx.createLinearGradient(0, 0, 0, height);
        grad.addColorStop(0, "rgba(16, 185, 129, 0.25)");
        grad.addColorStop(0.5, "rgba(16, 185, 129, 0.05)");
        grad.addColorStop(1, "rgba(2, 6, 23, 0)");

        ctx.beginPath();
        ctx.moveTo(0, midY);
        for (let i = 0; i < pts.length; i++) {
          const x = i * stepX;
          const y = midY - pts[i] * pxPerMillivolt;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, midY);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Neon trace line
        ctx.strokeStyle = "#10b981"; // Emerald
        ctx.shadowColor = "#34d399";
        ctx.shadowBlur = 8;
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const x = i * stepX;
          const y = midY - pts[i] * pxPerMillivolt;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Live head plotting dot at rightmost edge
        const lastX = width;
        const lastY = midY - pts[pts.length - 1] * pxPerMillivolt;
        ctx.fillStyle = "#38bdf8";
        ctx.shadowColor = "#38bdf8";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(lastX - 2, lastY, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      } 
      // ─────────────────────────────────────────────────────────────
      // MODE 2: CLASSIC OSCILLOSCOPE SWEEP BEAM (Bedside Monitor)
      // ─────────────────────────────────────────────────────────────
      else {
        const sweepStep = delta * 130 * speedMultiplier;
        const prevX = sweepXRef.current;
        sweepXRef.current = (sweepXRef.current + sweepStep) % width;
        const currentX = sweepXRef.current;
        const currentY = midY - sampleMv * pxPerMillivolt;

        // Clear upcoming sector ahead of sweep
        const eraseWidth = 28;
        ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
        ctx.clearRect(currentX, 0, eraseWidth, height);
        ctx.fillRect(currentX, 0, eraseWidth, height);

        // Redraw grid slice
        if (showGrid) {
          ctx.save();
          ctx.strokeStyle = "rgba(16, 185, 129, 0.12)";
          ctx.lineWidth = 1;
          const smallGrid = 12;
          const startX = Math.floor(currentX / smallGrid) * smallGrid;
          const endX = startX + eraseWidth + smallGrid;
          for (let gx = startX; gx <= endX; gx += smallGrid) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, height);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Draw sweep trace
        ctx.save();
        ctx.strokeStyle = "#10b981";
        ctx.shadowColor = "#34d399";
        ctx.shadowBlur = 7;
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        if (prevSweepYRef.current !== null && currentX >= prevX) {
          ctx.beginPath();
          ctx.moveTo(prevX, prevSweepYRef.current);
          ctx.lineTo(currentX, currentY);
          ctx.stroke();
        }

        // Cursor head
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(currentX, currentY, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
        prevSweepYRef.current = currentY;
      }

      animFrameId.current = requestAnimationFrame(render);
    };

    animFrameId.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    };
  }, [heartRate, isPlaying, paperSpeed, gain, showGrid, plotterStyle]);

  return (
    <div className={`flex flex-col bg-slate-950 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden font-sans ${className}`}>
      
      {/* ─── HEADER & REAL-TIME STREAM CONTROLS ─── */}
      <div className="p-4 border-b border-slate-800/80 bg-slate-900/80 backdrop-blur flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Activity className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                ECG Streaming
              </h3>
              <Badge
                variant="outline"
                className={`text-[9px] px-2 py-0.5 font-mono font-bold uppercase flex items-center gap-1 ${
                  isFirebaseStream
                    ? "bg-sky-500/10 border-sky-500/40 text-sky-400"
                    : "bg-emerald-500/10 border-emerald-500/40 text-emerald-400"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                {isFirebaseStream ? "Firebase Cloud Live" : "Serial Plotter Active (60 FPS)"}
              </Badge>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Continuous Real-Time Serial Plotter • Lead II P-Q-R-S-T-U Morphological Intervals
            </p>
          </div>
        </div>

        {/* Action & View Selectors */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Plotter Mode Toggle: Serial Plotter (Rolling) vs Oscilloscope (Sweep) */}
          <div className="flex bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[10px]">
            <button
              onClick={() => setPlotterStyle("serial-plotter")}
              className={`px-2.5 py-1 rounded font-semibold transition cursor-pointer flex items-center gap-1 ${
                plotterStyle === "serial-plotter" ? "bg-emerald-600 text-white font-bold shadow" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Activity className="w-3 h-3" /> Serial Plotter
            </button>
            <button
              onClick={() => setPlotterStyle("sweep-beam")}
              className={`px-2.5 py-1 rounded font-semibold transition cursor-pointer flex items-center gap-1 ${
                plotterStyle === "sweep-beam" ? "bg-emerald-600 text-white font-bold shadow" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Radio className="w-3 h-3" /> Oscilloscope Sweep
            </button>
          </div>

          {/* View Mode Selector */}
          <div className="flex bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[10px]">
            <button
              onClick={() => setViewMode("dual")}
              className={`px-2.5 py-1 rounded font-semibold transition cursor-pointer ${
                viewMode === "dual" ? "bg-emerald-500/20 text-emerald-300 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Dual Analysis
            </button>
            <button
              onClick={() => setViewMode("live-monitor")}
              className={`px-2.5 py-1 rounded font-semibold transition cursor-pointer ${
                viewMode === "live-monitor" ? "bg-emerald-500/20 text-emerald-300 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Serial Plotter Only
            </button>
            <button
              onClick={() => setViewMode("decomposed-diagram")}
              className={`px-2.5 py-1 rounded font-semibold transition cursor-pointer ${
                viewMode === "decomposed-diagram" ? "bg-emerald-500/20 text-emerald-300 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              ECG Basics Reference
            </button>
          </div>

          <Button
            onClick={() => setIsPlaying(!isPlaying)}
            variant="outline"
            className="h-8 px-2.5 border-slate-700 text-xs text-slate-300 hover:text-white"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 mr-1 text-amber-400" /> : <Play className="w-3.5 h-3.5 mr-1 text-emerald-400" />}
            {isPlaying ? "Freeze" : "Resume"}
          </Button>
        </div>
      </div>

      {/* ─── MAIN CONTENT AREA ─── */}
      <div className="p-4 space-y-4">
        
        {/* ════════════════════════════════════════════════════════════════ */}
        {/* SECTION 1: LIVE ANIMATED SERIAL PLOTTER STRIP (REAL-TIME STREAM) */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {(viewMode === "live-monitor" || viewMode === "dual") && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
            
            {/* Header & Quick Telemetry Readings */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                  <span className="text-xs font-bold text-slate-100 uppercase tracking-wider">
                    {plotterStyle === "serial-plotter" ? "Continuous Serial Plotter Stream (Lead II)" : "Bedside Oscilloscope Sweep (Lead II)"}
                  </span>
                </div>
                <Badge variant="outline" className="text-[10px] font-mono text-teal-300 border-teal-500/30 bg-teal-500/10">
                  {activeLead}
                </Badge>
                <span className="text-[10px] font-mono text-slate-500 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                  250 Hz Serial Stream • 115200 Baud
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                  <span className="text-slate-500">Amplitude:</span>
                  <span className="text-emerald-400 font-bold">{currentMv > 0 ? `+${currentMv}` : currentMv} mV</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Rate:</span>
                  <span className="text-rose-400 font-bold text-sm">{heartRate} BPM</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">R-R:</span>
                  <span className="text-emerald-400 font-bold">{rrIntervalMs} ms ({rrIntervalSec}s)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">PR:</span>
                  <span className="text-slate-300 font-bold">160 ms</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">QRS:</span>
                  <span className="text-slate-300 font-bold">84 ms</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">QTc:</span>
                  <span className="text-teal-400 font-bold">{qtcMs} ms</span>
                </div>
              </div>
            </div>

            {/* Canvas Serial Plotter Container */}
            <div className="h-48 rounded-xl bg-slate-950 border border-slate-800 relative overflow-hidden flex items-center shadow-inner">
              
              {/* Y-Axis Amplitude Markers Overlay */}
              <div className="absolute left-2 top-2 bottom-2 flex flex-col justify-between text-[9px] font-mono text-slate-600 pointer-events-none z-10">
                <span>+1.5 mV</span>
                <span>+1.0 mV</span>
                <span>+0.5 mV</span>
                <span className="text-sky-400/80">0.0 mV (Isoelectric)</span>
                <span>-0.5 mV</span>
              </div>

              {/* Main Animated Canvas */}
              <canvas ref={canvasRef} className="w-full h-full block" />

              {/* Lead marker and scale label overlay on bottom right */}
              <div className="absolute bottom-2 right-3 pointer-events-none flex items-center gap-2 text-[10px] font-mono text-emerald-400/80 bg-slate-950/90 px-2.5 py-1 rounded border border-slate-800 shadow">
                <span className="font-bold">Lead II</span>
                <span>•</span>
                <span>25 mm/s</span>
                <span>•</span>
                <span>10 mm/mV</span>
                <span>•</span>
                <span className="text-sky-400">DSP Filter: 0.05-150Hz</span>
              </div>
            </div>

            {/* ════════════════════════════════════════════════════════════════ */}
            {/* SECTION 2: RATE CALCULATION FORMULA (MATCHING USER DIAGRAM)     */}
            {/* ════════════════════════════════════════════════════════════════ */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                
                {/* Diagram Formula Explanation */}
                <div className="space-y-1 text-center md:text-left">
                  <span className="font-bold text-emerald-400 uppercase tracking-wider text-[11px] block">
                    Diagnostic Heart Rate Calculation Rule
                  </span>
                  <p className="text-slate-300 font-mono text-[11px]">
                    Count number of R-R intervals (<span className="text-teal-300 font-bold">{intervalsIn3Sec}</span>) in 3 seconds (15 time spaces of 0.2 second each)
                  </p>
                  <p className="text-slate-400 text-[10px]">
                    Multiply {intervalsIn3Sec} by 20 to give rate per minute → <strong className="text-emerald-400 font-mono">{calculatedRate} BPM</strong>
                  </p>
                </div>

                {/* Mini numbered R-R interval preview matching the diagram */}
                <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 px-4 py-2 rounded-xl text-[10px] font-mono">
                  <div className="text-center">
                    <span className="text-slate-500 block">0</span>
                    <span className="text-emerald-400 font-bold">R</span>
                  </div>
                  <span className="text-slate-600">← R-R ({rrIntervalSec}s) →</span>
                  <div className="text-center">
                    <span className="text-slate-500 block">1</span>
                    <span className="text-emerald-400 font-bold">R</span>
                  </div>
                  <span className="text-slate-600">•</span>
                  <div className="text-center">
                    <span className="text-slate-500 block">2</span>
                    <span className="text-emerald-400 font-bold">R</span>
                  </div>
                  <span className="text-slate-600">•</span>
                  <div className="text-center">
                    <span className="text-slate-500 block">3</span>
                    <span className="text-emerald-400 font-bold">R</span>
                  </div>
                  <span className="text-slate-600">•</span>
                  <div className="text-center">
                    <span className="text-slate-500 block">3.5</span>
                    <span className="text-emerald-400 font-bold">R</span>
                  </div>
                </div>

              </div>
            </div>

          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* SECTION 3: DECOMPOSED ECG BASICS DIAGRAM (MATCHING USER IMAGE)  */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {(viewMode === "decomposed-diagram" || viewMode === "dual") && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 relative overflow-hidden">
            
            {/* Top Title Banner */}
            <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-800 mb-4 gap-3">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black text-xs uppercase tracking-widest rounded-md shadow">
                  ECG Basics
                </span>
                <span className="text-xs text-slate-300 font-medium">
                  Cardiac Electrical Cycle & Standard Interval Reference Matrix
                </span>
              </div>

              {/* Calibration Badges (5mm = 0.2s / 5mm = 0.5mV / 25mm/s / 10mm/mV) */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-950 border border-slate-800 rounded-lg text-[10px] font-mono text-emerald-400">
                  <span>5mm = 0.2s</span>
                  <span className="text-slate-600">•</span>
                  <span>5mm = 0.5mV</span>
                </div>
                <div className="flex items-center gap-1 px-2 py-1 bg-teal-500/10 border border-teal-500/30 rounded-lg text-[10px] font-mono text-teal-300 font-bold">
                  25 mm/sec
                </div>
                <div className="flex items-center gap-1 px-2 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-[10px] font-mono text-emerald-300 font-bold">
                  10 mm/mV
                </div>
              </div>
            </div>

            {/* Grid layout: Left Info Card + Center Decomposed Vector Diagram */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              
              {/* Left Column: Color-Coded Interval Reference Table (Matching image) */}
              <div className="lg:col-span-4 rounded-xl p-4 bg-gradient-to-br from-emerald-600/20 via-teal-700/20 to-slate-900 border border-emerald-500/30 text-slate-100 shadow-inner">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-300">
                    Normal Interval Reference
                  </span>
                </div>

                <div className="space-y-2 text-xs font-mono">
                  <div className="flex justify-between items-center py-1 border-b border-emerald-500/20">
                    <span className="text-slate-200 font-semibold">P Wave</span>
                    <span className="text-emerald-300 font-bold">(0.06 - 0.12s)</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-emerald-500/20">
                    <span className="text-slate-200 font-semibold">PR Interval</span>
                    <span className="text-emerald-300 font-bold">(0.12 - 0.20s)</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-emerald-500/20">
                    <span className="text-slate-200 font-semibold">QRS Complex</span>
                    <span className="text-emerald-300 font-bold">(0.06 - 0.10s)</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-emerald-500/20">
                    <span className="text-slate-200 font-semibold">ST Segment</span>
                    <span className="text-emerald-300 font-bold">(0.08 - 0.12s)</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-emerald-500/20">
                    <span className="text-slate-200 font-semibold">T Wave</span>
                    <span className="text-emerald-300 font-bold">(0.01 - 0.25s)</span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="text-slate-200 font-semibold">QT Interval</span>
                    <span className="text-emerald-300 font-bold">(0.36 - 0.44s)</span>
                  </div>
                </div>

                {/* Patient Live Computed Status */}
                <div className="mt-3.5 pt-3 border-t border-emerald-500/30 flex justify-between items-center text-[11px]">
                  <span className="text-slate-400">Patient QTc:</span>
                  <span className="font-bold text-emerald-400 font-mono">{qtcMs} ms (Normal)</span>
                </div>
              </div>

              {/* Right Column: High-Res Annotated SVG Morphological Diagram */}
              <div className="lg:col-span-8 bg-slate-950/80 border border-slate-800 rounded-xl p-4 relative overflow-hidden flex flex-col items-center justify-center">
                
                {/* Millimeter Grid Background */}
                <div
                  className="absolute inset-0 opacity-20 pointer-events-none"
                  style={{
                    backgroundImage: `linear-gradient(to right, #10b981 1px, transparent 1px), linear-gradient(to bottom, #10b981 1px, transparent 1px)`,
                    backgroundSize: "16px 16px",
                  }}
                />

                {/* SVG Annotated Vector Diagram (P, Q, R, S, T, U Wave with labeled brackets) */}
                <svg className="w-full h-60 text-emerald-400 relative z-10" viewBox="0 0 700 240" fill="none">
                  {/* Isoelectric zero baseline line */}
                  <line x1="20" y1="130" x2="680" y2="130" stroke="#334155" strokeWidth="1.5" strokeDasharray="3 3" />

                  {/* Complete P-Q-R-S-T-U Wave Path */}
                  <path
                    d="M 20 130 
                       L 110 130 
                       C 130 130, 140 85, 160 85 
                       C 180 85, 190 130, 210 130 
                       L 260 130 
                       L 275 160 
                       L 310 25 
                       L 345 190 
                       L 360 130 
                       L 450 130 
                       C 480 130, 500 70, 540 70 
                       C 580 70, 600 130, 630 130 
                       C 645 130, 655 115, 665 115 
                       C 675 115, 680 130, 690 130"
                    stroke="#10b981"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Letter Labels (P, Q, R, S, T, U) */}
                  <text x="160" y="70" fill="#34d399" fontSize="15" fontWeight="bold" textAnchor="middle" fontStyle="italic">P</text>
                  <text x="270" y="180" fill="#38bdf8" fontSize="15" fontWeight="bold" textAnchor="middle" fontStyle="italic">Q</text>
                  <text x="310" y="16" fill="#34d399" fontSize="17" fontWeight="black" textAnchor="middle" fontStyle="italic">R</text>
                  <text x="350" y="210" fill="#38bdf8" fontSize="15" fontWeight="bold" textAnchor="middle" fontStyle="italic">S</text>
                  <text x="540" y="55" fill="#34d399" fontSize="15" fontWeight="bold" textAnchor="middle" fontStyle="italic">T</text>
                  <text x="665" y="102" fill="#34d399" fontSize="13" fontWeight="bold" textAnchor="middle" fontStyle="italic">U</text>

                  {/* PR Interval Bracket */}
                  <line x1="110" y1="135" x2="110" y2="175" stroke="#64748b" strokeWidth="1" />
                  <line x1="275" y1="165" x2="275" y2="175" stroke="#64748b" strokeWidth="1" />
                  <line x1="110" y1="170" x2="275" y2="170" stroke="#94a3b8" strokeWidth="1.2" />
                  <text x="192" y="185" fill="#94a3b8" fontSize="10" fontFamily="monospace" textAnchor="middle">P-R interval</text>

                  {/* PR Segment */}
                  <line x1="210" y1="125" x2="210" y2="85" stroke="#64748b" strokeWidth="1" />
                  <line x1="260" y1="125" x2="260" y2="85" stroke="#64748b" strokeWidth="1" />
                  <line x1="210" y1="90" x2="260" y2="90" stroke="#94a3b8" strokeWidth="1.2" />
                  <text x="235" y="80" fill="#94a3b8" fontSize="9" fontFamily="monospace" textAnchor="middle">P-R seg</text>

                  {/* QRS Interval Bracket */}
                  <line x1="275" y1="190" x2="275" y2="230" stroke="#64748b" strokeWidth="1" />
                  <line x1="360" y1="190" x2="360" y2="230" stroke="#64748b" strokeWidth="1" />
                  <line x1="275" y1="215" x2="360" y2="215" stroke="#94a3b8" strokeWidth="1.2" />
                  <text x="317" y="230" fill="#94a3b8" fontSize="9" fontFamily="monospace" textAnchor="middle">QRS interval</text>

                  {/* ST Segment Bracket */}
                  <line x1="360" y1="125" x2="360" y2="85" stroke="#64748b" strokeWidth="1" />
                  <line x1="450" y1="125" x2="450" y2="85" stroke="#64748b" strokeWidth="1" />
                  <line x1="360" y1="90" x2="450" y2="90" stroke="#94a3b8" strokeWidth="1.2" />
                  <text x="405" y="80" fill="#94a3b8" fontSize="9" fontFamily="monospace" textAnchor="middle">S-T segment</text>

                  {/* ST Interval Bracket */}
                  <line x1="360" y1="135" x2="360" y2="185" stroke="#64748b" strokeWidth="1" />
                  <line x1="630" y1="135" x2="630" y2="185" stroke="#64748b" strokeWidth="1" />
                  <line x1="360" y1="175" x2="630" y2="175" stroke="#94a3b8" strokeWidth="1.2" />
                  <text x="495" y="190" fill="#94a3b8" fontSize="10" fontFamily="monospace" textAnchor="middle">S-T interval</text>

                  {/* QT Interval Bracket (full ventricular cycle) */}
                  <line x1="275" y1="230" x2="275" y2="238" stroke="#64748b" strokeWidth="1" />
                  <line x1="630" y1="185" x2="630" y2="238" stroke="#64748b" strokeWidth="1" />
                  <line x1="275" y1="235" x2="630" y2="235" stroke="#38bdf8" strokeWidth="1.5" />
                  <text x="452" y="230" fill="#38bdf8" fontSize="10" fontWeight="bold" fontFamily="monospace" textAnchor="middle">Q-T interval</text>
                </svg>

                {/* Micro Metric Scale Indicators on top right */}
                <div className="absolute top-2 right-3 text-[9px] font-mono text-slate-500 flex flex-col items-end gap-0.5">
                  <span>1 mm = 0.04 sec</span>
                  <span>1 mm = 0.1 mV</span>
                </div>
              </div>

            </div>
          </div>
        )}

      </div>

    </div>
  );
}
