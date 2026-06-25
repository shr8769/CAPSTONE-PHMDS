import { useState, useCallback } from "react";
import {
  Lightbulb,
  AlertTriangle,
  ListChecks,
  Zap,
  Key,
} from "lucide-react";

import { Card, Badge } from "@/components/ui";

import type {
  Patient,
  IntakeData,
  Vitals,
} from "@/types";

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent";

interface ClinicalAssistantProps {
  patient: Patient;
  intake: IntakeData;
  vitals?: Vitals | null;
  doctorName?: string;
}

export default function ClinicalAssistant({
  patient,
  intake,
  vitals,
  doctorName,
}: ClinicalAssistantProps) {
  const USER_KEY = "AQ.Ab8RN6LeZ-MAs7GKSo_h4xuZZXi7IZ5B1R94RLXAOagrQIR4yQ";
  const [apiKey, setApiKey] = useState(() => localStorage.getItem("gemini_api_key") || USER_KEY);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildPrompt = useCallback(() => {
    return `You are a clinical dermatology assistant. Analyze this patient data and provide:
1. Top 3 differential diagnoses ranked by likelihood
2. Key clinical features/observations
3. Recommend specific dermatological investigations
4. Suggest treatment approach

Patient: ${patient.name || "N/A"}, Age: ${patient.age || "N/A"}, Gender: ${patient.gender || "N/A"}
Language: ${patient.language || "N/A"}
Village: ${patient.village || "N/A"}, District: ${patient.district || "N/A"}
Symptoms: ${intake.symptoms?.join(", ") || "None"}
Body Parts Affected: ${intake.bodyParts?.join(", ") || "None"}
Duration: ${intake.duration || "N/A"} ${intake.durationUnit || ""}
Fever: ${intake.fever ? "Yes" : "No"}
Previous Treatment: ${intake.previousTreatment || "None"}
Allergies: ${intake.allergies || "None"}
Family History: ${intake.familyHistory || "None"}
${vitals ? `Vitals - HR: ${vitals.heartRate}, SpO2: ${vitals.spo2}, Temp: ${vitals.temperature}` : "No vitals available"}

Format the response as concise clinical notes.`;
  }, [patient, intake, vitals]);

  const runAnalysis = async () => {
    if (!apiKey) {
      setError("Enter your Gemini API key");
      return;
    }
    localStorage.setItem("gemini_api_key", apiKey);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: buildPrompt() }],
            },
          ],
          generationConfig: {
            maxOutputTokens: 1000,
            temperature: 0.3,
          },
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`API error ${res.status}: ${errText}`);
      }
      const data = await res.json();
      setAnalysis(data.candidates?.[0]?.content?.parts?.[0]?.text || "No response");
    } catch (e: any) {
      setError(e.message || "Failed to get analysis");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-4">
      <div className="mb-4 flex items-center gap-2">
        <Lightbulb className="h-5 w-5 text-amber-500" />
        <h3 className="font-semibold text-slate-900">Clinical Assistant</h3>
        {doctorName && (
          <span className="text-[10px] text-slate-400 ml-auto">Dr. {doctorName}</span>
        )}
      </div>

      {showKeyInput && (
        <div className="mb-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
          <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5 mb-1.5">
            <Key className="h-3 w-3" /> Gemini API Key
          </label>
          <div className="flex gap-2">
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIza..."
              className="flex-1 text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
            <button
              onClick={() => { setShowKeyInput(false); runAnalysis(); }}
              className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-700 cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {!showKeyInput && !analysis && !loading && (
        <button
          onClick={runAnalysis}
          className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-bold rounded-xl hover:from-amber-600 hover:to-orange-600 transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Zap className="h-3.5 w-3.5" /> Run AI Clinical Analysis
        </button>
      )}

      {loading && (
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin h-6 w-6 border-2 border-amber-500 border-t-transparent rounded-full" />
          <span className="ml-3 text-xs text-slate-500">Analyzing patient data...</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg mb-3">
          <p className="text-xs text-rose-700 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" /> {error}
          </p>
          <button
            onClick={() => setShowKeyInput(true)}
            className="mt-1.5 text-[10px] text-rose-600 underline cursor-pointer"
          >
            Update API key
          </button>
        </div>
      )}

      {analysis && (
        <>
          <div className="space-y-4">
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                <ListChecks className="h-4 w-4" />
                Patient Context
              </p>
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
                <p>Name: {patient.name || "—"}</p>
                <p>Age: {patient.age || "—"} | Gender: {patient.gender || "—"}</p>
                <p>Language: {patient.language || "—"}</p>
                <p>Location: {[patient.village, patient.district].filter(Boolean).join(", ") || "—"}</p>
              </div>
            </div>

            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
              <p className="text-xs font-bold text-amber-800 mb-2">Gemini Clinical Analysis</p>
              <div className="text-xs text-amber-900 whitespace-pre-wrap leading-relaxed">
                {analysis}
              </div>
            </div>
          </div>

          <p className="mt-4 text-[10px] italic text-slate-400">
            AI suggestions are for clinical assistance only. Final diagnosis is the responsibility of the consulting doctor.
          </p>
        </>
      )}
    </Card>
  );
}
