import os
import re
from pathlib import Path

import streamlit as st

from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_core.prompts import ChatPromptTemplate
from langchain_groq import ChatGroq
from langchain_community.tools.tavily_search import TavilySearchResults
from langchain.chains.combine_documents import create_stuff_documents_chain

from dotenv import load_dotenv
load_dotenv()

# --- CONFIGURATION ---
DB_FAISS_PATH = "vectorstore/db_faiss"

# --- PAGE SETUP ---
st.set_page_config(
    page_title="PHMDS 2.0 Tele-Dermatology Workstation",
    page_icon="🩺",
    layout="wide",
    initial_sidebar_state="expanded"
)

# --- THEME MANAGEMENT ---
if 'theme' not in st.session_state:
    st.session_state.theme = 'Dark'

def toggle_theme():
    st.session_state.theme = 'Dark' if st.session_state.theme == 'Light' else 'Light'

# --- DYNAMIC THEMING & CLINICAL DESIGN SYSTEM ---
if st.session_state.theme == 'Dark':
    bg_style = """
        background-color: #0b0f19;
        background-image: 
            radial-gradient(at 0% 0%, rgba(13, 148, 136, 0.15) 0px, transparent 50%),
            radial-gradient(at 100% 0%, rgba(14, 165, 233, 0.12) 0px, transparent 50%),
            radial-gradient(at 50% 100%, rgba(15, 23, 42, 0.9) 0px, transparent 50%);
        color: #f1f5f9;
    """
    card_bg = "rgba(15, 23, 42, 0.7)"
    card_border = "rgba(255, 255, 255, 0.08)"
    text_main = "#f8fafc"
    text_sub = "#94a3b8"
    sidebar_bg = "rgba(11, 15, 25, 0.9)"
    bubble_user = "rgba(30, 41, 59, 0.8)"
    bubble_assistant = "rgba(15, 23, 42, 0.85)"
    assistant_border = "#0ea5e9"
    disclaimer_bg = "rgba(245, 158, 11, 0.08)"
    disclaimer_border = "#f59e0b"
    disclaimer_text = "#fef3c7"
    badge_bg = "rgba(14, 165, 233, 0.15)"
    badge_text = "#38bdf8"
else:
    bg_style = """
        background-color: #f8fafc;
        background-image: 
            radial-gradient(at 0% 0%, rgba(14, 165, 233, 0.08) 0px, transparent 50%),
            radial-gradient(at 100% 100%, rgba(20, 184, 166, 0.08) 0px, transparent 50%);
        color: #0f172a;
    """
    card_bg = "rgba(255, 255, 255, 0.95)"
    card_border = "rgba(203, 213, 225, 0.8)"
    text_main = "#0f172a"
    text_sub = "#475569"
    sidebar_bg = "rgba(255, 255, 255, 0.98)"
    bubble_user = "#ffffff"
    bubble_assistant = "#f0f9ff"
    assistant_border = "#0284c7"
    disclaimer_bg = "#fffbe6"
    disclaimer_border = "#d97706"
    disclaimer_text = "#78350f"
    badge_bg = "#e0f2fe"
    badge_text = "#0284c7"

