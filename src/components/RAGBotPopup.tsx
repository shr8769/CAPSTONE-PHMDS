import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Stethoscope,
  X,
  Minimize2,
  Maximize2,
  Send,
  Sparkles,
  RefreshCw,
  BookOpen,
  Globe,
  AlertCircle,
  UserCheck,
  CheckCircle2,
  Cpu
} from "lucide-react";

import { canUseGroqFallback, checkRagHealth, sendRagQuery } from "@/utils/ragClient";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  localSources?: string[];
  webSources?: Array<{ title: string; url: string; snippet: string }>;
}

interface RAGBotPopupProps {
  activePatient?: {
    name?: string;
    age?: number;
    gender?: string;
    symptoms?: string[];
    village?: string;
  } | null;
}

export default function RAGBotPopup({ activePatient }: RAGBotPopupProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [modelName, setModelName] = useState("llama-3.3-70b-versatile");
  const [inputQuery, setInputQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [ragMode, setRagMode] = useState<"python" | "firebase" | "groq" | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const checkBackendHealth = async () => {
    const health = await checkRagHealth();
    if (health.ok) {
      setServerOnline(true);
      setRagMode(health.backend === "firebase-functions" ? "firebase" : "python");
      setError(null);
      return;
    }
    if (canUseGroqFallback()) {
      setServerOnline(true);
      setRagMode("groq");
      setError(null);
      return;
    }
    setServerOnline(false);
    setRagMode(null);
  };

  useEffect(() => {
    if (isOpen) {
      checkBackendHealth();
    }
  }, [isOpen]);

  const handleSendMessage = async (queryOverride?: string) => {
    const textToSend = queryOverride || inputQuery;
    if (!textToSend.trim() || loading) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: textToSend.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!queryOverride) setInputQuery("");
    setLoading(true);
    setError(null);

    try {
      const data = await sendRagQuery({
        query: textToSend.trim(),
        modelName,
        patient: activePatient
          ? {
              name: activePatient.name,
              age: activePatient.age,
              gender: activePatient.gender,
              symptoms: activePatient.symptoms
            }
          : undefined
      });
      setServerOnline(true);
      setRagMode(data.mode);

      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        localSources: data.local_sources || [],
        webSources: data.web_sources || []
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e: any) {
      setError(e.message || "Failed to connect to RAG microservice backend.");
      if (!canUseGroqFallback()) setServerOnline(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end font-sans">
      {/* ─── FLOATING ASSISTANT WINDOW ─── */}
      {isOpen && (
        <div
          className={`w-[440px] max-w-[calc(100vw-2rem)] bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-300 mb-4 ${
            isMinimized ? "h-16" : "h-[620px] max-h-[calc(100vh-6rem)]"
          }`}
        >
          {/* Header */}
          <div className="p-3.5 px-4 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0 select-none">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-md shadow-teal-500/20">
                <Stethoscope className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-bold text-slate-100 tracking-tight">PHMDS RAG Clinical Assistant</h3>
                  <span className={`w-2 h-2 rounded-full ${serverOnline ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
                </div>
                <p className="text-[10px] text-slate-400">FAISS Knowledge Base • Groq RAG</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsMinimized(!isMinimized)}
                className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition cursor-pointer"
                title={isMinimized ? "Expand" : "Minimize"}
              >
                {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Sub-Header Toolbar */}
              <div className="px-4 py-2 bg-slate-950/70 border-b border-slate-800/80 flex items-center justify-between text-[11px]">
                {/* Model picker */}
                <div className="flex items-center gap-1.5 text-slate-400">
                  <Cpu className="w-3.5 h-3.5 text-teal-400" />
                  <select
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                    className="bg-slate-900 border border-slate-700 text-slate-200 rounded px-2 py-0.5 text-[10px] focus:outline-none focus:border-teal-500 font-mono"
                  >
                    <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile</option>
                    <option value="openai/gpt-oss-20b">openai/gpt-oss-20b</option>
                    <option value="qwen/qwen3.6-27b">qwen/qwen3.6-27b</option>
                    <option value="groq/compound">groq/compound</option>
                  </select>
                </div>

                {/* Server Status Indicator */}
                <div className="flex items-center gap-1.5">
                  {serverOnline === false && (
                    <button
                      onClick={checkBackendHealth}
                      className="text-[10px] text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> Retry Server
                    </button>
                  )}
                  {serverOnline === true && (
                    <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {ragMode === "firebase"
                        ? "Hosted RAG Live"
                        : ragMode === "groq"
                          ? "Groq Hosted"
                          : "Backend Live"}
                    </span>
                  )}
                </div>
              </div>

              {/* Active Patient Context Card */}
              {activePatient && (
                <div className="px-4 py-2 bg-teal-950/30 border-b border-teal-500/20 flex items-center justify-between text-xs text-teal-300">
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                    <span className="truncate">
                      Context: <b>{activePatient.name}</b> ({activePatient.age}y, {activePatient.gender})
                    </span>
                  </div>
                  <span className="text-[9px] bg-teal-500/20 text-teal-300 px-1.5 py-0.5 rounded font-mono shrink-0">
                    Attached
                  </span>
                </div>
              )}

              {ragMode === "groq" && (
                <div className="px-4 py-2 bg-sky-950/40 border-b border-sky-500/20 text-[11px] text-sky-200">
                  Hosted Groq mode is active (literature index not attached). Deploy Cloud Functions for Habif-grounded RAG.
                </div>
              )}

              {/* Offline Warning Banner */}
              {serverOnline === false && (
                <div className="p-3 bg-amber-950/40 border-b border-amber-500/30 text-amber-200 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-relaxed">
                    <b>RAG offline:</b> Local: run <code>python services/clinical_assistant/server.py</code>. Hosted: deploy <code>firebase deploy --only functions,hosting</code> and set <code>VITE_GROQ_API_KEY</code> before build.
                  </div>
                </div>
              )}

              {/* Chat Messages Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-400 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 shadow-inner">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-200 text-sm">Clinical RAG Decision Support</p>
                      <p className="text-[11px] text-slate-400 mt-1 max-w-xs leading-relaxed">
                        Query Habif Dermatology 7th Ed. literature & live medical web search grounded by FAISS.
                      </p>
                    </div>

                    <div className="w-full pt-2 space-y-1.5 text-left">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Suggested Inquiries:</p>
                      <button
                        onClick={() => handleSendMessage("Differential diagnosis and clinical findings for Atopic Dermatitis vs Eczema")}
                        className="w-full text-left p-2 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-teal-500/50 text-[11px] text-slate-300 transition cursor-pointer"
                      >
                        🔍 Differential for Atopic Dermatitis vs Eczema
                      </button>
                      <button
                        onClick={() => handleSendMessage("Red flags and ABCDE criteria for nodular melanoma rule-out")}
                        className="w-full text-left p-2 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-teal-500/50 text-[11px] text-slate-300 transition cursor-pointer"
                      >
                        ⚠️ Melanoma ABCDE rule-out criteria
                      </button>
                      <button
                        onClick={() => handleSendMessage("Diagnostic workup and first-line treatment for plaque psoriasis")}
                        className="w-full text-left p-2 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-teal-500/50 text-[11px] text-slate-300 transition cursor-pointer"
                      >
                        📋 Plaque Psoriasis workup & treatment
                      </button>
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[90%] p-3 rounded-2xl leading-relaxed ${
                          msg.role === "user"
                            ? "bg-teal-600 text-white rounded-br-none shadow-md"
                            : "bg-slate-950 border border-slate-800 text-slate-200 rounded-bl-none shadow-md border-l-2 border-l-teal-400"
                        }`}
                      >
                        <div className="prose prose-invert prose-sm max-w-none">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              h1: ({ ...props }) => <h1 className="text-base font-bold mt-2 mb-1" {...props} />,
                              h2: ({ ...props }) => <h2 className="text-sm font-bold mt-1.5 mb-1" {...props} />,
                              h3: ({ ...props }) => <h3 className="text-xs font-bold mt-1 mb-0.5" {...props} />,
                              p: ({ ...props }) => <p className="mb-1.5 text-inherit" {...props} />,
                              ul: ({ ...props }) => <ul className="list-disc list-inside mb-1.5 space-y-0.5 text-inherit" {...props} />,
                              ol: ({ ...props }) => <ol className="list-decimal list-inside mb-1.5 space-y-0.5 text-inherit" {...props} />,
                              li: ({ ...props }) => <li className="text-inherit" {...props} />,
                              strong: ({ ...props }) => <strong className="font-bold text-teal-300" {...props} />,
                              em: ({ ...props }) => <em className="italic text-slate-300" {...props} />,
                              code: ({ ...props }) => <code className="bg-slate-900 px-1 py-0.5 rounded text-sky-300 font-mono text-[10px]" {...props} />,
                              blockquote: ({ ...props }) => <blockquote className="border-l-2 border-teal-500 pl-2 my-1.5 italic text-slate-300" {...props} />,
                              table: ({ ...props }) => <table className="w-full text-[10px] border-collapse border border-slate-700" {...props} />,
                              th: ({ ...props }) => <th className="border border-slate-700 px-2 py-1 bg-slate-900 font-bold" {...props} />,
                              td: ({ ...props }) => <td className="border border-slate-700 px-2 py-1" {...props} />,
                              a: ({ ...props }) => <a className="text-sky-400 hover:underline" target="_blank" rel="noopener noreferrer" {...props} />
                            }}
                          >
                            {msg.content}
                          </ReactMarkdown>
                        </div>

                        {/* Local PDF Document Citations */}
                        {msg.localSources && msg.localSources.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-slate-800 text-[10px]">
                            <div className="flex items-center gap-1 text-teal-400 font-bold mb-1">
                              <BookOpen className="w-3 h-3" /> Grounded Documents:
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {msg.localSources.map((src, idx) => (
                                <span key={idx} className="bg-slate-900 border border-slate-700 text-slate-300 px-1.5 py-0.5 rounded font-mono">
                                  {src}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Web Sources */}
                        {msg.webSources && msg.webSources.length > 0 && (
                          <div className="mt-2 text-[10px]">
                            <div className="flex items-center gap-1 text-sky-400 font-bold mb-1">
                              <Globe className="w-3 h-3" /> Web Refinements:
                            </div>
                            <div className="space-y-1">
                              {msg.webSources.map((ws, idx) => (
                                <a
                                  key={idx}
                                  href={ws.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="block p-1 bg-slate-900 border border-slate-800 hover:border-sky-500/50 rounded text-sky-300 truncate"
                                >
                                  🔗 {ws.title}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <span className="text-[9px] text-slate-500 mt-1 px-1">{msg.timestamp}</span>
                    </div>
                  ))
                )}

                {loading && (
                  <div className="flex items-center gap-2 text-slate-400 bg-slate-950 border border-slate-800 p-3 rounded-2xl w-fit">
                    <Sparkles className="w-4 h-4 text-teal-400 animate-spin" />
                    <span className="text-xs">Analyzing FAISS vector store & search...</span>
                  </div>
                )}

                {error && (
                  <div className="p-3 bg-rose-950/40 border border-rose-500/30 text-rose-200 rounded-xl text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Chat Input */}
              <div className="p-3 bg-slate-950 border-t border-slate-800 shrink-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={inputQuery}
                    onChange={(e) => setInputQuery(e.target.value)}
                    placeholder="Ask clinical RAG query..."
                    disabled={loading}
                    className="flex-1 bg-slate-900 border border-slate-800 focus:border-teal-500 text-xs text-slate-100 rounded-xl px-3.5 py-2.5 outline-none transition placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    disabled={!inputQuery.trim() || loading}
                    className="p-2.5 bg-gradient-to-tr from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 disabled:opacity-40 text-white rounded-xl transition cursor-pointer shadow-md shadow-teal-500/20"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      )}

      {/* ─── FLOATING LAUNCHER BUTTON (FAB) ─── */}
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          if (isMinimized) setIsMinimized(false);
        }}
        className="group relative flex items-center gap-2.5 bg-gradient-to-r from-teal-500 via-teal-600 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-white px-4 py-3 rounded-full shadow-2xl shadow-teal-500/35 border border-teal-300/30 transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer z-50"
      >
        <div className="relative">
          <Stethoscope className="w-5 h-5 transition-transform group-hover:rotate-12" />
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-300 border-2 border-slate-950 animate-ping" />
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-300 border-2 border-slate-950" />
        </div>
        <span className="text-xs font-bold tracking-tight">AI Clinical Assistant</span>
        <span className="bg-slate-950/40 text-teal-200 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full border border-teal-300/20">
          RAG
        </span>
      </button>
    </div>
  );
}
