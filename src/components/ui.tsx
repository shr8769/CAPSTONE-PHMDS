import React from 'react';

// BADGE - Strict semantic clinical variants
export function Badge({ children, variant = 'default', className = '' }: {
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'critical' | 'info' | 'outline';
  className?: string;
}) {
  const variants: Record<string, string> = {
    default: 'bg-slate-800 text-slate-300',
    success: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
    warning: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
    critical: 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
    info: 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20',
    outline: 'border border-slate-700 text-slate-300 bg-transparent',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
}

// CARD -> Refactored into Editorial Surface (No rounded bubbles or drop shadows)
export function Card({ children, className = '', onClick }: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`bg-slate-900 border border-slate-700 p-6 ${onClick ? 'cursor-pointer hover:border-indigo-500/50 transition-colors' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

// PROGRESS BAR - Stripped of unnecessary colors, strict
export function ProgressBar({ value, max = 100, color = 'emerald', label, showPercent = true, size = 'md' }: {
  value: number;
  max?: number;
  color?: 'emerald' | 'amber' | 'rose' | 'indigo';
  label?: string;
  showPercent?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const percent = Math.round((value / max) * 100);
  const heights = { sm: 'h-1', md: 'h-2', lg: 'h-3' };
  const colors: Record<string, string> = {
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
    indigo: 'bg-indigo-500',
  };

  return (
    <div className="w-full">
      {(label || showPercent) && (
        <div className="flex justify-between items-end mb-2">
          {label && <span className="label-editorial">{label}</span>}
          {showPercent && <span className="text-xs font-bold text-slate-300 tabular-nums">{percent}%</span>}
        </div>
      )}
      <div className={`w-full ${heights[size]} bg-slate-800 overflow-hidden`}>
        <div
          className={`${heights[size]} ${colors[color] || colors.emerald} transition-all duration-700 ease-out`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

// STS GAUGE - Clinical instrument style
export function STSGauge({ value, label, size = 64 }: { value: number; label: string; size?: number }) {
  const percentage = value * 100;
  const circumference = 2 * Math.PI * 24;
  const offset = circumference - (value * circumference);
  const color = value >= 0.8 ? '#10b981' : value >= 0.5 ? '#f59e0b' : '#f43f5e'; // emerald, amber, rose

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 56 56" className="transform -rotate-90">
        <circle cx="28" cy="28" r="24" fill="none" stroke="#1e293b" strokeWidth="3" />
        <circle
          cx="28" cy="28" r="24" fill="none"
          stroke={color} strokeWidth="3"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-1000"
        />
        <text x="28" y="28" alignmentBaseline="middle" textAnchor="middle" className="text-[10px] font-bold" fill={color} transform="rotate(90 28 28)">
          {percentage.toFixed(0)}
        </text>
      </svg>
      {label && <span className="label-editorial">{label}</span>}
    </div>
  );
}

// STEP INDICATOR - Editorial tension lines instead of bubbles
export function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="flex flex-col gap-4 w-full">
      {steps.map((step, i) => (
        <div key={step} className={`relative pl-4 border-l-2 py-1 ${i <= current ? 'border-emerald-500' : 'border-slate-800'}`}>
          <span className={`label-editorial ${i === current ? 'text-emerald-400' : i < current ? 'text-slate-300' : 'text-slate-500'}`}>
            {i + 1}. {step}
          </span>
        </div>
      ))}
    </div>
  );
}

// VITAL CARD - Asymmetric, tension border, no generic gradient boxes
export function VitalCard({ label, value, unit, sts, icon, color = 'emerald' }: {
  label: string;
  value: number | string;
  unit: string;
  sts: number;
  icon: React.ReactNode;
  color?: 'emerald' | 'rose' | 'amber' | 'indigo';
}) {
  const accentColors: Record<string, string> = {
    emerald: 'border-emerald-500/50 text-emerald-400',
    rose: 'border-rose-500/50 text-rose-400',
    amber: 'border-amber-500/50 text-amber-400',
    indigo: 'border-indigo-500/50 text-indigo-400',
  };

  return (
    <div className={`tension-border ${accentColors[color]} bg-slate-900 p-4 flex flex-col gap-4`}>
      <div className="flex justify-between items-start">
        <span className="label-editorial text-slate-300">{label}</span>
        <div className="opacity-50">{icon}</div>
      </div>
      <div>
        <span className="text-3xl font-black tabular-nums tracking-tight text-white">{value}</span>
        <span className="text-xs font-bold text-slate-400 ml-1">{unit}</span>
      </div>
      <div className="flex items-center gap-2 pt-3 border-t border-slate-700">
        <STSGauge value={sts} label="" size={24} />
        <span className="label-editorial">STS CONFIDENCE</span>
      </div>
    </div>
  );
}

// BUTTON - Strict functionality, no rounding, sharp intent
export function Button({
  children,
  className = "",
  variant = "primary",
  onClick,
  type = "button",
  disabled = false,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: "primary" | "secondary" | "ghost" | "destructive";
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
}) {
  const variants = {
    primary: "bg-emerald-600 text-white hover:bg-emerald-500 active:bg-emerald-700 border border-emerald-500",
    secondary: "bg-indigo-600 text-white hover:bg-indigo-500 active:bg-indigo-700 border border-indigo-500",
    ghost: "bg-transparent text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent",
    destructive: "bg-rose-500 text-white hover:bg-rose-600 border border-rose-500",
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-widest transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

// SKELETON - Sharp functional blocks
export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`animate-pulse bg-slate-800 border border-slate-700/50 ${className}`} />
  );
}

// EMPTY STATE - Opinionated editorial layout. No "No data found".
export function EmptyState({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="tension-border border-slate-700 pl-6 py-4 flex flex-col gap-3">
      <div className="text-slate-400">
        {icon}
      </div>
      <h3 className="text-sm font-bold text-white uppercase tracking-widest">{title}</h3>
      <p className="text-xs text-slate-400 max-w-sm leading-relaxed">{description}</p>
    </div>
  );
}

// SECTION TITLE - Strong typographic hierarchy
export function SectionTitle({
  children,
  subtitle,
}: {
  children: React.ReactNode;
  subtitle?: string;
}) {
  return (
    <div className="mb-8 border-b border-slate-700 pb-4">
      {subtitle && (
        <p className="label-editorial mb-2 text-indigo-400">
          {subtitle}
        </p>
      )}
      <h2 className="text-2xl font-black tracking-tight text-white">
        {children}
      </h2>
    </div>
  );
}