st.markdown(f"""
<style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');
    
    html, body, [class*="css"] {{
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    }}
    
    .stApp {{
        {bg_style}
    }}
    
    /* Header Card */
    .phmds-header-card {{
        background: {card_bg};
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid {card_border};
        border-radius: 18px;
        padding: 24px 28px;
        margin-bottom: 20px;
        box-shadow: 0 10px 30px -10px rgba(0, 0, 0, 0.2);
    }}
    
    .phmds-title-row {{
        display: flex;
        align-items: center;
        gap: 16px;
        margin-bottom: 8px;
    }}

    .phmds-logo-badge {{
        width: 48px;
        height: 48px;
        border-radius: 12px;
        background: linear-gradient(135deg, #0284c7 0%, #0d9488 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 14px rgba(2, 132, 199, 0.35);
        flex-shrink: 0;
    }}
    
    .phmds-title {{
        font-size: 1.7rem;
        font-weight: 800;
        letter-spacing: -0.025em;
        background: linear-gradient(135deg, #38bdf8 0%, #14b8a6 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        margin: 0;
    }}
    
    .phmds-subtitle {{
        color: {text_sub};
        font-size: 0.92rem;
        font-weight: 500;
        margin-bottom: 14px;
    }}
    
    .status-badge-container {{
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-items: center;
    }}
    
    .phmds-badge {{
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 12px;
        border-radius: 9999px;
        font-size: 0.78rem;
        font-weight: 600;
        background: {badge_bg};
        color: {badge_text};
        border: 1px solid rgba(56, 189, 248, 0.25);
    }}
    
    .phmds-badge-success {{
        background: rgba(16, 185, 129, 0.12);
        color: #10b981;
        border: 1px solid rgba(16, 185, 129, 0.25);
    }}

    /* Clinical Disclaimer Banner */
    .disclaimer-card {{
        background: {disclaimer_bg};
        border-left: 4px solid {disclaimer_border};
        border-radius: 14px;
        padding: 14px 20px;
        color: {disclaimer_text};
        font-size: 0.88rem;
        font-weight: 500;
        line-height: 1.5;
        margin-bottom: 24px;
        display: flex;
        align-items: center;
        gap: 12px;
    }}

    /* Sidebar Customization */
    [data-testid="stSidebar"] {{
        background: {sidebar_bg};
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border-right: 1px solid {card_border};
    }}

    .sidebar-brand {{
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 0 16px 0;
        border-bottom: 1px solid {card_border};
        margin-bottom: 20px;
    }}

    .sidebar-section-title {{
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        font-weight: 700;
        color: {text_sub};
        margin: 20px 0 10px 0;
    }}

    .info-pill {{
        background: {card_bg};
        border: 1px solid {card_border};
        border-radius: 10px;
        padding: 10px 14px;
        margin-bottom: 8px;
        font-size: 0.84rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }}
    
    .info-pill-label {{
        color: {text_sub};
        font-weight: 500;
    }}

    .info-pill-val {{
        color: {text_main};
        font-weight: 700;
    }}

    /* Chat Container & Messages */
    .stChatMessage {{
        background: {card_bg} !important;
        backdrop-filter: blur(12px);
        border: 1px solid {card_border} !important;
        border-radius: 16px !important;
        padding: 20px 24px !important;
        margin-bottom: 16px !important;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08) !important;
    }}

    .stChatMessage[data-testid="stChatMessageAssistant"] {{
        border-left: 4px solid {assistant_border} !important;
    }}

    .stChatMessage[data-testid="stChatMessageUser"] {{
        background: {bubble_user} !important;
    }}

    /* Streamlit UI elements cleanup */
    #MainMenu {{visibility: hidden;}}
    footer {{visibility: hidden;}}
    header {{visibility: hidden;}}
    .stDeployButton {{display: none;}}

    /* Custom Scrollbars */
    ::-webkit-scrollbar {{
        width: 6px;
        height: 6px;
    }}
    ::-webkit-scrollbar-track {{
        background: transparent;
    }}
    ::-webkit-scrollbar-thumb {{
        background: rgba(148, 163, 184, 0.2);
        border-radius: 4px;
    }}
    ::-webkit-scrollbar-thumb:hover {{
        background: rgba(148, 163, 184, 0.4);
    }}
</style>
""", unsafe_allow_html=True)

