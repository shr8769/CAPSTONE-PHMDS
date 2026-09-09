import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft, Video, VideoOff, Mic, MicOff, Monitor, Camera,
  Brain, Activity, Heart, Thermometer, Wind, AlertCircle,
  FileText, Send, Clock, Eye,
  Plus, Trash2, Download, Printer, CheckCircle2,
  Shield, Zap, MessageSquare, Layers, Sparkles
} from 'lucide-react';
import { Badge, VitalCard, STSGauge, ProgressBar } from '../../components/ui';
import { mockPatients, mockConsultations, mockLiveVitals, mockLiveAI } from '../../data/mockData';
import type { Medicine, Vitals, AIAnalysis } from '../../types';

interface Props {
  onBack: () => void;
}

type Tab = 'ai-stream' | 'vitals' | 'assistant' | 'history' | 'prescription' | 'live-intake';

export default function ConsultationView({ onBack }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>('ai-stream');
  const [videoOn, setVideoOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [vitals, setVitals] = useState<Vitals>(mockLiveVitals);
  const [aiAnalysis] = useState<AIAnalysis>(mockLiveAI);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [chatMessages, setChatMessages] = useState<Array<{ from: string; text: string; time: string }>>([
    { from: 'system', text: 'Consultation session started', time: '11:00' },
    { from: 'doctor', text: 'Namaste, Ramesh ji. Can you show me the affected area?', time: '11:01' },
    { from: 'patient', text: 'Yes doctor, it has spread since last time.', time: '11:02' },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [rightPanelOpen, setRightPanelOpen] = useState(true);

  // Prescription state
  const [prescMedicines, setPrescMedicines] = useState<Medicine[]>([
    { name: '', dose: '', frequency: '', duration: '', instructions: '' }
  ]);
  const [prescInstructions, setPrescInstructions] = useState('');
  const [prescFollowUp, setPrescFollowUp] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');
  const [prescGenerated, setPrescGenerated] = useState(false);

  const patient = mockPatients[0];

  // Live AI Intake State
  const [liveIntakeData, setLiveIntakeData] = useState<{
    conversation: Array<{ role: string; text: string; time: string }>;
    patientName: string;
    previousDiagnosis: string;
    outcome: string;
  } | null>(null);

  // Timer
  useEffect(() => {
    const timer = setInterval(() => setElapsedTime(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Simulate vitals updates
  useEffect(() => {
    const interval = setInterval(() => {
      setVitals(v => ({
        ...v,
        heartRate: (v.heartRate ?? 80) + Math.floor(Math.random() * 5) - 2,
        heartRateSTS: Math.min(1, Math.max(0.8, (v.heartRateSTS ?? 0.95) + (Math.random() - 0.5) * 0.02)),
        spo2: Math.min(100, Math.max(94, (v.spo2 ?? 98) + Math.floor(Math.random() * 3) - 1)),
        spo2STS: Math.min(1, Math.max(0.8, (v.spo2STS ?? 0.95) + (Math.random() - 0.5) * 0.02)),
        temperature: +((v.temperature ?? 98.6) + (Math.random() - 0.5) * 0.2).toFixed(1),
        temperatureSTS: Math.min(1, Math.max(0.8, (v.temperatureSTS ?? 0.95) + (Math.random() - 0.5) * 0.02)),
        timestamp: new Date().toISOString(),
      }));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = useCallback((s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  }, []);

  const addMedicine = () => {
    setPrescMedicines(prev => [...prev, { name: '', dose: '', frequency: '', duration: '', instructions: '' }]);
  };

  const removeMedicine = (index: number) => {
    setPrescMedicines(prev => prev.filter((_, i) => i !== index));
  };

  const updateMedicine = (index: number, field: keyof Medicine, value: string) => {
    setPrescMedicines(prev => prev.map((m, i) => i === index ? { ...m, [field]: value } : m));
  };

  // Listen for patient chat messages via BroadcastChannel
  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("phmds_consultation_chat");
      bc.onmessage = (e) => {
        if (e.data?.type === "patient_message" && e.data?.text) {
          setChatMessages(prev => [...prev, {
            from: 'patient',
            text: e.data.text,
            time: e.data.time || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
          }]);
        }
      };
    } catch (err) {
      console.warn("BroadcastChannel error:", err);
    }
    return () => {
      bc?.close();
    };
  }, []);

  // Listen for Live AI Intake updates from patient portal
  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("phmds_ai_intake");
      bc.onmessage = (e) => {
        if (e.data?.type === "ai_intake_update") {
          setLiveIntakeData({
            conversation: e.data.conversation,
            patientName: e.data.patientName,
            previousDiagnosis: e.data.previousDiagnosis,
            outcome: e.data.outcome,
          });
          // Also automatically switch to the tab if data comes in and we are not on it
          setActiveTab(prev => prev === 'live-intake' ? prev : 'live-intake');
        }
      };
    } catch (err) {
      console.warn("AI intake BroadcastChannel error:", err);
    }
    return () => {
      bc?.close();
    };
  }, []);

  const sendChat = () => {
    if (!chatInput.trim()) return;
    const time = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    const text = chatInput.trim();
    setChatMessages(prev => [...prev, {
      from: 'doctor',
      text: text,
      time: time,
    }]);
    try {
      const bc = new BroadcastChannel("phmds_consultation_chat");
      bc.postMessage({
        type: "doctor_message",
        text: text,
        time: time,
        senderName: "Dr. JJ",
      });
      bc.close();
    } catch (err) {
      console.warn("BroadcastChannel post error:", err);
    }
    setChatInput('');
  };

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'ai-stream', label: 'AI Stream', icon: <Brain className="w-4 h-4" /> },
    { id: 'vitals', label: 'Vitals', icon: <Activity className="w-4 h-4" /> },
    { id: 'live-intake', label: 'Live Intake', icon: <Sparkles className="w-4 h-4 text-violet-400" /> },
    { id: 'assistant', label: 'Clinical AI', icon: <Zap className="w-4 h-4" /> },
    { id: 'history', label: 'History', icon: <Clock className="w-4 h-4" /> },
    { id: 'prescription', label: 'Prescription', icon: <FileText className="w-4 h-4" /> },
  ];

  return (
    <div className="h-screen flex flex-col bg-slate-900 overflow-hidden">
      {/* Top Bar */}
      <header className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700/50 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-sm font-bold">
              {patient.name.charAt(0)}
            </div>
            <div>
              <p className="text-sm font-semibold text-white">{patient.name}</p>
              <p className="text-[10px] text-slate-400">{patient.age}Y • {patient.gender} • {patient.language} • {patient.village}</p>
            </div>
          </div>
          <Badge variant="warning">Follow-up</Badge>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20">
            <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            <span className="text-xs font-mono text-rose-400">{formatTime(elapsedTime)}</span>
          </div>
          <Badge variant="info">CON-{Date.now().toString().slice(-6)}</Badge>
          <button onClick={() => setRightPanelOpen(!rightPanelOpen)}
            className="p-2 rounded-lg bg-slate-700 text-slate-400 hover:text-white transition-colors">
            <Layers className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Video Streams + Chat */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Dual Streams */}
          <div className="flex-1 flex gap-1 p-1 min-h-0">
            {/* Stream 1: WebRTC Human Consultation */}
            <div className="flex-1 relative rounded-xl overflow-hidden bg-slate-950">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <div className="w-24 h-24 mx-auto rounded-full bg-slate-800 flex items-center justify-center mb-3">
                    <Video className="w-10 h-10 text-slate-600" />
                  </div>
                  <p className="text-sm text-slate-500">WebRTC Video Stream</p>
                  <p className="text-xs text-slate-600 mt-1">Patient Consultation Feed</p>
                </div>
              </div>

              {/* Stream label */}
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/80 text-white text-[10px] font-bold uppercase tracking-wider">
                  <Video className="w-3 h-3" /> Stream 1 — Human
                </div>
              </div>

              {/* Live indicator */}
              <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/90 text-white text-xs font-medium">
                <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                LIVE
              </div>

              {/* Controls overlay */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
                <button onClick={() => setVideoOn(!videoOn)}
                  className={`p-2.5 rounded-full ${videoOn ? 'bg-slate-700/80 text-white' : 'bg-rose-500 text-white'}`}>
                  {videoOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                </button>
                <button onClick={() => setMicOn(!micOn)}
                  className={`p-2.5 rounded-full ${micOn ? 'bg-slate-700/80 text-white' : 'bg-rose-500 text-white'}`}>
                  {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>
                <button className="p-2.5 rounded-full bg-slate-700/80 text-white">
                  <Monitor className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Stream 2: AI Clinical Stream */}
            <div className="flex-1 relative rounded-xl overflow-hidden bg-slate-950">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <div className="w-24 h-24 mx-auto rounded-full bg-slate-800 flex items-center justify-center mb-3 relative">
                    <Camera className="w-10 h-10 text-emerald-600" />
                    {/* Scanning animation */}
                    <div className="absolute inset-0 rounded-full border-2 border-emerald-500/30 animate-pulse" />
                  </div>
                  <p className="text-sm text-emerald-400">AI Clinical Camera</p>
                  <p className="text-xs text-slate-600 mt-1">Skin Lesion Analysis Feed</p>
                </div>
              </div>

              {/* Stream label */}
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/80 text-white text-[10px] font-bold uppercase tracking-wider">
                  <Brain className="w-3 h-3" /> Stream 2 — AI Clinical
                </div>
              </div>

              {/* AI overlay */}
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/30">
                <span className="text-[10px] text-emerald-400 font-mono">YOLO v8 Active</span>
              </div>

              {/* Scan line */}
              <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent opacity-50 animate-scan-line" />

              {/* Detection boxes (simulated) */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-24 border-2 border-emerald-400/60 rounded-lg">
                <div className="absolute -top-5 left-0 text-[10px] text-emerald-400 bg-emerald-500/20 px-1.5 py-0.5 rounded">
                  Lesion Detected — 78%
                </div>
              </div>

              {/* Edge device indicator */}
              <div className="absolute bottom-3 left-3 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-800/80">
                <Shield className="w-3 h-3 text-emerald-400" />
                <span className="text-[10px] text-slate-400">Edge Processing</span>
              </div>
            </div>
          </div>

          {/* Chat Bar */}
          <div className="h-48 border-t border-slate-700/50 flex flex-col shrink-0">
            <div className="flex items-center gap-2 px-3 py-1.5 border-b border-slate-700/30">
              <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-xs font-medium text-slate-400">Consultation Chat</span>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
              {chatMessages.map((msg, i) => (
                <div key={i} className={`flex ${msg.from === 'doctor' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[70%] px-3 py-1.5 rounded-xl text-xs ${
                    msg.from === 'doctor' ? 'bg-indigo-500/20 text-indigo-200' :
                    msg.from === 'patient' ? 'bg-slate-700 text-slate-200' :
                    'bg-slate-800 text-slate-500 italic'
                  }`}>
                    <p>{msg.text}</p>
                    <p className="text-[10px] opacity-60 mt-0.5">{msg.time}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 px-3 py-2 border-t border-slate-700/30">
              <input type="text" value={chatInput} onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendChat()}
                placeholder="Type a message..."
                className="flex-1 bg-slate-700/50 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button onClick={sendChat} className="p-2 rounded-lg bg-indigo-500 text-white hover:bg-indigo-600 transition-colors">
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel */}
        {rightPanelOpen && (
          <div className="w-[420px] border-l border-slate-700/50 flex flex-col bg-slate-850 shrink-0 overflow-hidden">
            {/* Tabs */}
            <div className="flex border-b border-slate-700/50 shrink-0 overflow-x-auto">
              {tabs.map(tab => (
                <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? 'text-indigo-400 border-b-2 border-indigo-400 bg-indigo-500/5'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}>
                  {tab.icon}
                  <span className="hidden xl:inline">{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4">
              {/* AI Stream Tab */}
              {activeTab === 'ai-stream' && (
                <div className="space-y-4 animate-fade-in">
                  <div>
                    <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                      <Brain className="w-4 h-4 text-emerald-400" /> YOLO Analysis
                    </h3>

                    {/* Conditions */}
                    <div className="space-y-2">
                      {aiAnalysis.conditions.map((cond, i) => (
                        <div key={cond.name} className={`p-3 rounded-xl border ${
                          i === 0 ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-slate-800/50 border-slate-700/50'
                        }`}>
                          <div className="flex items-center justify-between mb-1">
                            <span className={`text-sm font-semibold ${i === 0 ? 'text-emerald-400' : 'text-slate-300'}`}>
                              {i === 0 && ' '}{cond.name}
                            </span>
                            <span className={`text-sm font-bold ${
                              cond.confidence > 50 ? 'text-emerald-400' :
                              cond.confidence > 20 ? 'text-amber-400' : 'text-slate-500'
                            }`}>{cond.confidence}%</span>
                          </div>
                          <ProgressBar value={cond.confidence} size="sm"
                            color={cond.confidence > 50 ? 'emerald' : cond.confidence > 20 ? 'amber' : 'indigo'}
                            showPercent={false} />
                          <p className="text-[10px] text-slate-500 mt-1">{cond.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Detected Features */}
                  <div>
                    <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Detected Features</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {aiAnalysis.features.map(f => (
                        <span key={f} className="text-[10px] px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Risk Assessment */}
                  <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20">
                    <div className="flex items-center gap-2 mb-1">
                      <AlertCircle className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-semibold text-amber-400">Risk Assessment</span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Risk Level: <span className="text-amber-400 font-semibold uppercase">{aiAnalysis.riskLevel}</span>
                    </p>
                    <p className="text-[10px] text-slate-500 mt-1">
                       AI provides evidence only. Final diagnosis is the doctor's decision.
                    </p>
                  </div>
                </div>
              )}

              {/* Live Intake Tab */}
              {activeTab === 'live-intake' && (
                <div className="space-y-4 animate-fade-in flex flex-col h-full min-h-[300px]">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-violet-400" /> Live AI Intake
                      </h3>
                      <p className="text-[10px] text-slate-400 mt-1">Pre-consultation context gathered by AI</p>
                    </div>
                    {liveIntakeData?.outcome && (
                      <Badge variant="outline" className={`text-[10px] ${
                        liveIntakeData.outcome === 'better' ? 'text-emerald-400 border-emerald-400/30' :
                        liveIntakeData.outcome === 'worse' ? 'text-rose-400 border-rose-400/30' :
                        'text-amber-400 border-amber-400/30'
                      }`}>
                        Condition: {liveIntakeData.outcome.toUpperCase()}
                      </Badge>
                    )}
                  </div>

                  {!liveIntakeData ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center border border-dashed border-slate-700/50 rounded-xl">
                      <Sparkles className="w-8 h-8 text-slate-600 mb-3" />
                      <p className="text-sm font-medium text-slate-400">Waiting for patient...</p>
                      <p className="text-xs text-slate-500 mt-1">AI intake will appear here when the patient starts answering questions.</p>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col">
                      <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl mb-3">
                        <p className="text-xs text-indigo-300 font-medium">Previous Diagnosis: {liveIntakeData.previousDiagnosis}</p>
                      </div>
                      
                      <div className="flex-1 overflow-y-auto pr-2 space-y-3">
                        {liveIntakeData.conversation.map((msg, i) => {
                          const isAI = msg.role === 'ai';
                          return (
                            <div key={i} className={`flex flex-col ${isAI ? 'items-start' : 'items-end'}`}>
                              <div className={`max-w-[85%] px-3 py-2 rounded-xl text-xs ${
                                isAI 
                                  ? 'bg-slate-800 text-slate-300 rounded-tl-sm border border-slate-700' 
                                  : 'bg-violet-600 text-white rounded-br-sm'
                              }`}>
                                <p>{msg.text}</p>
                                <p className={`text-[9px] mt-1 text-right ${isAI ? 'text-slate-500' : 'text-violet-300'}`}>
                                  {msg.time}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Vitals Tab */}
              {activeTab === 'vitals' && (
                <div className="space-y-4 animate-fade-in">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-indigo-400" /> Live Vitals + STS
                  </h3>

                  <VitalCard
                    label="Heart Rate" value={vitals.heartRate ?? '--'} unit="bpm"
                    sts={vitals.heartRateSTS ?? 0}
                    icon={<Heart className="w-5 h-5" />} color="rose"
                  />
                  <VitalCard
                    label="SpO₂" value={vitals.spo2 ?? '--'} unit="%"
                    sts={vitals.spo2STS ?? 0}
                    icon={<Wind className="w-5 h-5" />} color="indigo"
                  />
                  <VitalCard
                    label="Temperature" value={vitals.temperature ?? '--'} unit="°F"
                    sts={vitals.temperatureSTS ?? 0}
                    icon={<Thermometer className="w-5 h-5" />} color="amber"
                  />

                  <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
                    <div className="flex items-center gap-2 mb-2">
                      <Shield className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-semibold text-slate-300">Sensor Trust Score (STS)</span>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-relaxed">
                      STS measures the reliability of each sensor reading. Values above 0.90 indicate highly
                      trustworthy data. Below 0.70 suggests sensor calibration or connectivity issues.
                    </p>
                    <div className="flex items-center gap-4 mt-3">
                      <STSGauge value={vitals.heartRateSTS ?? 0} label="HR" size={48} />
                      <STSGauge value={vitals.spo2STS ?? 0} label="SpO₂" size={48} />
                      <STSGauge value={vitals.temperatureSTS ?? 0} label="Temp" size={48} />
                    </div>
                  </div>
                </div>
              )}

              {/* Clinical Assistant Tab */}
              {activeTab === 'assistant' && (
                <div className="space-y-4 animate-fade-in">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Zap className="w-4 h-4 text-purple-400" /> Clinical Assistant
                  </h3>

                  {/* Evidence Summary */}
                  <div className="p-4 rounded-xl bg-gradient-to-br from-purple-500/5 to-blue-500/5 border border-purple-500/20">
                    <h4 className="text-xs font-bold text-purple-400 uppercase tracking-wider mb-3">Evidence Summary</h4>

                    <div className="space-y-3">
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Observed Features</p>
                        <ul className="text-xs text-slate-300 mt-1 space-y-0.5">
                          <li>• Scaly Plaques on bilateral forearms</li>
                          <li>• Chronic duration (3+ months)</li>
                          <li>• No systemic fever</li>
                          <li>• Previous Rx: Topical steroid (partial response)</li>
                          <li>• Family history: Father — similar condition</li>
                        </ul>
                      </div>

                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Differential Suggestions</p>
                        <div className="mt-1 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold flex items-center justify-center">1</span>
                            <span className="text-xs text-slate-300 font-medium">Eczema (Atopic Dermatitis)</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 text-[10px] font-bold flex items-center justify-center">2</span>
                            <span className="text-xs text-slate-300 font-medium">Psoriasis</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-slate-600/50 text-slate-400 text-[10px] font-bold flex items-center justify-center">3</span>
                            <span className="text-xs text-slate-300 font-medium">Contact Dermatitis</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Risk Factors</p>
                        <ul className="text-xs text-slate-300 mt-1 space-y-0.5">
                          <li>• Positive family history (genetic predisposition)</li>
                          <li>• Chronic course suggests autoimmune component</li>
                          <li>• Partial response to steroids — may need systemic therapy</li>
                        </ul>
                      </div>
                    </div>

                    <div className="mt-3 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                      <p className="text-[10px] text-amber-400 font-medium">
                         Clinical Assistant provides evidence-based suggestions only. Final diagnosis and treatment plan is the doctor's decision.
                      </p>
                    </div>
                  </div>

                  {/* Doctor Notes */}
                  <div>
                    <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Doctor Notes</h4>
                    <textarea
                      value={doctorNotes} onChange={e => setDoctorNotes(e.target.value)}
                      placeholder="Enter your clinical notes..."
                      className="w-full h-28 bg-slate-800/50 border border-slate-700/50 rounded-xl p-3 text-xs text-slate-200 placeholder-slate-600 resize-none outline-none focus:ring-1 focus:ring-purple-500"
                    />
                  </div>
                </div>
              )}

              {/* History Tab */}
              {activeTab === 'history' && (
                <div className="space-y-4 animate-fade-in">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400" /> Patient Timeline
                  </h3>

                  {/* Patient Info */}
                  <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-sm">
                        {patient.name.charAt(0)}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">{patient.name}</p>
                        <p className="text-[10px] text-slate-400">{patient.id} • Reg: {patient.registeredDate}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="text-center p-2 rounded-lg bg-slate-700/30">
                        <p className="text-sm font-bold text-white">{patient.age}</p>
                        <p className="text-[10px] text-slate-500">Age</p>
                      </div>
                      <div className="text-center p-2 rounded-lg bg-slate-700/30">
                        <p className="text-sm font-bold text-white">{mockConsultations.filter(c => c.patientId === patient.id).length}</p>
                        <p className="text-[10px] text-slate-500">Visits</p>
                      </div>
                      <div className="text-center p-2 rounded-lg bg-slate-700/30">
                        <p className="text-sm font-bold text-white">{patient.language}</p>
                        <p className="text-[10px] text-slate-500">Language</p>
                      </div>
                    </div>
                  </div>

                  {/* Timeline */}
                  <div className="relative">
                    <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-slate-700/50" />

                    {mockConsultations
                      .filter(c => c.patientId === patient.id)
                      .map((con) => (
                      <div key={con.id} className="relative pl-10 pb-5">
                        <div className={`absolute left-2.5 w-3 h-3 rounded-full border-2 ${
                          con.outcome === 'better' ? 'bg-emerald-500 border-emerald-400' :
                          con.outcome === 'worse' ? 'bg-red-500 border-red-400' :
                          'bg-amber-500 border-amber-400'
                        }`} />

                        <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold text-white">{con.diagnosis}</span>
                            <Badge variant={con.outcome === 'better' ? 'success' : con.outcome === 'worse' ? 'danger' : 'warning'}>
                              {con.outcome}
                            </Badge>
                          </div>
                          <p className="text-[10px] text-slate-400 mb-2">{con.date} • {con.id}</p>

                          {/* Images */}
                          {con.images.length > 0 && (
                            <div className="flex gap-1.5 mb-2">
                              {con.images.map(img => (
                                <div key={img.id} className="w-12 h-12 rounded-lg bg-slate-700/50 flex items-center justify-center">
                                  <Eye className="w-4 h-4 text-slate-500" />
                                </div>
                              ))}
                              <span className="text-[10px] text-slate-500 self-end">{con.images[0]?.bodyPart}</span>
                            </div>
                          )}

                          {/* Prescription */}
                          {con.prescription && (
                            <div className="p-2 rounded-lg bg-slate-700/30">
                              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Prescription</p>
                              {con.prescription.medicines.map(m => (
                                <p key={m.name} className="text-xs text-slate-300">
                                  <span className="font-medium">{m.name}</span> {m.dose} • {m.frequency} • {m.duration}
                                </p>
                              ))}
                            </div>
                          )}

                          {/* Vitals snapshot */}
                          {con.vitals && (
                            <div className="flex gap-2 mt-2">
                              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-700/50 text-slate-400">
                                HR: {con.vitals.heartRate}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-700/50 text-slate-400">
                                SpO₂: {con.vitals.spo2}%
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-700/50 text-slate-400">
                                Temp: {con.vitals.temperature}°F
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                    {/* Current visit marker */}
                    <div className="relative pl-10">
                      <div className="absolute left-2.5 w-3 h-3 rounded-full bg-blue-500 border-2 border-blue-400 animate-pulse" />
                      <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
                        <span className="text-xs font-semibold text-blue-400">Current Consultation</span>
                        <p className="text-[10px] text-slate-400">In progress...</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Prescription Tab */}
              {activeTab === 'prescription' && (
                <div className="space-y-4 animate-fade-in">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-400" /> Generate Prescription
                  </h3>

                  {!prescGenerated ? (
                    <>
                      {/* Medicines */}
                      <div className="space-y-3">
                        {prescMedicines.map((med, i) => (
                          <div key={i} className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-medium text-slate-400">Medicine {i + 1}</span>
                              {prescMedicines.length > 1 && (
                                <button onClick={() => removeMedicine(i)} className="text-red-400 hover:text-red-300">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <div className="space-y-2">
                              <input type="text" value={med.name} onChange={e => updateMedicine(i, 'name', e.target.value)}
                                placeholder="Medicine name" className="w-full bg-slate-700/50 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 outline-none" />
                              <div className="grid grid-cols-3 gap-2">
                                <input type="text" value={med.dose} onChange={e => updateMedicine(i, 'dose', e.target.value)}
                                  placeholder="Dose" className="bg-slate-700/50 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 outline-none" />
                                <input type="text" value={med.frequency} onChange={e => updateMedicine(i, 'frequency', e.target.value)}
                                  placeholder="Frequency" className="bg-slate-700/50 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 outline-none" />
                                <input type="text" value={med.duration} onChange={e => updateMedicine(i, 'duration', e.target.value)}
                                  placeholder="Duration" className="bg-slate-700/50 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 outline-none" />
                              </div>
                              <input type="text" value={med.instructions || ''} onChange={e => updateMedicine(i, 'instructions', e.target.value)}
                                placeholder="Special instructions" className="w-full bg-slate-700/50 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 outline-none" />
                            </div>
                          </div>
                        ))}
                      </div>

                      <button onClick={addMedicine}
                        className="w-full py-2 border border-dashed border-slate-600 rounded-xl text-xs text-slate-400 hover:text-slate-300 hover:border-slate-500 flex items-center justify-center gap-1.5">
                        <Plus className="w-3.5 h-3.5" /> Add Medicine
                      </button>

                      {/* General Instructions */}
                      <div>
                        <label className="text-xs text-slate-400 mb-1 block">General Instructions</label>
                        <textarea value={prescInstructions} onChange={e => setPrescInstructions(e.target.value)}
                          placeholder="Diet, lifestyle, care instructions..."
                          className="w-full h-20 bg-slate-800/50 border border-slate-700/50 rounded-xl p-3 text-xs text-slate-200 placeholder-slate-600 resize-none outline-none" />
                      </div>

                      {/* Follow-up */}
                      <div>
                        <label className="text-xs text-slate-400 mb-1 block">Follow-up Date</label>
                        <input type="date" value={prescFollowUp} onChange={e => setPrescFollowUp(e.target.value)}
                          className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none" />
                      </div>

                      <button onClick={() => setPrescGenerated(true)}
                        className="w-full py-3 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2">
                        <CheckCircle2 className="w-4 h-4" /> Generate Prescription
                      </button>
                    </>
                  ) : (
                    <div className="animate-slide-up">
                      {/* Generated Prescription Preview */}
                      <div className="p-5 rounded-xl bg-white border border-slate-200">
                        <div className="text-center mb-4 pb-3 border-b border-slate-100">
                          <p className="text-sm font-bold text-slate-800">PHMDS Digital Prescription</p>
                          <p className="text-[10px] text-slate-400">Dr. Priya Sharma • Dermatology</p>
                          <p className="text-[10px] text-slate-400">{new Date().toLocaleDateString()}</p>
                        </div>

                        <div className="mb-3 pb-3 border-b border-slate-100">
                          <p className="text-xs text-slate-600">
                            <strong>Patient:</strong> {patient.name} | {patient.age}Y / {patient.gender}
                          </p>
                          <p className="text-xs text-slate-600"><strong>ID:</strong> {patient.id}</p>
                        </div>

                        <div className="mb-3">
                          <p className="text-xs font-bold text-slate-700 mb-2">℞ Medications:</p>
                          {prescMedicines.filter(m => m.name).map((m, i) => (
                            <div key={i} className="text-xs text-slate-600 mb-1.5 pl-3 border-l-2 border-blue-400">
                              <p className="font-medium">{i + 1}. {m.name} {m.dose}</p>
                              <p className="text-slate-400">{m.frequency} × {m.duration} {m.instructions && `— ${m.instructions}`}</p>
                            </div>
                          ))}
                          {prescMedicines.filter(m => m.name).length === 0 && (
                            <p className="text-xs text-slate-400 italic">No medicines added yet</p>
                          )}
                        </div>

                        {prescInstructions && (
                          <div className="mb-3 p-2 rounded bg-blue-50">
                            <p className="text-[10px] text-blue-600 font-medium">Instructions: {prescInstructions}</p>
                          </div>
                        )}

                        {prescFollowUp && (
                          <p className="text-xs text-slate-500">
                            <strong>Follow-up:</strong> {prescFollowUp}
                          </p>
                        )}
                      </div>

                      <div className="flex gap-2 mt-3">
                        <button onClick={() => setPrescGenerated(false)}
                          className="flex-1 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 text-xs font-medium hover:text-white">
                          Edit
                        </button>
                        <button className="flex-1 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 text-xs font-medium hover:text-white flex items-center justify-center gap-1">
                          <Printer className="w-3 h-3" /> Print
                        </button>
                        <button className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 flex items-center justify-center gap-1">
                          <Download className="w-3 h-3" /> Save
                        </button>
                      </div>

                      <div className="mt-3 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                        <p className="text-[10px] text-emerald-400">
                           OCR will automatically extract and structure this prescription for the patient's longitudinal record.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
