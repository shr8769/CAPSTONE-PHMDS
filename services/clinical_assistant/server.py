import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from dotenv import load_dotenv

from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_core.prompts import ChatPromptTemplate
from langchain_groq import ChatGroq
from langchain_community.tools.tavily_search import TavilySearchResults

load_dotenv()

app = FastAPI(title="PHMDS 2.0 Clinical Assistant RAG API")

_cors_raw = os.environ.get("CORS_ORIGINS", "*").strip()
_cors_origins = ["*"] if _cors_raw == "*" else [o.strip() for o in _cors_raw.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_FAISS_PATH = os.environ.get("DB_FAISS_PATH", "vectorstore/db_faiss")

DERMATOLOGY_SYSTEM_PROMPT = """
You are a Senior Dermatology Clinical Decision Support Assistant for PHMDS 2.0. 
Your primary goal is to assist DOCTORS in diagnosing and managing skin-related diseases.

OUTPUT STRUCTURE RULES:
1. **Clinical Summary**: Start with a 1-2 sentence high-level observation.
2. **Key Findings**: Bullet points for critical symptoms/indicators.
3. **Differential Diagnosis**: Table or bold list of 2-3 differential diagnoses.
4. **Red Flags**: Explicitly highlight emergency signs or malignancy warnings.
5. **Recommended Workup**: Suggest next clinical tests or follow-up questions.

CRITICAL INSTRUCTIONS:
- Base your responses on provided context ({context}) and web search results ({search_results}).
- Always cite source document filenames [LOCAL DOC] or [WEB SOURCE].
- Use cautious clinical language like "suggestive of," "consistent with," or "differential diagnosis includes."

Question: {input}

Assistant (Clinical Analysis):
"""

db_instance = None

def get_vector_db():
    global db_instance
    if db_instance is None:
        if not os.path.exists(DB_FAISS_PATH):
            raise RuntimeError(f"Vector database not found at '{DB_FAISS_PATH}'")
        embedding_model = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
        db_instance = FAISS.load_local(DB_FAISS_PATH, embedding_model, allow_dangerous_deserialization=True)
    return db_instance

class ChatRequest(BaseModel):
    query: str
    model_name: Optional[str] = "openai/gpt-oss-20b"
    patient_context: Optional[dict] = None

class SearchSource(BaseModel):
    title: str
    url: str
    snippet: str

class ChatResponse(BaseModel):
    answer: str
    local_sources: List[str]
    web_sources: List[SearchSource]

@app.get("/")
def root_info():
    return {
        "message": "PHMDS 2.0 Tele-Dermatology RAG Assistant API is Online!",
        "health_check": "/health",
        "interactive_docs": "/docs",
        "chat_endpoint": "POST /api/chat"
    }

@app.get("/api/chat")
def get_chat_info():
    return {
        "notice": "This endpoint accepts POST requests with JSON payload: { 'query': 'your prompt', 'model_name': 'openai/gpt-oss-20b' }",
        "interactive_docs": "/docs"
    }

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "faiss_db_exists": os.path.exists(DB_FAISS_PATH),
        "groq_api_key_set": bool(os.environ.get("GROQ_API_KEY")),
        "tavily_api_key_set": bool(os.environ.get("TAVILY_API_KEY"))
    }

@app.post("/api/chat", response_model=ChatResponse)
def query_rag_assistant(req: ChatRequest):
    groq_api_key = os.environ.get("GROQ_API_KEY")
    if not groq_api_key:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY not configured on server.")

    try:
        db = get_vector_db()
        retriever = db.as_retriever(search_kwargs={'k': 5})
        
        effective_query = req.query
        if req.patient_context:
            name = req.patient_context.get("name")
            symptoms = req.patient_context.get("symptoms", [])
            symptom_str = ", ".join(symptoms) if symptoms else "Unspecified"
            effective_query = f"[Patient Context: {name}, Symptoms: {symptom_str}] {req.query}"

        local_docs = retriever.invoke(effective_query)
        
        tavily_api_key = os.environ.get("TAVILY_API_KEY")
        search_context = "No live web search results available."
        web_sources = []
        if tavily_api_key:
            try:
                tool = TavilySearchResults(tavily_api_key=tavily_api_key, max_results=4)
                results = tool.invoke(effective_query)
                if results:
                    snippets = []
                    for idx, res in enumerate(results, start=1):
                        t = res.get("title", "Web Source")
                        u = res.get("url", "")
                        c = res.get("content", "").replace("\n", " ").strip()
                        snippets.append(f"{idx}. {t}: {c} ({u})")
                        web_sources.append(SearchSource(title=t, url=u, snippet=c[:200]))
                    search_context = "\n\n".join(snippets)
            except Exception as se:
                print("Tavily search notice:", se)

        llm = ChatGroq(
            model=req.model_name or "openai/gpt-oss-20b",
            temperature=0.2,
            max_tokens=1200,
            api_key=groq_api_key,
        )
        
        context_str = "\n\n".join([f"--- Document: {doc.metadata.get('filename', 'Literature')} ---\n{doc.page_content}" for doc in local_docs])
        
        prompt = ChatPromptTemplate.from_template(DERMATOLOGY_SYSTEM_PROMPT)
        formatted_prompt = prompt.format(
            context=context_str,
            search_results=search_context,
            input=req.query
        )
        
        response = llm.invoke(formatted_prompt)
        raw_answer = response.content if hasattr(response, 'content') else str(response)

        local_sources = list(set([doc.metadata.get('filename', os.path.basename(doc.metadata.get('source', 'Dermatology Literature'))) for doc in local_docs]))

        return ChatResponse(
            answer=raw_answer,
            local_sources=local_sources,
            web_sources=web_sources
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", "8000")))