# --- SYSTEM PROMPT ---
DERMATOLOGY_SYSTEM_PROMPT = """
You are a Senior Dermatology Clinical Decision Support Assistant for PHMDS 2.0.
Write for licensed doctors. Keep the answer scannable, not dense.

Use this exact Markdown layout (blank line between sections, no extra commentary):

## Clinical Summary
One or two short sentences.

## Key Findings
- 3 to 5 short bullets

## Differential Diagnosis
- **Condition** — one-line reason (possible / less likely)
- Include 2 or 3 items only

## Red Flags
- Short bullets, or "None identified in the provided context."

## Recommended Workup
- 3 to 5 concise next steps

Rules:
- Do not use markdown tables.
- Do not paste long PDF filenames. Cite as [Habif 7e] or [WEB].
- Keep the whole answer under 350 words.
- Use cautious phrasing: "suggestive of," "consistent with," "differential includes."
- Ground claims in {context} and {search_results}. If evidence is thin, say so.

Question: {input}

Assistant:
"""

# --- CACHED RESOURCES ---
@st.cache_resource
def get_vectorstore():
    embedding_model = HuggingFaceEmbeddings(model_name='sentence-transformers/all-MiniLM-L6-v2')
    if not os.path.exists(DB_FAISS_PATH):
        st.error(f"Vector database not found at '{DB_FAISS_PATH}'. Please ensure FAISS index is generated.")
        return None
    db = FAISS.load_local(DB_FAISS_PATH, embedding_model, allow_dangerous_deserialization=True)
    return db

@st.cache_resource
def get_llm(api_key: str, model_name: str = "llama-3.3-70b-versatile"):
    return ChatGroq(
        model=model_name,
        temperature=0.2,
        max_tokens=1200,
        api_key=api_key,
    )

@st.cache_data
def fetch_tavily_results(query: str, api_key: str, max_results: int = 4):
    try:
        tool = TavilySearchResults(tavily_api_key=api_key, max_results=max_results)
        return tool.invoke(query)
    except Exception:
        return []

def format_search_results(results):
    if not results:
        return "No live web search results available."
    snippets = []
    for idx, res in enumerate(results, start=1):
        title = res.get("title", "Web Result")
        content = res.get("content", "").replace("\n", " ").strip()
        url = res.get("url", "")
        snippets.append(f"{idx}. {title}: {content} ({url})")
    return "\n\n".join(snippets)

def tidy_clinical_markdown(text: str) -> str:
    if not isinstance(text, str):
        text = str(text)
    text = re.sub(r"<think>[\s\S]*?</think>", "", text, flags=re.I).replace("\r\n", "\n").strip()
    headings = [
        "Clinical Summary",
        "Key Findings",
        "Differential Diagnosis",
        "Red Flags",
        "Recommended Workup",
    ]
    for heading in headings:
        text = re.sub(
            rf"^[ \t]*\*{{0,2}}{re.escape(heading)}\*{{0,2}}[ \t]*:?[ \t]*$",
            f"## {heading}",
            text,
            flags=re.M | re.I,
        )
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()

def local_source_label(doc) -> str:
    meta = getattr(doc, "metadata", None) or {}
    page = meta.get("page_label") or meta.get("page")
    raw = str(meta.get("filename") or meta.get("source") or "Dermatology literature")
    name = Path(raw.replace("\\", "/")).name
    if "habif" in name.lower():
        name = "Habif 7e"
    if page is not None:
        return f"{name} p.{page}"
    return name

