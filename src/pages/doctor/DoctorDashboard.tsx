import { useState } from 'react';
import {
  ArrowLeft, Bell, Clock, Users, Activity, TrendingUp, CheckCircle2,
  AlertTriangle, ChevronRight, Calendar, Stethoscope,
  Video, Eye, FileText, BarChart3
} from 'lucide-react';
import { Badge } from '../../components/ui';
import { mockPatients, mockConsultations, mockDoctors } from '../../data/mockData';
import ConsultationView from './ConsultationView';

interface Props {
  onBack: () => void;
}

type View = 'home' | 'consultation' | 'history';

export default function DoctorDashboard({ onBack }: Props) {
  const [view, setView] = useState<View>('home');
  const [notifications] = useState(3);
  const doctor = mockDoctors[0]; // Current doctor

  const todayStats = {
    total: 8,
    completed: 5,
    pending: 2,
    active: 1,
  };

  const incomingRequests = [
    {
      id: 'REQ-101',
      patient: mockPatients[0],
      urgency: 'medium' as const,
      symptoms: ['Itching', 'Scaling', 'Redness'],
      bodyParts: ['Left Forearm', 'Right Forearm'],
      duration: '3 months',
      language: 'Hindi',
      isFollowUp: true,
      previousDiagnosis: 'Eczema',
      waitTime: '5 min',
    },
    {
      id: 'REQ-102',
      patient: mockPatients[1],
      urgency: 'high' as const,
      symptoms: ['Hair Loss', 'Itching', 'Scaling'],
      bodyParts: ['Scalp'],
      duration: '2 months',
      language: 'Telugu',
      isFollowUp: true,
      previousDiagnosis: 'Tinea Capitis',
      waitTime: '12 min',
    },
    {
      id: 'REQ-103',
      patient: mockPatients[2],
      urgency: 'low' as const,
      symptoms: ['Dry Skin', 'Color Change'],
      bodyParts: ['Back'],
      duration: '1 week',
      language: 'Hindi',
      isFollowUp: false,
      waitTime: '2 min',
    },
  ];

  if (view === 'consultation') {
    return <ConsultationView onBack={() => setView('home')} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900">
      {/* Header */}
      <header className="sticky top-0 z-50 glass-dark border-b border-slate-700/50">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-6 py-3">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="text-slate-400 hover:text-white transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center">
                <Stethoscope className="w-4.5 h-4.5 text-white" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-white">Doctor Dashboard</h1>
                <p className="text-[10px] text-blue-400/80 uppercase tracking-wider">PHMDS Console</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Status */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-medium text-emerald-400">Online</span>
            </div>

            {/* Notifications */}
            <button className="relative p-2 rounded-xl bg-slate-700/50 text-slate-400 hover:text-white transition-colors">
              <Bell className="w-5 h-5" />
              {notifications > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {notifications}
                </span>
              )}
            </button>

            {/* Doctor Profile */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white font-bold text-sm">
                PS
              </div>
              <div className="hidden md:block">
                <p className="text-sm font-semibold text-white">{doctor.name}</p>
                <p className="text-[10px] text-slate-400">{doctor.specialty}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Today\'s Patients', value: todayStats.total, icon: <Users className="w-5 h-5" />, color: 'from-blue-500 to-indigo-600', change: '+3 from yesterday' },
            { label: 'Completed', value: todayStats.completed, icon: <CheckCircle2 className="w-5 h-5" />, color: 'from-emerald-500 to-teal-600', change: '62.5% completion' },
            { label: 'In Queue', value: todayStats.pending, icon: <Clock className="w-5 h-5" />, color: 'from-amber-500 to-orange-600', change: 'Avg wait: 8 min' },
            { label: 'Active Now', value: todayStats.active, icon: <Activity className="w-5 h-5" />, color: 'from-rose-500 to-red-600', change: '1 consultation live' },
          ].map(stat => (
            <div key={stat.label} className="rounded-2xl bg-slate-800/50 border border-slate-700/50 p-5">
              <div className="flex items-start justify-between mb-3">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center text-white`}>
                  {stat.icon}
                </div>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-white">{stat.value}</p>
              <p className="text-xs text-slate-400 mt-0.5">{stat.label}</p>
              <p className="text-[10px] text-slate-500 mt-1">{stat.change}</p>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Incoming Requests */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Bell className="w-5 h-5 text-blue-400" />
                Incoming Consultations
              </h2>
              <Badge variant="info">{incomingRequests.length} waiting</Badge>
            </div>

            <div className="space-y-3">
              {incomingRequests.map((req, i) => (
                <div key={req.id} className="rounded-2xl bg-slate-800/50 border border-slate-700/50 p-5 hover:border-blue-500/30 transition-all group">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white font-bold ${
                        i === 0 ? 'bg-gradient-to-br from-emerald-400 to-teal-500' :
                        i === 1 ? 'bg-gradient-to-br from-purple-400 to-violet-500' :
                        'bg-gradient-to-br from-amber-400 to-orange-500'
                      }`}>
                        {req.patient.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-semibold text-white">{req.patient.name}</p>
                        <p className="text-xs text-slate-400">
                          {req.patient.age} yrs • {req.patient.gender} • {req.language}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={req.urgency === 'high' ? 'danger' : req.urgency === 'medium' ? 'warning' : 'success'}>
                        {req.urgency === 'high' && <AlertTriangle className="w-3 h-3" />}
                        {req.urgency.toUpperCase()}
                      </Badge>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="grid grid-cols-3 gap-3 mb-3">
                    <div className="p-2 rounded-lg bg-slate-700/30">
                      <p className="text-[10px] text-slate-500 uppercase">Body Parts</p>
                      <p className="text-xs text-slate-300 font-medium">{req.bodyParts.join(', ')}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-700/30">
                      <p className="text-[10px] text-slate-500 uppercase">Duration</p>
                      <p className="text-xs text-slate-300 font-medium">{req.duration}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-700/30">
                      <p className="text-[10px] text-slate-500 uppercase">Wait Time</p>
                      <p className="text-xs text-slate-300 font-medium">{req.waitTime}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 mb-3">
                    {req.symptoms.map(s => (
                      <span key={s} className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        {s}
                      </span>
                    ))}
                  </div>

                  {req.isFollowUp && (
                    <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 mb-3">
                      <p className="text-[10px] text-amber-400 font-medium">
                        ↩ Follow-up — Previous: {req.previousDiagnosis}
                      </p>
                    </div>
                  )}

                  <button onClick={() => setView('consultation')}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-500 text-white font-semibold text-sm opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-2">
                    <Video className="w-4 h-4" /> Start Consultation
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            {/* Quick Actions */}
            <div>
              <h3 className="text-sm font-bold text-white mb-3">Quick Actions</h3>
              <div className="space-y-2">
                {[
                  { icon: <Video className="w-4 h-4" />, label: 'Join Active Consultation', color: 'text-blue-400', action: () => setView('consultation') },
                  { icon: <Eye className="w-4 h-4" />, label: 'Review AI Analysis Queue', color: 'text-emerald-400', action: () => {} },
                  { icon: <FileText className="w-4 h-4" />, label: 'Pending Prescriptions', color: 'text-amber-400', action: () => {} },
                  { icon: <BarChart3 className="w-4 h-4" />, label: 'Patient Timeline View', color: 'text-purple-400', action: () => {} },
                ].map(action => (
                  <button key={action.label} onClick={action.action}
                    className="w-full flex items-center gap-3 p-3 rounded-xl bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 transition-all text-left">
                    <div className={action.color}>{action.icon}</div>
                    <span className="text-sm text-slate-300">{action.label}</span>
                    <ChevronRight className="w-4 h-4 text-slate-600 ml-auto" />
                  </button>
                ))}
              </div>
            </div>

            {/* Recent Consultations */}
            <div>
              <h3 className="text-sm font-bold text-white mb-3">Recent Consultations</h3>
              <div className="space-y-2">
                {mockConsultations.slice(0, 3).map(con => {
                  const patient = mockPatients.find(p => p.id === con.patientId);
                  return (
                    <div key={con.id} className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-medium text-white">{patient?.name}</p>
                        <Badge variant={con.outcome === 'better' ? 'success' : con.outcome === 'worse' ? 'critical' : 'warning'}>
                          {con.outcome}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-400">{con.diagnosis}</p>
                      <p className="text-[10px] text-slate-500 mt-1">{con.date}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Today's Schedule */}
            <div>
              <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-400" /> Schedule
              </h3>
              <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/50">
                <div className="space-y-3">
                  {[
                    { time: '10:00 AM', name: 'Ramesh Kumar', status: 'completed' },
                    { time: '10:30 AM', name: 'Lakshmi Devi', status: 'completed' },
                    { time: '11:00 AM', name: 'Suresh Yadav', status: 'active' },
                    { time: '11:30 AM', name: 'New Patient', status: 'pending' },
                    { time: '12:00 PM', name: 'Follow-up', status: 'pending' },
                  ].map(slot => (
                    <div key={slot.time} className="flex items-center gap-3">
                      <span className="text-xs text-slate-500 w-16">{slot.time}</span>
                      <div className={`w-2 h-2 rounded-full ${
                        slot.status === 'completed' ? 'bg-emerald-400' :
                        slot.status === 'active' ? 'bg-blue-400 animate-pulse' :
                        'bg-slate-600'
                      }`} />
                      <span className={`text-xs ${
                        slot.status === 'active' ? 'text-blue-400 font-medium' : 'text-slate-400'
                      }`}>{slot.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
