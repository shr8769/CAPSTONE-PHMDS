import os
from langchain_groq import ChatGroq
from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_core.prompts import ChatPromptTemplate
from langchain.chains import create_retrieval_chain
from langchain.chains.combine_documents import create_stuff_documents_chain

from dotenv import load_dotenv
load_dotenv()

# --- CONFIGURATION ---
DB_FAISS_PATH = "vectorstore/db_faiss"
GROQ_API_KEY = os.environ.get("GROQ_API_KEY")

DERMATOLOGY_SYSTEM_PROMPT = """
You are a Senior Dermatology Clinical Decision Support Assistant. 
Your primary goal is to assist DOCTORS in diagnosing and managing skin-related diseases.

CRITICAL INSTRUCTIONS:
1. CLINICAL CAUTION: Never provide a final diagnosis. Use clinical language like "suggestive of," "consistent with," or "differential diagnosis includes."
2. EVIDENCE-BASED: Base your responses EXCLUSIVELY on the provided context. If the answer is not in the context, state that clearly.
3. CITATIONS: You MUST cite the source document name for every major clinical claim.
4. DIFFERENTIAL DIAGNOSIS: Always suggest 2-3 differential diagnoses when relevant.
5. RED FLAGS: Explicitly highlight any emergency signs or "red flags" (e.g., signs of malignancy, systemic involvement).
6. NEXT STEPS: Suggest relevant clinical tests or follow-up questions a dermatologist should ask.

Context: {context}

Question: {input}

Assistant (Clinical Response):
"""

def main():
    if not GROQ_API_KEY:
        print("Error: GROQ_API_KEY not found in environment variables.")
        return

    # Step 1: Initialize LLM
    llm = ChatGroq(
        model="openai/gpt-oss-120b",
        temperature=0.3,
        max_tokens=1024,
        api_key=GROQ_API_KEY,
    )

    # Step 2: Connect with FAISS
    print(f"Loading vector database from {DB_FAISS_PATH}...")
    embedding_model = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
    if not os.path.exists(DB_FAISS_PATH):
        print(f"Error: Vector database not found at {DB_FAISS_PATH}.")
        return
    db = FAISS.load_local(DB_FAISS_PATH, embedding_model, allow_dangerous_deserialization=True)

    # Step 3: Build RAG chain
    prompt = ChatPromptTemplate.from_template(DERMATOLOGY_SYSTEM_PROMPT)
    combine_docs_chain = create_stuff_documents_chain(llm, prompt)
    retriever = db.as_retriever(search_kwargs={'k': 3})
    rag_chain = create_retrieval_chain(retriever, combine_docs_chain)

    # Step 4: CLI Interaction
    print("\n--- PHMDS Dermatology Decision Support (CLI) ---")
    print("Type 'exit' to quit.")
    
    while True:
        user_query = input("\nEnter clinical observations or query: ")
        if user_query.lower() in ['exit', 'quit']:
            break
        
        print("\nAnalyzing clinical context...")
        response = rag_chain.invoke({'input': user_query})
        
        print("\nRESULT:\n", response["answer"])
        
        print("\nSOURCE DOCUMENTS:")
        unique_sources = set()
        for doc in response["context"]:
            source = doc.metadata.get('filename', doc.metadata.get('source', 'Unknown Source'))
            unique_sources.add(source)
            print(f"- {source}")

if __name__ == "__main__":
    main()
