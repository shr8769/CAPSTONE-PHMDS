/**
 * OCR Utility — Uses Groq Vision (qwen/qwen3.6-27b) directly from the browser.
 *
 * Hardening layers (in order):
 * 1. reasoning_effort: "none"        — prevents <think> blocks from being emitted
 * 2. response_format: json_object    — Groq JSON mode, forces valid JSON output
 * 3. safeJsonParse()                 — defensive strip of <think> + code fences (API regression safety net)
 * 4. model_decommissioned fallback   — retries once with FALLBACK_MODEL on deprecation
 * 5. VITE_GROQ_VISION_MODEL env var  — change model without touching code
 */

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

// Primary: env-configurable. Set VITE_GROQ_VISION_MODEL in .env to override without code changes.
const PRIMARY_MODEL: string =
  import.meta.env.VITE_GROQ_VISION_MODEL || "qwen/qwen3.6-27b";

// Fallback: used automatically if PRIMARY_MODEL returns model_decommissioned.
// Update when Groq rotates their supported vision model list.
const FALLBACK_MODEL = "qwen/qwen3.6-27b";

export interface ExtractedMedicine {
  name: string;
  dose: string;
  freq: string;
  duration: string;
}

/** Convert a File to a base64 data URL string (keeps the data: header for Groq). */
function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Defensive JSON parser — handles the three known failure modes from Groq qwen models:
 * 1. <think>...</think> blocks emitted before JSON (reasoning_effort param not honoured)
 * 2. ```json ... ``` code fence wrapping
 * 3. Prose prefix/suffix around the JSON array
 */
function safeJsonParse(raw: string): ExtractedMedicine[] {
  // Layer 1: strip <think> blocks
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  // Layer 2: strip markdown code fences
  if (cleaned.startsWith("```json")) cleaned = cleaned.slice(7);
  else if (cleaned.startsWith("```")) cleaned = cleaned.slice(3);
  if (cleaned.endsWith("```")) cleaned = cleaned.slice(0, -3);
  cleaned = cleaned.trim();

  // Layer 3: find the JSON array even if prose surrounds it
  const arrayStart = cleaned.indexOf("[");
  const arrayEnd = cleaned.lastIndexOf("]");
  if (arrayStart !== -1 && arrayEnd !== -1) {
    cleaned = cleaned.slice(arrayStart, arrayEnd + 1);
  }

  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) throw new Error("Groq returned a non-array JSON response");

  return parsed.map((m: any) => ({
    name: m.name || m.medicine_name || "Unknown",
    dose: m.dose || m.dosage || m.strength || "N/A",
    freq: m.freq || m.frequency || "N/A",
    duration: m.duration || "N/A"
  }));
}

/** Core Groq Vision API call. Returns raw Response so caller can inspect error codes. */
async function callGroqVision(dataUrl: string, model: string): Promise<Response> {
  const prompt = `You are a medical transcription AI. Extract all medicines from this handwritten prescription image.

Output a JSON array of medicines. Each element must have exactly these fields:
{"name":"string","dose":"string","freq":"string","duration":"string"}

Rules:
- Extract every medicine visible in the image
- If a field is not readable, use "N/A"
- If no medicines found, return []
- Do not add any explanation, prose, or code fences — output only the JSON array`;

  return fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${GROQ_API_KEY}`
    },
    body: JSON.stringify({
      model,
      reasoning_effort: "none",          // disables <think> block generation for qwen3 models
      response_format: { type: "json_object" }, // Groq JSON mode — forces valid JSON output
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: dataUrl } }
          ]
        }
      ],
      temperature: 0.1,
      max_tokens: 1024
    })
  });
}

/**
 * Extract medicines from a prescription image using Groq Vision.
 * Results appear in 2-4 seconds.
 *
 * @param file  - The prescription image file
 * @param model - Model override (used internally for fallback retry — do not pass externally)
 */
export async function extractMedicinesFromImage(
  file: File,
  model: string = PRIMARY_MODEL
): Promise<ExtractedMedicine[]> {
  if (!GROQ_API_KEY) {
    throw new Error(
      "VITE_GROQ_API_KEY is not set. Add it to .env and restart the dev server."
    );
  }

  const dataUrl = await fileToDataUrl(file);
  const response = await callGroqVision(dataUrl, model);

  if (!response.ok) {
    let errBody: any = {};
    try {
      errBody = await response.json();
    } catch {
      errBody = { error: { message: "Could not parse error response" } };
    }

    const errCode: string = errBody?.error?.code || "";
    const errMsg: string = errBody?.error?.message || JSON.stringify(errBody).slice(0, 200);

    // Groq signals deprecation with a specific code — catch and retry once with fallback model
    if (errCode === "model_decommissioned" && model !== FALLBACK_MODEL) {
      console.warn(
        `[OCR] Model "${model}" is decommissioned. Auto-retrying with "${FALLBACK_MODEL}". ` +
        `Update VITE_GROQ_VISION_MODEL in .env to suppress this warning.`
      );
      return extractMedicinesFromImage(file, FALLBACK_MODEL);
    }

    throw new Error(`Groq API error ${response.status}: ${errMsg}`);
  }

  const data = await response.json();
  const text: string = data?.choices?.[0]?.message?.content ?? "";

  if (!text.trim()) throw new Error("Empty response from Groq Vision");

  return safeJsonParse(text);
}
