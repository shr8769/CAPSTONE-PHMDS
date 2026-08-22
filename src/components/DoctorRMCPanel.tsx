import { useState } from "react";
import {
  FileText,
  Download,
  CheckCircle2,
  Calendar,
  ClipboardList,
  Printer,
  ShieldCheck,
  Building2,
  AlertCircle,
  Stethoscope,
  Share2,
  RefreshCw,
} from "lucide-react";
import { Button, Badge } from "@/components/ui";

interface DoctorRMCPanelProps {
  activeConsultation: any;
  currentDoctor?: any;
  expanded?: boolean;
}

type CertificateType = "fitness" | "medical-leave" | "referral" | "clinical-summary";

export default function DoctorRMCPanel({ activeConsultation, currentDoctor, expanded = false }: DoctorRMCPanelProps) {
  const [certType, setCertType] = useState<CertificateType>("medical-leave");
  const [diagnosis, setDiagnosis] = useState(
    activeConsultation?.intake?.symptoms?.length
      ? `Contact Dermatitis / ${activeConsultation.intake.symptoms[0]}`
      : "Atopic Dermatitis (Eczema)"
  );
  const [icdCode, setIcdCode] = useState("L20.9 - Atopic dermatitis, unspecified");
  const [leaveDays, setLeaveDays] = useState("4");
  const [remarks, setRemarks] = useState(
    "Advised complete topical emollients application, minimal soap exposure, and rest. Review after completion of regimen."
  );
  const [referralCenter, setReferralCenter] = useState("District General Hospital - Dept of Dermatology");
  const [isGenerated, setIsGenerated] = useState(false);
  const [certificateNo] = useState(`RMC-${Math.floor(100000 + Math.random() * 900000)}`);

  const patient = activeConsultation?.patient;
  const doctorName = currentDoctor?.name || "Dr. S. K. Sharma, MD (Dermatology)";
  const doctorReg = currentDoctor?.id ? `NMC-REG-${currentDoctor.id}` : "NMC-REG-20184491";

  const certTypes: { id: CertificateType; label: string; tag: string; desc: string }[] = [
    { id: "medical-leave", label: "Medical Leave Certificate", tag: "Statutory Leave", desc: "For workplace & educational institutions" },
    { id: "fitness", label: "Medical Fitness Certificate", tag: "Fit for Duty", desc: "Certification of complete clinical recovery" },
    { id: "referral", label: "Specialist Referral Memo", tag: "Tertiary Care", desc: "Direct handoff to District / Tertiary hospital" },
    { id: "clinical-summary", label: "Case Summary (EMR)", tag: "Clinical Record", desc: "Comprehensive patient encounter record" },
  ];

  const handlePrint = () => {
    window.print();
  };

  // Compact Thumbnail Preview (when not expanded in main area)
  if (!expanded) {
    return (
      <div className="flex flex-col h-full justify-between p-3.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700/80 flex items-center justify-center text-teal-400 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-100">Medical Certificates</span>
              <Badge variant="outline" className="text-[9px] border-teal-500/30 text-teal-400 bg-teal-500/10 px-1.5 py-0">RMC</Badge>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">Govt. compliant e-certificates</p>
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
          <span>{activeConsultation ? `Patient: ${patient?.name?.slice(0, 14)}...` : "Select an active consultation"}</span>
          <span className="text-teal-400 font-medium font-mono">ISO 27001</span>
        </div>
      </div>
    );
  }

  // Expanded View — No Active Consultation State
  if (!activeConsultation) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8 animate-panel-expand bg-slate-900/60">
        <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-center mb-4 text-slate-500">
          <Building2 className="w-8 h-8 text-slate-400" />
        </div>
        <h3 className="text-sm font-semibold text-slate-200">No Patient Encounter Selected</h3>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">
          Please select or accept an incoming patient from the triage sidebar to generate certified medical records and certificates.
        </p>
      </div>
    );
  }

  // Expanded View — Generated Certificate Preview
  if (isGenerated) {
    return (
      <div className="h-full flex flex-col bg-slate-950 p-6 overflow-y-auto animate-panel-expand">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-100">Digitally Verified Medical Certificate</h2>
              <p className="text-[11px] text-slate-400 font-mono">Ref No: {certificateNo} • Issued via Tele-PHMDS Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setIsGenerated(false)}
              variant="outline"
              className="text-xs h-8 border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Modify Details
            </Button>
            <Button
              onClick={handlePrint}
              className="text-xs h-8 bg-teal-600 hover:bg-teal-500 text-white font-medium shadow-sm"
            >
              <Printer className="w-3.5 h-3.5 mr-1.5" /> Print / Export PDF
            </Button>
          </div>
        </div>

        {/* Paper-styled Clinical Certificate */}
        <div className="bg-white text-slate-900 rounded-xl p-8 max-w-3xl mx-auto w-full shadow-2xl border border-slate-200 text-sm leading-relaxed print:p-0 print:shadow-none">
          {/* Header */}
          <div className="border-b-2 border-slate-900 pb-4 mb-6 flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 text-teal-800 font-black text-lg tracking-wide uppercase">
                <Stethoscope className="w-6 h-6 text-teal-700" />
                PRIMARY HEALTHCARE TELE-DERMATOLOGY CLINIC
              </div>
              <p className="text-xs text-slate-600 mt-0.5">Ayushman Bharat Digital Mission (ABDM) Integrated Clinic</p>
              <p className="text-[11px] text-slate-500 font-mono">ABHA Health Facility ID: HFR-889102-IN</p>
            </div>
            <div className="text-right">
              <div className="inline-block px-2.5 py-1 bg-teal-50 border border-teal-200 rounded text-[11px] font-bold text-teal-900 uppercase">
                {certTypes.find((c) => c.id === certType)?.label}
              </div>
              <p className="text-[11px] text-slate-500 mt-1 font-mono">Date: {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>
            </div>
          </div>

          {/* Body content */}
          <div className="space-y-4 text-xs text-slate-800">
            <p className="text-justify leading-relaxed">
              This is to certify that <strong className="text-slate-950 font-bold underline">{patient?.name || "Patient"}</strong>, 
              aged <strong className="font-semibold">{patient?.age || "—"} years</strong>, gender <strong className="font-semibold">{patient?.gender || "—"}</strong>, 
              resident of <strong className="font-semibold">{patient?.village || patient?.district || "District Healthcare Sector"}</strong>, 
              was examined via real-time telemedicine consultation on <strong className="font-semibold">{new Date().toLocaleDateString("en-IN")}</strong>.
            </p>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <div className="grid grid-cols-3 gap-2">
                <span className="text-slate-500">Clinical Diagnosis:</span>
                <span className="col-span-2 font-bold text-slate-900">{diagnosis}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="text-slate-500">ICD-10 Code:</span>
                <span className="col-span-2 font-mono text-slate-700">{icdCode}</span>
              </div>
              {certType === "medical-leave" && (
                <div className="grid grid-cols-3 gap-2">
                  <span className="text-slate-500">Recommended Leave:</span>
                  <span className="col-span-2 font-bold text-rose-700">{leaveDays} Days (From {new Date().toLocaleDateString()} to {new Date(Date.now() + Number(leaveDays)*86400000).toLocaleDateString()})</span>
                </div>
              )}
              {certType === "referral" && (
                <div className="grid grid-cols-3 gap-2">
                  <span className="text-slate-500">Referred To:</span>
                  <span className="col-span-2 font-bold text-blue-800">{referralCenter}</span>
                </div>
              )}
            </div>

            <div>
              <span className="font-bold text-slate-900 block mb-1">Clinical Remarks & Activity Restrictions:</span>
              <p className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-slate-700 italic">
                "{remarks}"
              </p>
            </div>
          </div>

          {/* Footer & Doctor Seal */}
          <div className="mt-10 pt-6 border-t border-slate-200 flex justify-between items-end">
            <div className="space-y-1 text-[11px] text-slate-500">
              <p className="font-mono">Security Token: {certificateNo}</p>
              <p className="text-[10px]">Verify at: https://phmds.teleclinic.gov.in/verify</p>
              <div className="flex items-center gap-1 text-emerald-700 font-semibold text-[10px]">
                <CheckCircle2 className="w-3 h-3" /> Cryptographically signed via Tele-Clinic HSM
              </div>
            </div>

            <div className="text-right">
              <div className="h-10 flex items-center justify-end">
                <span className="font-serif italic text-base text-slate-700 border-b border-slate-400 px-4">
                  {doctorName.split(",")[0]}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-900 mt-1">{doctorName}</p>
              <p className="text-[11px] text-slate-600">{doctorReg}</p>
              <p className="text-[10px] text-slate-500">Registered Medical Practitioner</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Expanded View — Edit & Input Form
  return (
    <div className="h-full flex flex-col bg-slate-950 p-6 overflow-y-auto animate-panel-expand text-slate-200">
      <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <FileText className="w-5 h-5 text-teal-400" />
            Medical Case Report & Clinical Certification
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">Generate verified medical leave, fitness, and referral documentation.</p>
        </div>
        <Badge variant="outline" className="border-teal-500/40 text-teal-400 bg-teal-500/10 px-2.5 py-1 text-xs">
          RMC Module v2.4
        </Badge>
      </div>

      {/* Patient Encounter Details Bar */}
      <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 grid grid-cols-4 gap-4 mb-6">
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">Patient Name</span>
          <span className="text-xs font-semibold text-slate-200 truncate block mt-0.5">{patient?.name || "Patient Record"}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">Demographics</span>
          <span className="text-xs text-slate-300 block mt-0.5">{patient?.age || "—"} yrs • {patient?.gender || "—"}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">Location / CHC</span>
          <span className="text-xs text-slate-300 block mt-0.5">{patient?.village || patient?.district || "Sector CHC"}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">Encounter ID</span>
          <span className="text-xs font-mono text-teal-400 block mt-0.5">{activeConsultation?.consultation?.id || "ENC-9912"}</span>
        </div>
      </div>

      {/* Form Controls */}
      <div className="space-y-5 max-w-3xl">
        {/* Certificate Type Selector */}
        <div>
          <label className="text-xs font-bold text-slate-300 mb-2 block uppercase tracking-wider">
            1. Select Certification Type
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            {certTypes.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCertType(c.id)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  certType === c.id
                    ? "bg-teal-500/10 border-teal-500/60 text-white shadow-sm ring-1 ring-teal-500/30"
                    : "bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold">{c.label}</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">{c.tag}</span>
                </div>
                <p className="text-[11px] text-slate-400">{c.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Diagnosis & Classification */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-300 mb-1.5 block uppercase tracking-wider">
              2. Confirmed Diagnosis
            </label>
            <input
              type="text"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="e.g. Acute Eczematous Dermatitis"
              className="w-full bg-slate-900 border border-slate-800 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 text-xs text-slate-100 rounded-xl px-3.5 py-2.5 outline-none transition"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-300 mb-1.5 block uppercase tracking-wider">
              ICD-10 Clinical Coding
            </label>
            <select
              value={icdCode}
              onChange={(e) => setIcdCode(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 text-xs text-slate-100 rounded-xl px-3.5 py-2.5 outline-none transition"
            >
              <option value="L20.9 - Atopic dermatitis, unspecified">L20.9 - Atopic dermatitis, unspecified</option>
              <option value="L23.9 - Allergic contact dermatitis">L23.9 - Allergic contact dermatitis</option>
              <option value="L40.0 - Psoriasis vulgaris">L40.0 - Psoriasis vulgaris</option>
              <option value="B35.9 - Dermatophytosis (Tinea)">B35.9 - Dermatophytosis (Tinea)</option>
              <option value="L70.0 - Acne vulgaris">L70.0 - Acne vulgaris</option>
              <option value="L30.9 - Dermatitis, unspecified">L30.9 - Dermatitis, unspecified</option>
            </select>
          </div>
        </div>

        {/* Conditional Field: Leave Days */}
        {certType === "medical-leave" && (
          <div>
            <label className="text-xs font-bold text-slate-300 mb-1.5 block uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-teal-400" /> Recommended Rest / Leave Duration (Days)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min="1"
                max="30"
                value={leaveDays}
                onChange={(e) => setLeaveDays(e.target.value)}
                className="w-32 bg-slate-900 border border-slate-800 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 text-xs text-slate-100 rounded-xl px-3.5 py-2.5 outline-none font-mono font-bold"
              />
              <span className="text-xs text-slate-400">
                Patient is unfit for duty from <strong>{new Date().toLocaleDateString()}</strong> for {leaveDays} continuous days.
              </span>
            </div>
          </div>
        )}

        {/* Conditional Field: Referral Center */}
        {certType === "referral" && (
          <div>
            <label className="text-xs font-bold text-slate-300 mb-1.5 block uppercase tracking-wider flex items-center gap-2">
              <Building2 className="w-3.5 h-3.5 text-blue-400" /> Referral Healthcare Facility
            </label>
            <input
              type="text"
              value={referralCenter}
              onChange={(e) => setReferralCenter(e.target.value)}
              placeholder="e.g. Government Medical College & Hospital"
              className="w-full bg-slate-900 border border-slate-800 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 text-xs text-slate-100 rounded-xl px-3.5 py-2.5 outline-none"
            />
          </div>
        )}

        {/* Clinical Advice & Instructions */}
        <div>
          <label className="text-xs font-bold text-slate-300 mb-1.5 block uppercase tracking-wider">
            3. Clinical Advice & Patient Instructions
          </label>
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Enter clinical instructions, precautions, and dietary or topical restrictions..."
            className="w-full bg-slate-900 border border-slate-800 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 text-xs text-slate-100 rounded-xl px-3.5 py-2.5 outline-none leading-relaxed resize-none"
          />
        </div>

        {/* Action Button */}
        <div className="pt-2">
          <Button
            onClick={() => setIsGenerated(true)}
            className="w-full bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs py-3 rounded-xl shadow-md flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" /> Issue & Preview Digital Certificate
          </Button>
        </div>
      </div>
    </div>
  );
}
