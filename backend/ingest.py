import os
import glob
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings
from dotenv import load_dotenv

load_dotenv()

# Configuration
DATA_DIR = "data/ncert_pdfs"
VECTOR_DB_PATH = "storage/faiss_index"

def ingest_pdfs():
    # 1. Load PDFs
    pdf_files = glob.glob(os.path.join(DATA_DIR, "*.pdf"))
    if not pdf_files:
        print("No PDF files found in", DATA_DIR)
        return

    documents = []
    for pdf_path in pdf_files:
        print(f"Loading {pdf_path}...")
        loader = PyPDFLoader(pdf_path)
        documents.extend(loader.load())

    # 2. Split Text
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=100,
        separators=["\n\n", "\n", ".", " ", ""]
    )
    chunks = text_splitter.split_documents(documents)
    print(f"Created {len(chunks)} chunks from {len(pdf_files)} files.")

    # 3. Create Embeddings & Store in FAISS
    # Using HuggingFace for speed and compatibility with Groq setup
    print("Creating vector store with HuggingFace embeddings...")
    embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
    
    vector_db = FAISS.from_documents(chunks, embeddings)
    
    # 4. Save locally
    # Ensure storage dir exists
    if not os.path.exists("storage"):
        os.makedirs("storage")
        
    vector_db.save_local(VECTOR_DB_PATH)
    print(f"Vector store saved to {VECTOR_DB_PATH}")

if __name__ == "__main__":
    if not os.path.exists(".env"):
        print("Warning: .env file not found. Ensure GROQ_API_KEY is set.")
    
    # Create backend dir if it doesn't exist
    if not os.path.exists("backend"):
        os.makedirs("backend")
        
    ingest_pdfs()
