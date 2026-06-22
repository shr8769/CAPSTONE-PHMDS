import React from 'react';

// Badge component
export function Badge({ children, variant = 'default', className = '' }: {
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline';
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline';
  className?: string;
}) {
  const variants: Record<string, string> = {
    default: 'bg-slate-100 text-slate-700',
    success: 'bg-emerald-100 text-emerald-700',
    warning: 'bg-amber-100 text-amber-700',
    danger: 'bg-red-100 text-red-700',
    info: 'bg-blue-100 text-blue-700',
    outline: 'border border-slate-300 text-slate-600 bg-white',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
}

// Card component
export function Card({ children, className = '', onClick, hover = false }: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  hover?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${hover ? 'cursor-pointer transition-all hover:shadow-md hover:border-slate-300 hover:-translate-y-0.5' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

// Progress bar
export function ProgressBar({ value, max = 100, color = 'emerald', label, showPercent = true, size = 'md' }: {
  value: number;
  max?: number;
  color?: string;
  label?: string;
  showPercent?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const percent = Math.round((value / max) * 100);
  const heights = { sm: 'h-1.5', md: 'h-2.5', lg: 'h-4' };
  const colors: Record<string, string> = {
    emerald: 'bg-emerald-500',
    blue: 'bg-blue-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
    purple: 'bg-purple-500',
    teal: 'bg-teal-500',
  };

  return (
    <div className="w-full">
      {(label || showPercent) && (
        <div className="flex justify-between items-center mb-1">
          {label && <span className="text-xs font-medium text-slate-600">{label}</span>}
          {showPercent && <span className="text-xs font-semibold text-slate-700">{percent}%</span>}
        </div>
      )}
      <div className={`w-full ${heights[size]} bg-slate-100 rounded-full overflow-hidden`}>
        <div
          className={`${heights[size]} ${colors[color] || colors.emerald} rounded-full transition-all duration-700 ease-out`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

// STS Gauge
export function STSGauge({ value, label, size = 64 }: { value: number; label: string; size?: number }) {
  const percentage = value * 100;
  const circumference = 2 * Math.PI * 24;
  const offset = circumference - (value * circumference);
  const color = value >= 0.9 ? '#10b981' : value >= 0.7 ? '#f59e0b' : '#ef4444';

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} viewBox="0 0 56 56">
        <circle cx="28" cy="28" r="24" fill="none" stroke="#e2e8f0" strokeWidth="4" />
        <circle
          cx="28" cy="28" r="24" fill="none"
          stroke={color} strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 28 28)"
          className="transition-all duration-1000"
        />
        <text x="28" y="32" textAnchor="middle" className="text-xs font-bold" fill={color}>
          {percentage.toFixed(0)}
        </text>
      </svg>
      <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">{label}</span>
    </div>
  );
}

// Step indicator
export function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="flex items-center gap-1 w-full px-4">
      {steps.map((step, i) => (
        <React.Fragment key={step}>
          <div className="flex flex-col items-center gap-1 min-w-0">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
              i < current ? 'bg-emerald-500 text-white' :
              i === current ? 'bg-emerald-500 text-white ring-4 ring-emerald-100' :
              'bg-slate-200 text-slate-500'
            }`}>
              {i < current ? '✓' : i + 1}
            </div>
            <span className={`text-[10px] font-medium text-center leading-tight truncate max-w-[60px] ${
              i <= current ? 'text-emerald-700' : 'text-slate-400'
            }`}>{step}</span>
          </div>
          {i < steps.length - 1 && (
            <div className={`flex-1 h-0.5 rounded-full mt-[-16px] min-w-[12px] ${
              i < current ? 'bg-emerald-400' : 'bg-slate-200'
            }`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

// Vital Card
export function VitalCard({ label, value, unit, sts, icon, color = 'emerald' }: {
  label: string;
  value: number | string;
  unit: string;
  sts: number;
  icon: React.ReactNode;
  color?: string;
}) {
  const bgColors: Record<string, string> = {
    emerald: 'from-emerald-500 to-teal-600',
    blue: 'from-blue-500 to-indigo-600',
    red: 'from-rose-500 to-red-600',
    amber: 'from-amber-500 to-orange-600',
  };

  return (
    <div className="relative overflow-hidden rounded-xl bg-white border border-slate-200 p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">
            {value}<span className="text-sm font-normal text-slate-400 ml-1">{unit}</span>
          </p>
        </div>
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${bgColors[color]} flex items-center justify-center text-white`}>
          {icon}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <STSGauge value={sts} label="STS" size={40} />
        <span className="text-[10px] text-slate-500">Sensor Trust Score</span>
      </div>
    </div>
  );
}

export function Button({
  children,
  className = "",
  variant = "default",
  onClick,
  type = "button",
  disabled = false,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "outline";
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
}) {
  const variants = {
    default:
      "bg-indigo-600 text-white hover:bg-indigo-700",
    outline:
      "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

// Skeleton loader
export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`animate-pulse bg-slate-200 rounded ${className}`} />
  );
}

// Empty state
export function EmptyState({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-slate-700 mb-1">{title}</h3>
      <p className="text-sm text-slate-500 text-center max-w-sm">{description}</p>
    </div>
  );
}

// Section Title Component
export function SectionTitle({
  children,
  subtitle,
}: {
  children: React.ReactNode;
  subtitle?: string;
}) {
  return (
    <div className="mb-6">
      <h2 className="text-xl font-bold text-slate-900">
        {children}
      </h2>

      {subtitle && (
        <p className="mt-1 text-sm text-slate-500">
          {subtitle}
        </p>
      )}
    </div>
  );
}