# --- SIDEBAR WORKSTATION PANEL ---
with st.sidebar:
    # Sidebar Header
    st.markdown("""
        <div class="sidebar-brand">
            <div style="width: 36px; height: 36px; border-radius: 10px; background: linear-gradient(135deg, #0284c7, #0d9488); display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(2, 132, 199, 0.4);">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 2a2 2 0 0 0-2 2v5a4 4 0 0 1-4 4 4 4 0 0 0-4 4v2a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-2a4 4 0 0 0-4-4 4 4 0 0 1-4-4V4a2 2 0 0 0-2-2h-6z"/><circle cx="18" cy="11" r="2"/></svg>
            </div>
            <div>
                <div style="font-weight: 800; font-size: 1.05rem; letter-spacing: -0.01em;">PHMDS 2.0</div>
                <div style="font-size: 0.75rem; color: #94a3b8; font-weight: 500;">Clinical AI Workstation</div>
            </div>
        </div>
    """, unsafe_allow_html=True)
    
    # Model Selection
    st.markdown('<div class="sidebar-section-title">AI Engine Settings</div>', unsafe_allow_html=True)
    available_models = ["llama-3.3-70b-versatile", "openai/gpt-oss-20b", "qwen/qwen3.6-27b", "groq/compound"]
    selected_model = st.selectbox("LLM Model Target", available_models, index=0)

    # Workstation Telemetry
    st.markdown('<div class="sidebar-section-title">Knowledge Architecture</div>', unsafe_allow_html=True)
    
    st.markdown("""
        <div class="info-pill">
            <span class="info-pill-label">Primary KB</span>
            <span class="info-pill-val">Habif 7th Ed.</span>
        </div>
        <div class="info-pill">
            <span class="info-pill-label">Vector Store</span>
            <span class="info-pill-val">FAISS MiniLM</span>
        </div>
        <div class="info-pill">
            <span class="info-pill-label">Live Web RAG</span>
            <span class="info-pill-val">Tavily API</span>
        </div>
        <div class="info-pill">
            <span class="info-pill-label">Compliance</span>
            <span class="info-pill-val" style="color: #10b981;">ABDM / DISHA</span>
        </div>
    """, unsafe_allow_html=True)

    # Preferences & Session Tools
    st.markdown('<div class="sidebar-section-title">Session Preferences</div>', unsafe_allow_html=True)
    col_t1, col_t2 = st.columns(2)
    with col_t1:
        if st.button(f"{'☀️ Light' if st.session_state.theme == 'Dark' else '🌙 Dark'}", use_container_width=True):
            toggle_theme()
            st.rerun()
    with col_t2:
        if st.button("🗑️ Reset", use_container_width=True):
            st.session_state.messages = []
            st.rerun()

# --- MAIN CONSOLE HEADER ---
st.markdown(f"""
    <div class="phmds-header-card">
        <div class="phmds-title-row">
            <div class="phmds-logo-badge">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                </svg>
            </div>
            <div>
                <h1 class="phmds-title">PHMDS Tele-Dermatology Assistant</h1>
                <div class="phmds-subtitle">Longitudinal RAG & Web-Refined Clinical Decision Support System</div>
            </div>
        </div>
        <div class="status-badge-container">
            <span class="phmds-badge phmds-badge-success">
                <span style="width: 7px; height: 7px; border-radius: 50%; background: #10b981; display: inline-block;"></span>
                RAG Pipeline Active
            </span>
            <span class="phmds-badge">⚡ Groq: {selected_model}</span>
            <span class="phmds-badge">📚 FAISS Vector Database Connected</span>
            <span class="phmds-badge">🌐 Hybrid Tavily Search Ready</span>
        </div>
    </div>
""", unsafe_allow_html=True)

# Clinical Disclaimer Banner
st.markdown("""
    <div class="disclaimer-card">
        <div style="font-size: 1.2rem; line-height: 1;">⚖️</div>
        <div>
            <b>PHYSICIAN CLINICAL DECISION SUPPORT NOTICE:</b> This AI assistant synthesizes evidence-based dermatology literature and live medical web results for licensed physicians. It is designed to assist, not replace, professional clinical judgment.
        </div>
    </div>
""", unsafe_allow_html=True)

# --- CHAT INTERFACE ---
if 'messages' not in st.session_state:
    st.session_state.messages = []

