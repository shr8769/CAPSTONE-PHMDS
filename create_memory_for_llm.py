from langchain_community.document_loaders import PyPDFLoader, DirectoryLoader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
import os

from dotenv import load_dotenv
load_dotenv()

# Step 1: Load raw PDF(s)
DATA_PATH = "data/"

def load_pdf_files(data):
    loader = DirectoryLoader(data,
                             glob='*.pdf',
                             loader_cls=PyPDFLoader)
    
    documents = loader.load()
    return documents

# Step 2: Create Medical-Aware Chunks
def create_chunks(extracted_data):
    """
    Improved chunking strategy for medical documents.
    Uses separators that respect paragraph breaks and common section headers.
    """
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=700,
        chunk_overlap=100,
        separators=["\n\n", "\n", ".", " ", ""],
        add_start_index=True 
    )
    text_chunks = text_splitter.split_documents(extracted_data)
    
    for index, chunk in enumerate(text_chunks, start=1):
        if 'source' in chunk.metadata:
            path_name = os.path.basename(chunk.metadata['source'])
            chunk.metadata['filename'] = path_name
            chunk.metadata['document'] = path_name
        chunk.metadata['chunk_index'] = index
    return text_chunks

# Step 3: Create Vector Embeddings 
def get_embedding_model():
    embedding_model = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
    return embedding_model

if __name__ == "__main__":
    print(f"Loading documents from {DATA_PATH}...")
    documents = load_pdf_files(data=DATA_PATH)
    print(f"Loaded {len(documents)} pages.")

    print("Creating medical-aware chunks...")
    text_chunks = create_chunks(extracted_data=documents)
    print(f"Created {len(text_chunks)} chunks.")

    print("Initializing embedding model...")
    embedding_model = get_embedding_model()

    # Step 4: Store embeddings in FAISS
    DB_FAISS_PATH = "vectorstore/db_faiss"
    print(f"Building FAISS index at {DB_FAISS_PATH}...")
    db = FAISS.from_documents(text_chunks, embedding_model)
    db.save_local(DB_FAISS_PATH)
    print("Vector database built successfully.")