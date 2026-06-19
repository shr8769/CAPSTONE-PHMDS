import { useState } from 'react';
import {
  ArrowLeft, UserPlus, UserCheck, Search, Phone, CreditCard,
  ChevronRight, Check, Clock, AlertCircle, Star,
  Languages, Zap, Activity, Heart, Camera, Send, Home
} from 'lucide-react';
import { Card, Badge, StepIndicator, ProgressBar } from '../../components/ui';
import { mockPatients, mockConsultations, mockDoctors, symptomsList, bodyPartQuestions, languageOptions } from '../../data/mockData';
import type { Patient, Consultation, IntakeData, ClinicStep, Doctor } from '../../types';

interface Props {
  onBack: () => void;
}

const STEPS = ['Patient', 'Intake', 'Summary', 'Match', 'Consult'];

export default function ClinicFlow({ onBack }: Props) {
  const [step, setStep] = useState<ClinicStep>('patient-type');
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [previousConsultations, setPreviousConsultations] = useState<Consultation[]>([]);
  const [followUpOutcome, setFollowUpOutcome] = useState<string>('');

  // New patient form
  const [newPatient, setNewPatient] = useState({
    name: '', age: '', gender: 'Male' as 'Male' | 'Female' | 'Other',
    phone: '', aadhaar: '', language: 'Hindi', village: '', district: '',
  });

  // Lookup
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupId, setLookupId] = useState('');
  const [lookupResult, setLookupResult] = useState<Patient | null>(null);
  const [lookupError, setLookupError] = useState('');

  // Intake
  const [intake, setIntake] = useState<IntakeData>({
    bodyParts: [], duration: '', durationUnit: 'days',
    symptoms: [], additionalSymptoms: [], previousTreatment: '',
    fever: false, allergies: '', familyHistory: '',
  });
  const [intakeStep, setIntakeStep] = useState(0);

  // Matching
  const [matchedDoctors, setMatchedDoctors] = useState<Doctor[]>([]);
  const [isMatching, setIsMatching] = useState(false);
  const [assignedDoctor, setAssignedDoctor] = useState<Doctor | null>(null);

  const goTo = (s: ClinicStep, idx: number) => { setStep(s); setStepIndex(idx); };

  // Patient lookup handler
  const handleLookup = () => {
    setLookupError('');
    const found = mockPatients.find(p => p.phone === lookupPhone || p.id === lookupId);
    if (found) {
      setLookupResult(found);
      const prevCons = mockConsultations.filter(c => c.patientId === found.id);
      setPreviousConsultations(prevCons);
    } else {
      setLookupError('No patient found. Please check the details or register as new patient.');
    }
  };

  const selectExistingPatient = () => {
    if (lookupResult) {
      setSelectedPatient(lookupResult);
      if (previousConsultations.length > 0) {
        goTo('follow-up-check', 0);
      } else {
        goTo('intake', 1);
      }
    }
  };

  const registerNewPatient = () => {
    const p: Patient = {
      id: `PAT-${Date.now().toString().slice(-3)}`,
      name: newPatient.name, age: parseInt(newPatient.age), gender: newPatient.gender,
      phone: newPatient.phone, aadhaar: newPatient.aadhaar || undefined,
      language: newPatient.language, village: newPatient.village, district: newPatient.district,
      registeredDate: new Date().toISOString().split('T')[0],
    };
    setSelectedPatient(p);
    goTo('intake', 1);
  };

  const handleFollowUp = (outcome: string) => {
    setFollowUpOutcome(outcome);
    if (outcome === 'worse') {
      setIntake(prev => ({
        ...prev,
        additionalSymptoms: ['Symptoms worsened since last visit'],
        previousTreatment: previousConsultations[0]?.prescription?.medicines.map(m => m.name).join(', ') || '',
      }));
    }
    goTo('intake', 1);
  };

  // Doctor matching
  const startMatching = () => {
    setIsMatching(true);
    goTo('matching', 3);

    setTimeout(() => {
      const patientLang = selectedPatient?.language || 'Hindi';
      const scored = mockDoctors
        .filter(d => d.available)
        .map(d => {
          const specMatch = d.specialty === 'Dermatology' ? 40 : 10;
          const langMatch = d.languages.includes(patientLang) ? 30 : 0;
          const availScore = ((d.maxLoad - d.currentLoad) / d.maxLoad) * 20;
          const ratingScore = (d.rating / 5) * 10;
          return { ...d, matchScore: Math.round(specMatch + langMatch + availScore + ratingScore) };
        })
        .sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));

      setMatchedDoctors(scored);
      setIsMatching(false);

      setTimeout(() => {
        setAssignedDoctor(scored[0] || null);
      }, 1500);
    }, 2500);
  };

  const bodyParts = ['Face', 'Scalp', 'Neck', 'Arms', 'Hands', 'Chest', 'Back', 'Legs', 'Feet', 'Groin'];
  const durations = ['Days', 'Weeks', 'Months', 'Years'];

  const dynamicQuestions = intake.bodyParts.flatMap(bp => bodyPartQuestions[bp] || []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50/30">
      {/* Header */}
      <header className="sticky top-0 z-50 glass border-b border-slate-200/60">
        <div className="max-w-4xl mx-auto flex items-center justify-between px-4 py-3">
          <button onClick={step === 'patient-type' ? onBack : () => {
            if (step === 'lookup' || step === 'new-patient') goTo('patient-type', 0);
            else if (step === 'follow-up-check') goTo('lookup', 0);
            else if (step === 'intake') goTo(previousConsultations.length > 0 ? 'follow-up-check' : 'patient-type', 0);
            else if (step === 'summary') goTo('intake', 1);
            else if (step === 'matching') goTo('summary', 2);
          }} className="flex items-center gap-2 text-slate-600 hover:text-slate-800 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Back</span>
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
              <Heart className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-sm font-bold text-slate-800">PHMDS Clinic</span>
          </div>
          <button onClick={onBack} className="text-slate-400 hover:text-slate-600">
            <Home className="w-4 h-4" />
          </button>
        </div>
        {step !== 'patient-type' && (
          <div className="max-w-4xl mx-auto pb-3 px-2">
            <StepIndicator steps={STEPS} current={stepIndex} />
          </div>
        )}
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {/* Patient Type Selection */}
        {step === 'patient-type' && (
          <div className="animate-fade-in">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold text-slate-800 mb-2">Patient Registration</h1>
              <p className="text-slate-500">Is this a new or returning patient?</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4 max-w-lg mx-auto">
              <Card hover onClick={() => goTo('new-patient', 0)} className="p-6 text-center">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 flex items-center justify-center mb-4">
                  <UserPlus className="w-8 h-8 text-emerald-600" />
                </div>
                <h3 className="font-bold text-slate-800 text-lg mb-1">New Patient</h3>
                <p className="text-sm text-slate-500">First time visit registration</p>
              </Card>
              <Card hover onClick={() => goTo('lookup', 0)} className="p-6 text-center">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-50 flex items-center justify-center mb-4">
                  <UserCheck className="w-8 h-8 text-blue-600" />
                </div>
                <h3 className="font-bold text-slate-800 text-lg mb-1">Existing Patient</h3>
                <p className="text-sm text-slate-500">Returning visit with history</p>
              </Card>
            </div>
          </div>
        )}

        {/* Patient Lookup */}
        {step === 'lookup' && (
          <div className="animate-fade-in max-w-lg mx-auto">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold text-slate-800 mb-2">Find Patient</h1>
              <p className="text-slate-500">Search by phone number or patient ID</p>
            </div>
            <Card className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1 block">Phone Number</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="tel" value={lookupPhone} onChange={e => setLookupPhone(e.target.value)}
                      placeholder="Enter 10-digit phone number"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-slate-200" />
                  <span className="text-xs text-slate-400">OR</span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1 block">Patient ID</label>
                  <div className="relative">
                    <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text" value={lookupId} onChange={e => setLookupId(e.target.value)}
                      placeholder="PAT-001"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm"
                    />
                  </div>
                </div>
                <button onClick={handleLookup}
                  className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold text-sm hover:from-emerald-600 hover:to-teal-600 transition-all flex items-center justify-center gap-2">
                  <Search className="w-4 h-4" /> Search Patient
                </button>
              </div>

              {lookupError && (
                <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-sm text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {lookupError}
                </div>
              )}

              {lookupResult && (
                <div className="mt-6 animate-slide-up">
                  <div className="border-t border-slate-100 pt-4 mb-4">
                    <h3 className="font-semibold text-slate-800 text-sm mb-3">Patient Found</h3>
                  </div>
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-lg">
                        {lookupResult.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold text-slate-800">{lookupResult.name}</p>
                        <p className="text-xs text-slate-500">{lookupResult.id} • {lookupResult.age} yrs • {lookupResult.gender}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs mb-4">
                      <div className="bg-white rounded-lg p-2">
                        <span className="text-slate-400">Language</span>
                        <p className="font-medium text-slate-700">{lookupResult.language}</p>
                      </div>
                      <div className="bg-white rounded-lg p-2">
                        <span className="text-slate-400">Location</span>
                        <p className="font-medium text-slate-700">{lookupResult.village}</p>
                      </div>
                    </div>

                    {previousConsultations.length > 0 && (
                      <div className="space-y-2 mb-4">
                        <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Previous Consultations</h4>
                        {previousConsultations.map(c => (
                          <div key={c.id} className="bg-white rounded-lg p-3 border border-emerald-100">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-medium text-sm text-slate-800">{c.diagnosis}</span>
                              <Badge variant={c.outcome === 'better' ? 'success' : c.outcome === 'worse' ? 'danger' : 'warning'}>
                                {c.outcome || 'N/A'}
                              </Badge>
                            </div>
                            <p className="text-xs text-slate-500">{c.date} • {c.prescription?.medicines.map(m => m.name).join(', ')}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <button onClick={selectExistingPatient}
                      className="w-full py-2.5 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2">
                      Continue with this patient <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Demo hint */}
              <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-xs text-amber-700">
                  <strong>Demo:</strong> Try phone <code className="bg-amber-100 px-1 rounded">9876543210</code> or ID <code className="bg-amber-100 px-1 rounded">PAT-001</code>
                </p>
              </div>
            </Card>
          </div>
        )}

        {/* New Patient Registration */}
        {step === 'new-patient' && (
          <div className="animate-fade-in max-w-lg mx-auto">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold text-slate-800 mb-2">Register New Patient</h1>
              <p className="text-slate-500">Fill in the patient's details</p>
            </div>
            <Card className="p-6">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Full Name *</label>
                    <input type="text" value={newPatient.name} onChange={e => setNewPatient(p => ({ ...p, name: e.target.value }))}
                      placeholder="Patient's full name" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Age *</label>
                    <input type="number" value={newPatient.age} onChange={e => setNewPatient(p => ({ ...p, age: e.target.value }))}
                      placeholder="Age" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Gender *</label>
                    <select value={newPatient.gender} onChange={e => setNewPatient(p => ({ ...p, gender: e.target.value as any }))}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm bg-white">
                      <option>Male</option><option>Female</option><option>Other</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Phone Number *</label>
                    <input type="tel" value={newPatient.phone} onChange={e => setNewPatient(p => ({ ...p, phone: e.target.value }))}
                      placeholder="10-digit phone" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm" />
                  </div>
                  <div className="col-span-2">
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Aadhaar Number (Optional)</label>
                    <input type="text" value={newPatient.aadhaar} onChange={e => setNewPatient(p => ({ ...p, aadhaar: e.target.value }))}
                      placeholder="XXXX-XXXX-XXXX" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Language *</label>
                    <select value={newPatient.language} onChange={e => setNewPatient(p => ({ ...p, language: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm bg-white">
                      {languageOptions.map(l => <option key={l}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Village *</label>
                    <input type="text" value={newPatient.village} onChange={e => setNewPatient(p => ({ ...p, village: e.target.value }))}
                      placeholder="Village name" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm" />
                  </div>
                  <div className="col-span-2">
                    <label className="text-sm font-medium text-slate-700 mb-1 block">District *</label>
                    <input type="text" value={newPatient.district} onChange={e => setNewPatient(p => ({ ...p, district: e.target.value }))}
                      placeholder="District name" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm" />
                  </div>
                </div>
                <button onClick={registerNewPatient}
                  disabled={!newPatient.name || !newPatient.age || !newPatient.phone}
                  className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold text-sm hover:from-emerald-600 hover:to-teal-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  Register & Continue <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </Card>
          </div>
        )}

        {/* Follow-up Check (Existing Patient) */}
        {step === 'follow-up-check' && previousConsultations.length > 0 && (
          <div className="animate-fade-in max-w-lg mx-auto">
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-slate-800 mb-2">Follow-Up Assessment</h1>
              <p className="text-slate-500">How has {selectedPatient?.name} been since last visit?</p>
            </div>

            <Card className="p-6 mb-4">
              <div className="mb-4 p-4 rounded-xl bg-slate-50">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Previous Consultation</h3>
                <p className="font-semibold text-slate-800">{previousConsultations[0].diagnosis}</p>
                <p className="text-sm text-slate-500 mt-1">
                  Rx: {previousConsultations[0].prescription?.medicines.map(m => m.name).join(', ')}
                </p>
                <p className="text-xs text-slate-400 mt-1">{previousConsultations[0].date}</p>
              </div>

              <h3 className="font-semibold text-slate-700 mb-3">Did symptoms improve?</h3>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Better', emoji: '😊', color: 'emerald' },
                  { label: 'Same', emoji: '😐', color: 'amber' },
                  { label: 'Worse', emoji: '😟', color: 'red' },
                ].map(opt => (
                  <button key={opt.label} onClick={() => handleFollowUp(opt.label.toLowerCase())}
                    className={`p-4 rounded-xl border-2 transition-all text-center hover:shadow-md ${
                      followUpOutcome === opt.label.toLowerCase()
                        ? `border-${opt.color}-500 bg-${opt.color}-50`
                        : 'border-slate-200 hover:border-slate-300'
                    }`}>
                    <span className="text-2xl block mb-1">{opt.emoji}</span>
                    <span className="text-sm font-semibold text-slate-700">{opt.label}</span>
                  </button>
                ))}
              </div>
            </Card>

            {followUpOutcome === 'worse' && (
              <Card className="p-6 animate-slide-up border-red-200 bg-red-50/50">
                <h3 className="font-semibold text-red-800 mb-3 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" /> Additional Questions
                </h3>
                <div className="space-y-3">
                  {['Has the rash spread to new areas?', 'Any new symptoms appeared?', 'Did the medication cause any irritation?'].map((q, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-white rounded-lg border border-red-100">
                      <input type="checkbox" className="mt-0.5 accent-red-500" />
                      <span className="text-sm text-slate-700">{q}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}

        {/* Dynamic Dermatology Intake */}
        {step === 'intake' && (
          <div className="animate-fade-in max-w-lg mx-auto">
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-slate-800 mb-2">Dermatology Intake</h1>
              <p className="text-slate-500">
                {selectedPatient ? `For ${selectedPatient.name}` : 'Tell us about the skin issue'}
              </p>
            </div>

            {/* Intake sub-steps */}
            {intakeStep === 0 && (
              <Card className="p-6 animate-fade-in">
                <h3 className="font-semibold text-slate-800 mb-1">Where is the skin issue?</h3>
                <p className="text-xs text-slate-400 mb-4">Select all affected areas</p>
                <div className="grid grid-cols-2 gap-2">
                  {bodyParts.map(part => (
                    <button key={part} onClick={() => {
                      setIntake(prev => ({
                        ...prev,
                        bodyParts: prev.bodyParts.includes(part)
                          ? prev.bodyParts.filter(p => p !== part)
                          : [...prev.bodyParts, part]
                      }));
                    }}
                      className={`p-3 rounded-xl border-2 text-sm font-medium transition-all ${
                        intake.bodyParts.includes(part)
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}>
                      {intake.bodyParts.includes(part) && <Check className="w-3 h-3 inline mr-1" />}
                      {part}
                    </button>
                  ))}
                </div>
                <button onClick={() => intake.bodyParts.length > 0 && setIntakeStep(1)}
                  disabled={intake.bodyParts.length === 0}
                  className="w-full mt-4 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  Continue
                </button>
              </Card>
            )}

            {intakeStep === 1 && (
              <Card className="p-6 animate-fade-in">
                <h3 className="font-semibold text-slate-800 mb-1">How long have you had this?</h3>
                <p className="text-xs text-slate-400 mb-4">Duration of the skin condition</p>
                <div className="flex gap-3 mb-4">
                  <input type="number" value={intake.duration} onChange={e => setIntake(p => ({ ...p, duration: e.target.value }))}
                    placeholder="Number" className="flex-1 px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none text-sm" />
                  <div className="grid grid-cols-2 gap-2 flex-1">
                    {durations.map(d => (
                      <button key={d} onClick={() => setIntake(p => ({ ...p, durationUnit: d.toLowerCase() }))}
                        className={`py-2 px-3 rounded-xl text-xs font-medium border-2 transition-all ${
                          intake.durationUnit === d.toLowerCase()
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 text-slate-600'
                        }`}>{d}</button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setIntakeStep(0)} className="flex-1 py-3 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50">Back</button>
                  <button onClick={() => intake.duration && setIntakeStep(2)} disabled={!intake.duration}
                    className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold text-sm disabled:opacity-50">Continue</button>
                </div>
              </Card>
            )}

            {intakeStep === 2 && (
              <Card className="p-6 animate-fade-in">
                <h3 className="font-semibold text-slate-800 mb-1">What symptoms do you have?</h3>
                <p className="text-xs text-slate-400 mb-4">Select all that apply</p>
                <div className="grid grid-cols-3 gap-2 mb-4">
                  {symptomsList.map(s => (
                    <button key={s} onClick={() => {
                      setIntake(prev => ({
                        ...prev,
                        symptoms: prev.symptoms.includes(s)
                          ? prev.symptoms.filter(x => x !== s)
                          : [...prev.symptoms, s]
                      }));
                    }}
                      className={`p-2 rounded-xl border-2 text-xs font-medium transition-all ${
                        intake.symptoms.includes(s)
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}>
                      {intake.symptoms.includes(s) && <Check className="w-3 h-3 inline mr-0.5" />}
                      {s}
                    </button>
                  ))}
                </div>

                <div className="mb-4">
                  <label className="text-sm font-medium text-slate-700 mb-1 block">Fever present?</label>
                  <div className="flex gap-3">
                    <button onClick={() => setIntake(p => ({ ...p, fever: true }))}
                      className={`flex-1 py-2 rounded-xl border-2 text-sm font-medium ${intake.fever ? 'border-red-500 bg-red-50 text-red-700' : 'border-slate-200 text-slate-600'}`}>Yes</button>
                    <button onClick={() => setIntake(p => ({ ...p, fever: false }))}
                      className={`flex-1 py-2 rounded-xl border-2 text-sm font-medium ${!intake.fever ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-600'}`}>No</button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button onClick={() => setIntakeStep(1)} className="flex-1 py-3 border border-slate-200 rounded-xl text-sm font-medium text-slate-600">Back</button>
                  <button onClick={() => setIntakeStep(3)}
                    className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold text-sm">Continue</button>
                </div>
              </Card>
            )}

            {intakeStep === 3 && (
              <Card className="p-6 animate-fade-in">
                <h3 className="font-semibold text-slate-800 mb-1">Area-Specific Questions</h3>
                <p className="text-xs text-slate-400 mb-4">Based on affected areas: {intake.bodyParts.join(', ')}</p>

                {dynamicQuestions.length > 0 ? (
                  <div className="space-y-2 mb-4">
                    {dynamicQuestions.map((q, i) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <input type="checkbox" className="accent-emerald-500"
                          onChange={e => {
                            if (e.target.checked) {
                              setIntake(prev => ({ ...prev, additionalSymptoms: [...prev.additionalSymptoms, q.replace('?', '')] }));
                            } else {
                              setIntake(prev => ({ ...prev, additionalSymptoms: prev.additionalSymptoms.filter(x => x !== q.replace('?', '')) }));
                            }
                          }} />
                        <span className="text-sm text-slate-700">{q}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 mb-4 p-3 bg-slate-50 rounded-xl">No additional questions for selected areas.</p>
                )}

                <div className="space-y-3 mb-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Previous Treatment</label>
                    <input type="text" value={intake.previousTreatment} onChange={e => setIntake(p => ({ ...p, previousTreatment: e.target.value }))}
                      placeholder="Any medicines or home remedies tried?" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none text-sm" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Known Allergies</label>
                    <input type="text" value={intake.allergies} onChange={e => setIntake(p => ({ ...p, allergies: e.target.value }))}
                      placeholder="Any known allergies?" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none text-sm" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Family History</label>
                    <input type="text" value={intake.familyHistory} onChange={e => setIntake(p => ({ ...p, familyHistory: e.target.value }))}
                      placeholder="Similar conditions in family?" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none text-sm" />
                  </div>
                </div>

                <div className="flex gap-2">
                  <button onClick={() => setIntakeStep(2)} className="flex-1 py-3 border border-slate-200 rounded-xl text-sm font-medium text-slate-600">Back</button>
                  <button onClick={() => goTo('summary', 2)}
                    className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2">
                    Generate Summary <Zap className="w-4 h-4" />
                  </button>
                </div>
              </Card>
            )}

            {/* Intake progress */}
            <div className="mt-4">
              <ProgressBar value={(intakeStep + 1)} max={4} color="emerald" label="Intake Progress" />
            </div>
          </div>
        )}

        {/* Patient Summary */}
        {step === 'summary' && selectedPatient && (
          <div className="animate-fade-in max-w-lg mx-auto">
            <div className="text-center mb-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-medium mb-3">
                <Zap className="w-3 h-3" /> AI-Generated Summary
              </div>
              <h1 className="text-2xl font-bold text-slate-800">Patient Summary</h1>
            </div>

            <Card className="p-6 mb-4 border-emerald-200">
              {/* Patient Info */}
              <div className="flex items-center gap-3 mb-5 pb-5 border-b border-slate-100">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-xl">
                  {selectedPatient.name.charAt(0)}
                </div>
                <div>
                  <p className="font-bold text-lg text-slate-800">{selectedPatient.name}</p>
                  <p className="text-sm text-slate-500">{selectedPatient.gender} • {selectedPatient.age} years • {selectedPatient.language}</p>
                </div>
              </div>

              {/* Summary Details */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <SummaryItem label="Affected Areas" value={intake.bodyParts.join(', ') || 'Not specified'} />
                  <SummaryItem label="Duration" value={`${intake.duration} ${intake.durationUnit}`} />
                  <SummaryItem label="Fever" value={intake.fever ? 'Present' : 'Absent'} />
                  <SummaryItem label="Location" value={`${selectedPatient.village}, ${selectedPatient.district}`} />
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Symptoms</p>
                  <div className="flex flex-wrap gap-1.5">
                    {intake.symptoms.map(s => (
                      <Badge key={s} variant="info">{s}</Badge>
                    ))}
                    {intake.additionalSymptoms.map(s => (
                      <Badge key={s} variant="warning">{s}</Badge>
                    ))}
                    {intake.symptoms.length === 0 && <span className="text-sm text-slate-400">None reported</span>}
                  </div>
                </div>

                {intake.previousTreatment && (
                  <SummaryItem label="Previous Treatment" value={intake.previousTreatment} />
                )}
                {intake.allergies && (
                  <SummaryItem label="Allergies" value={intake.allergies} />
                )}
                {intake.familyHistory && (
                  <SummaryItem label="Family History" value={intake.familyHistory} />
                )}

                {followUpOutcome && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <p className="text-xs font-semibold text-amber-700 mb-1">Follow-Up Status</p>
                    <p className="text-sm text-amber-800 capitalize">Previous symptoms: {followUpOutcome}</p>
                  </div>
                )}
              </div>
            </Card>

            <div className="flex gap-2">
              <button onClick={() => { setIntakeStep(3); goTo('intake', 1); }}
                className="flex-1 py-3 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 bg-white hover:bg-slate-50">
                Edit Intake
              </button>
              <button onClick={startMatching}
                className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2">
                Find Doctor <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Doctor Matching */}
        {step === 'matching' && (
          <div className="animate-fade-in max-w-lg mx-auto">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold text-slate-800 mb-2">Finding Best Doctor</h1>
              <p className="text-slate-500">Matching based on specialty, language & availability</p>
            </div>

            {isMatching ? (
              <div className="flex flex-col items-center py-12">
                <div className="relative w-24 h-24 mb-6">
                  <div className="absolute inset-0 rounded-full border-4 border-emerald-200" />
                  <div className="absolute inset-0 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin" />
                  <div className="absolute inset-3 rounded-full bg-emerald-50 flex items-center justify-center">
                    <Activity className="w-8 h-8 text-emerald-500" />
                  </div>
                </div>
                <p className="text-sm font-medium text-slate-600 animate-pulse">Analyzing doctor availability...</p>
              </div>
            ) : (
              <div className="space-y-3">
                {matchedDoctors.map((doc, i) => (
                  <Card key={doc.id} className={`p-4 transition-all ${
                    assignedDoctor?.id === doc.id ? 'ring-2 ring-emerald-500 border-emerald-300 bg-emerald-50/50' : ''
                  }`} hover={!assignedDoctor}>
                    <div className="flex items-center gap-4">
                      <div className="relative">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold ${
                          i === 0 ? 'bg-gradient-to-br from-emerald-400 to-teal-500' :
                          i === 1 ? 'bg-gradient-to-br from-blue-400 to-indigo-500' :
                          'bg-gradient-to-br from-slate-400 to-slate-500'
                        }`}>
                          {doc.name.split(' ').pop()?.charAt(0)}
                        </div>
                        {assignedDoctor?.id === doc.id && (
                          <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                            <Check className="w-3 h-3 text-white" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold text-slate-800">{doc.name}</p>
                          <Badge variant={i === 0 ? 'success' : 'outline'}>
                            Score: {doc.matchScore}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500">{doc.specialty} • {doc.experience} yrs exp</p>
                        <div className="flex items-center gap-3 mt-1.5">
                          <div className="flex items-center gap-1">
                            <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                            <span className="text-xs font-medium text-slate-600">{doc.rating}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Languages className="w-3 h-3 text-slate-400" />
                            <span className="text-xs text-slate-500">{doc.languages.join(', ')}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Activity className="w-3 h-3 text-slate-400" />
                            <span className="text-xs text-slate-500">{doc.currentLoad}/{doc.maxLoad} load</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Match score breakdown */}
                    <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-4 gap-2">
                      {[
                        { label: 'Specialty', val: doc.specialty === 'Dermatology' ? 40 : 10 },
                        { label: 'Language', val: doc.languages.includes(selectedPatient?.language || '') ? 30 : 0 },
                        { label: 'Availability', val: Math.round(((doc.maxLoad - doc.currentLoad) / doc.maxLoad) * 20) },
                        { label: 'Rating', val: Math.round((doc.rating / 5) * 10) },
                      ].map(s => (
                        <div key={s.label} className="text-center">
                          <p className="text-[10px] text-slate-400">{s.label}</p>
                          <p className="text-xs font-bold text-slate-700">+{s.val}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                ))}

                {assignedDoctor && (
                  <div className="animate-slide-up mt-4">
                    <Card className="p-4 bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-0">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                          <Check className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-bold">Doctor Assigned!</p>
                          <p className="text-sm text-emerald-100">{assignedDoctor.name} • Consultation session created</p>
                        </div>
                      </div>
                    </Card>
                    <button onClick={() => goTo('waiting', 4)}
                      className="w-full mt-3 py-3 bg-white border-2 border-emerald-500 text-emerald-700 rounded-xl font-semibold text-sm hover:bg-emerald-50">
                      Enter Waiting Room
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Waiting / In Consultation */}
        {step === 'waiting' && assignedDoctor && (
          <div className="animate-fade-in max-w-lg mx-auto text-center">
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-slate-800 mb-2">Consultation Room</h1>
              <p className="text-slate-500">Connected with {assignedDoctor.name}</p>
            </div>

            <Card className="p-8">
              {/* Video placeholder */}
              <div className="relative rounded-2xl bg-slate-900 aspect-video mb-6 overflow-hidden">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <div className="w-20 h-20 mx-auto rounded-full bg-slate-700 flex items-center justify-center mb-3">
                      <Camera className="w-8 h-8 text-slate-400" />
                    </div>
                    <p className="text-slate-400 text-sm">WebRTC Video Stream</p>
                    <p className="text-slate-500 text-xs mt-1">Doctor consultation in progress</p>
                  </div>
                </div>
                {/* Live indicator */}
                <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/90 text-white text-xs font-medium">
                  <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE
                </div>
                {/* AI Camera */}
                <div className="absolute bottom-3 right-3 w-28 aspect-video rounded-lg bg-slate-800 border border-slate-600 flex items-center justify-center">
                  <div className="text-center">
                    <Activity className="w-4 h-4 text-emerald-400 mx-auto" />
                    <span className="text-[10px] text-emerald-400">AI Stream</span>
                  </div>
                </div>
              </div>

              {/* Status */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="p-3 rounded-xl bg-emerald-50 text-center">
                  <p className="text-lg font-bold text-emerald-700">78</p>
                  <p className="text-[10px] text-emerald-600">Heart Rate</p>
                </div>
                <div className="p-3 rounded-xl bg-blue-50 text-center">
                  <p className="text-lg font-bold text-blue-700">97%</p>
                  <p className="text-[10px] text-blue-600">SpO₂</p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 text-center">
                  <p className="text-lg font-bold text-amber-700">98.6°F</p>
                  <p className="text-[10px] text-amber-600">Temperature</p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 text-left">
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span className="text-sm font-medium text-slate-600">Consultation in progress</span>
                </div>
                <p className="text-xs text-slate-500">
                  The doctor is reviewing your images, vitals, and AI analysis. 
                  Please follow the doctor's instructions for image capture.
                </p>
              </div>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{label}</p>
      <p className="text-sm font-medium text-slate-800">{value}</p>
    </div>
  );
}