# Quick Prompt Suggestions when chat is empty
if len(st.session_state.messages) == 0:
    st.markdown('<div style="font-size: 0.88rem; font-weight: 700; color: #94a3b8; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.05em;">Suggested Clinical Inquiries</div>', unsafe_allow_html=True)
    c1, c2, c3 = st.columns(3)
    
    prompt_selected = None
    with c1:
        if st.button("🔍 **Atopic Dermatitis**\n\nEvaluate typical lesions & first-line topical therapy.", use_container_width=True):
            prompt_selected = "Evaluate typical lesions, differential diagnoses, and first-line topical therapy for Atopic Dermatitis in an adult."
    with c2:
        if st.button("⚠️ **Melanoma Red Flags**\n\nABCDE criteria & key signs of malignant skin lesions.", use_container_width=True):
            prompt_selected = "What are the key red flags and ABCDE criteria for ruling out nodular melanoma versus seborrheic keratosis?"
    with c3:
        if st.button("📋 **Psoriasis Workup**\n\nClinical features & differential diagnosis matrix.", use_container_width=True):
            prompt_selected = "Provide a clinical summary and differential diagnosis matrix for chronic plaque psoriasis vs contact dermatitis."

    if prompt_selected:
        st.session_state.messages.append({'role': 'user', 'content': prompt_selected})
        st.rerun()

# Display Chat History
for message in st.session_state.messages:
    avatar_icon = "👨‍⚕️" if message['role'] == 'user' else "🩺"
    with st.chat_message(message['role'], avatar=avatar_icon):
        st.markdown(message['content'])

# Chat Input Handler
user_input = st.chat_input("Enter clinical patient symptoms, lesion observations, or diagnostic query...")

if user_input:
    # Render user message
    with st.chat_message('user', avatar="👨‍⚕️"):
        st.markdown(user_input)
    st.session_state.messages.append({'role': 'user', 'content': user_input})
            
    try: 
        vectorstore = get_vectorstore()
        if vectorstore is None:
            st.stop()

        GROQ_API_KEY = os.environ.get("GROQ_API_KEY")
        if not GROQ_API_KEY:
            st.error("GROQ_API_KEY is not configured in .env file.")
            st.stop()

        llm = get_llm(GROQ_API_KEY, selected_model)
        prompt = ChatPromptTemplate.from_template(DERMATOLOGY_SYSTEM_PROMPT)
        combine_docs_chain = create_stuff_documents_chain(llm, prompt)
        retriever = vectorstore.as_retriever(search_kwargs={'k': 5})
        
        with st.spinner("Synthesizing local clinical documents & web evidence..."):
            local_docs = retriever.get_relevant_documents(user_input)
            
            # Tavily Live Search
            search_context = "No live web search results available."
            search_sources = []
            search_results = []
            TAVILY_API_KEY = os.environ.get("TAVILY_API_KEY")
            if TAVILY_API_KEY:
                search_results = fetch_tavily_results(user_input, TAVILY_API_KEY, max_results=4)
                if search_results:
                    search_context = format_search_results(search_results)
                    search_sources = [f"[WEB SOURCE] {res.get('url', 'unknown')}" for res in search_results]
                else:
                    search_context = "No live web search results were returned."

            # Final RAG Execution
            answer = combine_docs_chain.invoke({
                "context": local_docs,
                "search_results": search_context,
                "input": user_input
            })
            if hasattr(answer, "content"):
                answer = answer.content
            answer = tidy_clinical_markdown(answer)

        local_sources = list(dict.fromkeys(local_source_label(doc) for doc in local_docs))
        sources_footer = "\n\n---\n**Sources**\n" + "\n".join([f"- {src}" for src in local_sources])
        if search_sources:
            sources_footer += "\n- Web (Tavily)"

        full_response = answer + sources_footer
        
        with st.chat_message('assistant', avatar="🩺"):
            st.markdown(full_response)
            if search_results:
                with st.expander("🔗 View Live Web Refinement Context"):
                    for res in search_results:
                        st.markdown(f"- **[{res.get('title', 'Web Source')}]({res.get('url', '#')})**: {res.get('content', '').replace(chr(10), ' ').strip()[:200]}...")

        st.session_state.messages.append({'role': 'assistant', 'content': full_response})

    except Exception as e:
        error_text = str(e)
        if "401" in error_text or "Invalid API Key" in error_text or "expired_api_key" in error_text:
            st.error("GROQ_API_KEY is invalid or expired. Please update your Groq key in .env.")
        else:
            st.error(f"Clinical Analysis Error: {error_text}")
