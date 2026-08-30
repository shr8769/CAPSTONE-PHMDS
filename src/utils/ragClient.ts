const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const FALLBACK_MODEL = "llama-3.3-70b-versatile";

export type RagWebSource = { title: string; url: string; snippet: string };

export type RagChatResponse = {
  answer: string;
  local_sources: string[];
  web_sources: RagWebSource[];
  mode: "python" | "firebase" | "groq";
};

export type RagPatientContext = {
  name?: string;
  age?: number;
  gender?: string;
  symptoms?: string[];
};

function ragApiBase(): string {
  const env = import.meta.env.VITE_RAG_API_URL?.trim();
  if (import.meta.env.PROD) {
    if (env && !/localhost|127\.0\.0\.1/i.test(env)) {
      return env.replace(/\/$/, "");
    }
    return "";
  }
  return (env || "http://localhost:8000").replace(/\/$/, "");
}

function chatUrl(): string {
  const base = ragApiBase();
  return base ? `${base}/api/chat` : "/api/chat";
}

function healthUrl(): string {
  const base = ragApiBase();
  return base ? `${base}/health` : "/health";
}

async function readJson(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("RAG endpoint did not return JSON (SPA fallback or gateway HTML).");
  }
}

export async function checkRagHealth(): Promise<{ ok: boolean; backend?: string }> {
  try {
    const res = await fetch(healthUrl(), { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return { ok: false };
    const data = await readJson(res);
    if (data?.status === "ok") {
      return { ok: true, backend: data.backend || "python" };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export function canUseGroqFallback(): boolean {
  return Boolean(import.meta.env.VITE_GROQ_API_KEY);
}

const CLINICAL_SYSTEM = `You are a Senior Dermatology Clinical Decision Support Assistant for PHMDS 2.0.
Assist DOCTORS in diagnosing and managing skin-related diseases.

OUTPUT STRUCTURE:
1. Clinical Summary (1-2 sentences)
2. Key Findings (bullets)
3. Differential Diagnosis (2-3 items)
4. Red Flags
5. Recommended Workup

Use cautious clinical language. This hosted path does not have the local FAISS index; rely on established dermatology knowledge and say so briefly if evidence is uncertain.`;

async function groqChat(query: string, modelName: string, patient?: RagPatientContext | null): Promise<RagChatResponse> {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("VITE_GROQ_API_KEY is not set. Add it before building the Firebase hosting app.");
  }

  const patientLine = patient
    ? `Patient context: ${patient.name || "unknown"}, age ${patient.age ?? "n/a"}, ${patient.gender || "n/a"}, symptoms: ${(patient.symptoms || []).join(", ") || "unspecified"}.`
    : "No active patient context.";

  const run = async (model: string) =>
    fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 1200,
        messages: [
          { role: "system", content: CLINICAL_SYSTEM },
          { role: "user", content: `${patientLine}\n\nQuestion: ${query}` },
        ],
      }),
    });

  let res = await run(modelName || FALLBACK_MODEL);
  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 400 || res.status === 404 || /decommissioned|model/i.test(errText)) {
      res = await run(FALLBACK_MODEL);
    }
    if (!res.ok) {
      throw new Error(`Groq error ${res.status}: ${errText.slice(0, 280)}`);
    }
  }
  const data = await res.json();
  const answer = data?.choices?.[0]?.message?.content;
  if (!answer) throw new Error("Groq returned an empty completion.");
  return {
    answer,
    local_sources: ["Hosted Groq clinical model"],
    web_sources: [],
    mode: "groq",
  };
}

export async function sendRagQuery(opts: {
  query: string;
  modelName: string;
  patient?: RagPatientContext | null;
}): Promise<RagChatResponse> {
  try {
    const res = await fetch(chatUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: opts.query,
        model_name: opts.modelName,
        patient_context: opts.patient || undefined,
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Server returned error status ${res.status}`);
    }
    const data = await readJson(res);
    if (!data?.answer) throw new Error("RAG API returned no answer.");
    return {
      answer: data.answer,
      local_sources: data.local_sources || [],
      web_sources: data.web_sources || [],
      mode: data.backend === "firebase-functions" ? "firebase" : "python",
    };
  } catch (primaryErr) {
    if (!canUseGroqFallback()) throw primaryErr;
    return groqChat(opts.query, opts.modelName, opts.patient);
  }
}
