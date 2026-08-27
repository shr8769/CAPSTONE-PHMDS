import React, { useEffect, useRef, useState } from "react";
import { Activity } from "lucide-react";

interface LiveECGChartProps {
  className?: string;
}

export default function LiveECGChart({ className = "" }: LiveECGChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dataBufferRef = useRef<number[]>([]);
  
  // To simulate continuous drawing, we keep a fixed-size window of points
  const MAX_POINTS = 300;
  
  useEffect(() => {
    const handleTelemetry = (e: Event) => {
      const customEvent = e as CustomEvent<number>;
      dataBufferRef.current.push(customEvent.detail);
      if (dataBufferRef.current.length > MAX_POINTS) {
        dataBufferRef.current.shift();
      }
    };
    
    window.addEventListener("telemetry", handleTelemetry);
    return () => window.removeEventListener("telemetry", handleTelemetry);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId: number;

    const draw = () => {
      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Draw grid
      ctx.strokeStyle = "rgba(16, 185, 129, 0.1)"; // faint emerald grid
      ctx.lineWidth = 1;
      
      // Horizontal grid lines
      for (let y = 0; y < canvas.height; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
      
      // Vertical grid lines
      for (let x = 0; x < canvas.width; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }

      const data = dataBufferRef.current;
      if (data.length < 2) {
        animationId = requestAnimationFrame(draw);
        return;
      }

      // Draw the ECG line
      ctx.strokeStyle = "#10b981"; // emerald-500
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      ctx.beginPath();
      
      // Map data to canvas coordinates
      const step = canvas.width / MAX_POINTS;
      
      // Find min and max to auto-scale, or use fixed bounds
      // We'll use fixed bounds roughly -2 to +2 for a typical normalized signal
      // If it's raw 10-bit ADC (0-1023), min/max will adjust dynamically
      let min = Math.min(...data);
      let max = Math.max(...data);
      
      if (max - min < 1) {
          min -= 1;
          max += 1;
      }
      
      const range = max - min;
      
      // Draw from right to left
      for (let i = 0; i < data.length; i++) {
        // x goes from right edge to left
        const x = canvas.width - ((data.length - 1 - i) * step);
        
        // y is scaled to fit canvas height with some padding
        const normalized = (data[i] - min) / range;
        const y = canvas.height - (normalized * (canvas.height * 0.8) + (canvas.height * 0.1));
        
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      
      ctx.stroke();
      
      // Draw a glowing "head" point
      const lastVal = data[data.length - 1];
      const lastX = canvas.width;
      const normalizedLast = (lastVal - min) / range;
      const lastY = canvas.height - (normalizedLast * (canvas.height * 0.8) + (canvas.height * 0.1));
      
      ctx.beginPath();
      ctx.arc(lastX - 2, lastY, 4, 0, 2 * Math.PI);
      ctx.fillStyle = "#34d399"; // emerald-400
      ctx.fill();

      animationId = requestAnimationFrame(draw);
    };

    draw();

    return () => cancelAnimationFrame(animationId);
  }, []);

  return (
    <div className={`relative bg-slate-950 rounded-xl border border-slate-800 overflow-hidden ${className}`}>
      <div className="absolute top-3 left-3 flex items-center gap-2 z-10">
        <Activity className="w-4 h-4 text-emerald-500" />
        <span className="text-xs font-bold text-emerald-500 tracking-wider">LIVE ECG</span>
      </div>
      <canvas
        ref={canvasRef}
        width={800}
        height={200}
        className="w-full h-full object-fill"
      />
    </div>
  );
}
