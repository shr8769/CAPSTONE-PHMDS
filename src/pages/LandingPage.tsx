import { Stethoscope, Building2, Shield, Wifi, Brain, Activity, ArrowRight, Heart } from 'lucide-react';

interface Props {
  onSelectRole: (role: 'clinic' | 'doctor') => void;
}

export default function LandingPage({ onSelectRole }: Props) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-20 left-10 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-teal-500/5 rounded-full blur-3xl" />
        {/* Grid pattern */}
        <div className="absolute inset-0" style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0)',
          backgroundSize: '40px 40px'
        }} />
      </div>

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <header className="flex items-center justify-between px-8 py-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
              <Heart className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white tracking-tight">PHMDS</h1>
              <p className="text-[10px] text-emerald-400/80 uppercase tracking-[0.2em]">Tele-Clinic OS</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-emerald-400">System Online</span>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex flex-col items-center justify-center px-4 pb-12">
          {/* Title Section */}
          <div className="text-center mb-12 animate-slide-up">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 mb-6">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-xs font-medium text-emerald-400">Primary Healthcare Medical Decision Support</span>
            </div>
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-4 leading-tight">
              Rural Dermatology<br />
              <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
                Tele-Clinic
              </span>
            </h2>
            <p className="text-slate-400 max-w-lg mx-auto text-sm md:text-base">
              AI-powered clinical decision support connecting rural patients with specialist dermatologists through intelligent telemedicine.
            </p>
          </div>

          {/* Role Selection Cards */}
          <div className="grid md:grid-cols-2 gap-6 w-full max-w-3xl animate-slide-up" style={{ animationDelay: '0.2s' }}>
            {/* Clinic Helper Card */}
            <button
              onClick={() => onSelectRole('clinic')}
              className="group relative overflow-hidden rounded-2xl border border-slate-700/50 bg-slate-800/50 backdrop-blur-sm p-8 text-left transition-all duration-300 hover:border-emerald-500/50 hover:bg-slate-800/80 hover:shadow-2xl hover:shadow-emerald-500/10 hover:-translate-y-1"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-emerald-500/10 to-transparent rounded-bl-full" />
              <div className="relative">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center mb-5 shadow-lg shadow-emerald-500/20 group-hover:shadow-emerald-500/40 transition-shadow">
                  <Building2 className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Clinic Helper</h3>
                <p className="text-sm text-slate-400 mb-6 leading-relaxed">
                  Patient registration, intake forms, doctor matching, and consultation management for rural clinic operators.
                </p>
                <div className="flex flex-wrap gap-2 mb-6">
                  {['Patient Intake', 'Doctor Matching', 'Image Capture'].map(tag => (
                    <span key={tag} className="text-[10px] font-medium px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-emerald-400 group-hover:gap-3 transition-all">
                  <span className="text-sm font-semibold">Open Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </button>

            {/* Doctor Card */}
            <button
              onClick={() => onSelectRole('doctor')}
              className="group relative overflow-hidden rounded-2xl border border-slate-700/50 bg-slate-800/50 backdrop-blur-sm p-8 text-left transition-all duration-300 hover:border-blue-500/50 hover:bg-slate-800/80 hover:shadow-2xl hover:shadow-blue-500/10 hover:-translate-y-1"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-blue-500/10 to-transparent rounded-bl-full" />
              <div className="relative">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center mb-5 shadow-lg shadow-blue-500/20 group-hover:shadow-blue-500/40 transition-shadow">
                  <Stethoscope className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Doctor Dashboard</h3>
                <p className="text-sm text-slate-400 mb-6 leading-relaxed">
                  Dual-stream consultation, AI-assisted diagnosis, vitals monitoring, and prescription management for physicians.
                </p>
                <div className="flex flex-wrap gap-2 mb-6">
                  {['Dual Stream', 'AI Analysis', 'Prescriptions'].map(tag => (
                    <span key={tag} className="text-[10px] font-medium px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-blue-400 group-hover:gap-3 transition-all">
                  <span className="text-sm font-semibold">Open Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </button>
          </div>

          {/* Feature highlights */}
          <div className="flex flex-wrap justify-center gap-8 mt-12 animate-slide-up" style={{ animationDelay: '0.4s' }}>
            {[
              { icon: <Brain className="w-4 h-4" />, label: 'YOLO AI Analysis' },
              { icon: <Wifi className="w-4 h-4" />, label: 'IoT Vitals' },
              { icon: <Activity className="w-4 h-4" />, label: 'Sensor Trust Score' },
              { icon: <Shield className="w-4 h-4" />, label: 'Edge Computing' },
            ].map(f => (
              <div key={f.label} className="flex items-center gap-2 text-slate-500">
                {f.icon}
                <span className="text-xs font-medium">{f.label}</span>
              </div>
            ))}
          </div>
        </main>

        {/* Footer */}
        <footer className="text-center py-4 text-xs text-slate-600">
          PHMDS v1.0 — Primary Healthcare Medical Decision Support System
        </footer>
      </div>
    </div>
  );
}
