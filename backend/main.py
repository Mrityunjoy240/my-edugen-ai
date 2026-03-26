"""
EduGen AI — FastAPI Backend Server
BackendCoder Agent | Groq (llama-3.3-70b-versatile) + HuggingFace Embeddings + FAISS

Uses LCEL (LangChain Expression Language) via langchain_core to avoid
conflicts with the 'langchain' Antigravity SDK package in this environment.
"""

import os
import logging
from contextlib import asynccontextmanager
from typing import Any, List, Dict, Optional
import json
from datetime import datetime, timedelta

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain_core.runnables import RunnablePassthrough, RunnableParallel
from supabase import create_client, Client
from langdetect import detect, DetectorFactory
from quiz_engine import AdaptiveQuizEngine

# Ensure consistent language detection
DetectorFactory.seed = 0

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("edugen-backend")

VECTOR_DB_PATH = "storage/faiss_index"
EMBEDDING_MODEL = "all-MiniLM-L6-v2"
GROQ_MODEL = "llama-3.3-70b-versatile"
RETRIEVAL_TOP_K = 4

# ---------------------------------------------------------------------------
# Globals — loaded once at startup
# ---------------------------------------------------------------------------

vector_store: Any | None = None
rag_chain: Any | None = None
quiz_engine: Optional[AdaptiveQuizEngine] = None
llm: Any | None = None
prompt: Any | None = None
supabase: Optional[Client] = None

def build_rag_chain():
    """Build or rebuild the RAG chain using current vector_store and llm."""
    global rag_chain, vector_store, llm, prompt
    
    if vector_store is None or llm is None:
        logger.error("Cannot build RAG chain: vector_store or llm is None")
        return

    # LCEL prompt — {context} is filled by the retriever, {question} by user input
    prompt = ChatPromptTemplate.from_messages([
        (
            "system",
            "You are EduGen AI, a helpful and friendly AI teacher for Indian school students.\n"
            "Use ONLY the following NCERT textbook context to answer the student's question.\n"
            "If the answer is not covered in the context, say exactly: "
            "'I don't have information on that topic in the current study material.'\n\n"
            "Context:\n{context}",
        ),
        ("human", "{question}"),
    ])

    retriever = vector_store.as_retriever(
        search_type="similarity",
        search_kwargs={"k": RETRIEVAL_TOP_K},
    )

    def format_docs(docs):
        return "\n\n".join(d.page_content for d in docs)

    # LCEL chain: retrieve → format → prompt → LLM → parse
    rag_chain = (
        RunnableParallel(
            context=retriever | format_docs,
            question=RunnablePassthrough(),
            source_documents=retriever,
        )
        | {
            "answer": prompt | llm | StrOutputParser(),
            "source_documents": lambda x: x["source_documents"],
        }
    )
    logger.info("✅ RAG chain built/rebuilt.")

# ---------------------------------------------------------------------------
# Startup / Shutdown
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load FAISS index and build the RAG chain on startup."""
    global vector_store, rag_chain, llm

    groq_key = os.getenv("GROQ_API_KEY")
    if not groq_key:
        logger.error("GROQ_API_KEY not set in .env — /api/chat will fail.")

    if not os.path.exists(VECTOR_DB_PATH):
        logger.error(
            f"FAISS index not found at '{VECTOR_DB_PATH}'. "
            "Run backend/ingest.py to generate it first."
        )
    else:
        try:
            logger.info(f"Loading HuggingFace embeddings: {EMBEDDING_MODEL}")
            embeddings = HuggingFaceEmbeddings(model_name=EMBEDDING_MODEL)

            logger.info(f"Loading FAISS index from: {VECTOR_DB_PATH}")
            vector_store = FAISS.load_local(
                VECTOR_DB_PATH,
                embeddings,
                allow_dangerous_deserialization=True,
            )

            logger.info(f"Initialising ChatGroq: {GROQ_MODEL}")
            llm = ChatGroq(
                model=GROQ_MODEL,
                temperature=0.3,
                max_tokens=1024,
                api_key=groq_key,
            )

            # Build the RAG chain
            build_rag_chain()

            # Initialize Adaptive Quiz Engine
            globals()['quiz_engine'] = AdaptiveQuizEngine(llm, vector_store)
            logger.info("✅ Adaptive Quiz Engine ready.")

            # --- Supabase Initialization ---
            supabase_url = os.getenv("SUPABASE_URL")
            supabase_key = os.getenv("SUPABASE_ANON_KEY")
            
            if supabase_url and supabase_key:
                logger.info("Initializing Supabase client...")
                globals()['supabase'] = create_client(supabase_url, supabase_key)
                logger.info("✅ Supabase client ready.")
            else:
                logger.warning("SUPABASE_URL or SUPABASE_ANON_KEY not set — user persistence disabled.")

        except Exception as exc:
            logger.error(f"Failed to initialise RAG chain: {exc}", exc_info=True)

    yield  # Server runs here

    logger.info("Shutting down EduGen AI backend.")


# ---------------------------------------------------------------------------
# FastAPI App
# ---------------------------------------------------------------------------

app = FastAPI(
    title="EduGen AI — Backend API",
    description="RAG-powered educational assistant for Indian school students.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],        # Tighten to frontend URL in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Request / Response Schemas
# ---------------------------------------------------------------------------

class ChatRequest(BaseModel):
    question: str
    language: Optional[str] = "english"

class SourceDocument(BaseModel):
    page_content: str
    source: str
    page: int | None = None

class ChatResponse(BaseModel):
    answer: str
    sources: List[SourceDocument]

# --- Quiz Schemas ---

class QuizRequest(BaseModel):
    topic: str
    num_questions: int = 5
    language: Optional[str] = "english"

class QuizQuestion(BaseModel):
    question: str
    options: List[str]
    correct_answer: str
    explanation: str

class QuizSubmission(BaseModel):
    questions: List[QuizQuestion]
    answers: Dict[str, str]

class SubmissionResult(BaseModel):
    question: str
    your_answer: str
    correct_answer: str
    explanation: str
    is_correct: bool

class QuizReport(BaseModel):
    score: int
    total: int
    percentage: float
    results: List[SubmissionResult]

# --- Adaptive Quiz Schemas ---

class AdaptiveQuizSubmission(BaseModel):
    topic: str
    questions: List[QuizQuestion]
    answers: Dict[str, str]
    language: Optional[str] = "english"

class AdaptiveQuizReport(BaseModel):
    score: int
    total: int
    percentage: float
    results: List[SubmissionResult]
    knowledge_gaps: List[str]
    remedial_content: Optional[str]

# --- Voice Schemas ---

class VoiceRequest(BaseModel):
    audio_b64: str
    language: str
    action: str  # "stt" or "tts" or "chat"

# --- User Progress Schemas ---

class ProgressSaveRequest(BaseModel):
    user_id: str
    topic: str
    score: int
    total: int
    xp_earned: int

class ProgressRecord(BaseModel):
    topic: str
    score: int
    total: int
    xp_earned: int
    created_at: str

class UserProgressResponse(BaseModel):
    total_xp: int
    streak: int
    history: List[ProgressRecord]

# --- Career DNA Schemas ---

class CareerAnalyzeRequest(BaseModel):
    user_id: str
    interests: List[str]

class CareerPath(BaseModel):
    title: str
    description: str
    why_match: str
    required_skills: List[str]
    top_colleges: List[str]
    salary_range: str

class CareerReportResponse(BaseModel):
    user_id: str
    career_paths: List[CareerPath]

# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.get("/health", tags=["System"])
async def health_check():
    """Liveness check — also reports vector store and API key status."""
    chunk_count = 0
    if vector_store:
        try:
            chunk_count = vector_store.index.ntotal
        except:
            pass
            
    return {
        "status": "ok",
        "groq_key_set": bool(os.getenv("GROQ_API_KEY")),
        "index_loaded": rag_chain is not None,
        "chunk_count": chunk_count,
        "model": GROQ_MODEL,
    }


@app.post("/api/ingest", tags=["System"])
async def trigger_ingest():
    """
    Triggers the PDF ingestion process.
    Rebuilds the FAISS index from all PDFs in data/ncert_pdfs/.
    """
    from ingest import ingest_pdfs
    try:
        logger.info("Triggering ingestion via API...")
        ingest_pdfs()
        
        # Reload the vector store and rebuild chain after ingestion
        global vector_store
        embeddings = HuggingFaceEmbeddings(model_name=EMBEDDING_MODEL)
        vector_store = FAISS.load_local(
            VECTOR_DB_PATH,
            embeddings,
            allow_dangerous_deserialization=True,
        )
        
        build_rag_chain()
        
        return {"status": "success", "message": f"Ingestion complete. {vector_store.index.ntotal} chunks indexed."}
    except Exception as exc:
        logger.error(f"Ingestion failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/chat", response_model=ChatResponse, tags=["Chat"])
async def chat(request: ChatRequest):
    """
    RAG-powered Q&A endpoint.
    Retrieves relevant NCERT chunks, then generates an answer via Groq.

    Request:  { "question": "What is the pH scale?" }
    Response: { "answer": "...", "sources": [{...}] }
    """
    if not os.getenv("GROQ_API_KEY"):
        logger.error("GROQ_API_KEY is missing.")
        raise HTTPException(status_code=500, detail="Server config error: GROQ_API_KEY not set.")

    if rag_chain is None:
        logger.error("RAG chain not initialised.")
        raise HTTPException(
            status_code=500,
            detail="Vector store not loaded. Ensure 'storage/faiss_index' exists.",
        )

    question = request.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    logger.info(f"📥 Question: {question!r}")

    # Detect language
    is_hindi = False
    try:
        lang = detect(question)
        if lang == 'hi':
            is_hindi = True
    except:
        pass
    
    # Override with manual preference if provided
    if request.language == "hindi":
        is_hindi = True

    try:
        # Update prompt instructions if Hindi detected
        prompt_instruction = ""
        if is_hindi:
            prompt_instruction = "\n\nIMPORTANT: The student asked in Hindi. Please respond in simple, clear Hindi language (Devanagari script)."
            
        modified_question = question + prompt_instruction
        result = rag_chain.invoke(modified_question)
    except Exception as exc:
        logger.error(f"RAG chain error: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to generate answer: {str(exc)}")

    answer: str = result.get("answer", "").strip()
    raw_docs = result.get("source_documents", [])

    # Deduplicate and format sources
    sources: List[SourceDocument] = []
    seen = set()
    for doc in raw_docs:
        meta = doc.metadata or {}
        src = meta.get("source", "unknown")
        page = meta.get("page", None)
        key = (src, page)
        if key not in seen:
            seen.add(key)
            sources.append(
                SourceDocument(
                    page_content=doc.page_content[:300].strip(),
                    source=os.path.basename(src),
                    page=page,
                )
            )

    logger.info(f"📤 Answer ready | sources: {len(sources)}")

    return ChatResponse(answer=answer, sources=sources)


@app.post("/api/quiz/generate", response_model=List[QuizQuestion], tags=["Quiz"])
async def generate_quiz(request: QuizRequest):
    """
    Generates MCQs based on NCERT content for a given topic.
    Uses AdaptiveQuizEngine (LangGraph) for better content alignment.
    """
    if not os.getenv("GROQ_API_KEY"):
        raise HTTPException(status_code=500, detail="GROQ_API_KEY not set.")
    
    if quiz_engine is None:
        raise HTTPException(status_code=500, detail="Adaptive Quiz Engine not initialised.")

    logger.info(f"Generating quiz for topic: {request.topic}")

    try:
        # Use LangGraph engine for generation
        quiz_data = await quiz_engine.generate_initial_quiz(
            topic=request.topic,
            num_q=request.num_questions,
            language=request.language
        )
        return quiz_data

    except Exception as exc:
        logger.error(f"Quiz generation failed: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to generate quiz: {str(exc)}")


@app.post("/api/quiz/submit", response_model=QuizReport, tags=["Quiz"])
async def submit_quiz(submission: QuizSubmission):
    """
    Grades a quiz submission and returns a detailed report.
    """
    results = []
    score = 0
    total = len(submission.questions)

    for i, q in enumerate(submission.questions):
        user_answer = submission.answers.get(str(i), "").strip()
        is_correct = user_answer.lower() == q.correct_answer.lower()
        
        if is_correct:
            score += 1
            
        results.append(SubmissionResult(
            question=q.question,
            your_answer=user_answer,
            correct_answer=q.correct_answer,
            explanation=q.explanation,
            is_correct=is_correct
        ))

    percentage = (score / total * 100) if total > 0 else 0
    
    return QuizReport(
        score=score,
        total=total,
        percentage=round(percentage, 2),
        results=results
    )


@app.post("/api/quiz/submit-adaptive", response_model=AdaptiveQuizReport, tags=["Quiz"])
async def submit_adaptive_quiz(submission: AdaptiveQuizSubmission):
    """
    Grades quiz via LangGraph and returns identified knowledge gaps + remedial content.
    """
    if quiz_engine is None:
        raise HTTPException(status_code=500, detail="Adaptive Quiz Engine not initialised.")
        
    try:
        # Pass to LangGraph engine
        report_data = await quiz_engine.process_submission(
            questions=[q.model_dump() for q in submission.questions],
            answers=submission.answers,
            language=submission.language,
            topic=submission.topic
        )
        
        total = len(submission.questions)
        percentage = (report_data["score"] / total * 100) if total > 0 else 0
        
        return AdaptiveQuizReport(
            score=report_data["score"],
            total=total,
            percentage=round(percentage, 2),
            results=[SubmissionResult(**r) for r in report_data["results"]],
            knowledge_gaps=report_data["knowledge_gaps"],
            remedial_content=report_data["remedial_content"]
        )
    except Exception as exc:
        logger.error(f"Adaptive grading failed: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/voice/process", tags=["Voice"])
async def process_voice(request: VoiceRequest):
    """
    Placeholder for Bhashini API integration.
    Handles STT (Speech-to-Text) and TTS (Text-to-Speech).
    """
    # TODO: Integrate with actual Bhashini API keys from Bhashini portal
    # For now, it returns a simulated response
    
    if request.action == "stt":
        return {"text": "What is the capital of India?", "language": request.language}
    elif request.action == "tts":
        # In a real app, this would return an audio URL or base64
        return {"audio_url": "https://example.com/audio.mp3", "status": "simulated"}
    else:
        return {"message": "Action not supported in MVP simulated mode."}


# --- User & Progress Endpoints ---

@app.post("/api/user/save-progress", tags=["User"])
async def save_progress(req: ProgressSaveRequest):
    """
    Saves quiz progress to Supabase 'progress' table.
    """
    if supabase is None:
        return {"saved": False, "reason": "Supabase not initialised"}

    try:
        data = {
            "user_id": req.user_id,
            "topic": req.topic,
            "score": req.score,
            "total": req.total,
            "xp_earned": req.xp_earned
        }
        res = supabase.table("progress").insert(data).execute()
        return {"saved": True}
    except Exception as exc:
        logger.error(f"Failed to save progress: {exc}")
        raise HTTPException(status_code=500, detail="Persistence failure")


@app.get("/api/user/progress/{user_id}", response_model=UserProgressResponse, tags=["User"])
async def get_user_progress(user_id: str):
    """
    Fetches user's total XP, history, and calculates current streak.
    """
    if supabase is None:
        raise HTTPException(status_code=500, detail="Persistence disabled")

    try:
        # Fetch history ordered by time
        res = supabase.table("progress")\
            .select("*")\
            .eq("user_id", user_id)\
            .order("created_at", desc=True)\
            .execute()
        
        rows = res.data or []
        history = [
            ProgressRecord(
                topic=r.get("topic", ""),
                score=r.get("score", 0),
                total=r.get("total", 0),
                xp_earned=r.get("xp_earned", 0),
                created_at=r.get("created_at", "")
            ) for r in rows
        ]

        total_xp = sum(r.get("xp_earned", 0) for r in rows)

        # Simple Streak Logic: Consecutive days with at least one record
        streak = 0
        if rows:
            unique_days = sorted({
                datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")).date() 
                for r in rows
            }, reverse=True)
            
            today = datetime.now().date()
            current = today
            
            # If they haven't learned today, check if they learned yesterday to maintain streak
            first_day = unique_days[0]
            if first_day == today or first_day == today - timedelta(days=1):
                streak = 1
                for i in range(len(unique_days) - 1):
                    if (unique_days[i] - unique_days[i+1]).days == 1:
                        streak += 1
                    else:
                        break
            else:
                streak = 0

        return UserProgressResponse(
            total_xp=total_xp,
            streak=streak,
            history=history
        )

    except Exception as exc:
        logger.error(f"Failed to fetch progress: {exc}")
        raise HTTPException(status_code=500, detail="Data fetch failure")


# --- Career DNA Endpoints ---

@app.post("/api/career/analyze", tags=["Career"])
async def analyze_career(req: CareerAnalyzeRequest):
    """
    Analyzes student learning data and interests to recommend 3 career paths.
    """
    if supabase is None or llm is None:
        raise HTTPException(status_code=500, detail="Career analysis service unavailable")

    try:
        # 1. Fetch user progress
        progress_res = await get_user_progress(req.user_id)
        
        # 2. Prepare context for LLM
        history_summary = []
        for h in progress_res.history[:10]:
            history_summary.append(f"Topic: {h.topic}, Score: {h.score}/{h.total}")
        
        user_data = {
            "interests": req.interests,
            "total_xp": progress_res.total_xp,
            "recent_performance": history_summary
        }

        # 3. Prompt Groq
        career_prompt = (
            f"Based on this student's performance data and interests: {json.dumps(user_data)}\n"
            "Recommend 3 specific career paths suitable for this student. "
            "For each career path provide:\n"
            "- title: a short title\n"
            "- description: 2-3 sentences about the career\n"
            "- why_match: why it matches this specific student's data\n"
            "- required_skills: list of 4-5 key skills\n"
            "- top_colleges: 3 top colleges in India for this path\n"
            "- salary_range: expected starting salary range in India (e.g., '₹8 - ₹15 LPA')\n\n"
            "Return the output ONLY as a valid JSON object with a key 'career_paths' containing a list of 3 objects with the keys above. "
            "DO NOT include any conversational text."
        )

        response = await llm.ainvoke(career_prompt)
        raw_content = response.content.strip()

        # Clean JSON if LLM added backticks
        if raw_content.startswith("```json"):
            raw_content = raw_content[7:-3].strip()
        elif raw_content.startswith("```"):
            raw_content = raw_content[3:-3].strip()

        career_data = json.loads(raw_content)

        # 4. Save report to Supabase
        report_record = {
            "user_id": req.user_id,
            "report": career_data
        }
        supabase.table("career_reports").insert(report_record).execute()

        return {"user_id": req.user_id, "career_paths": career_data["career_paths"]}

    except Exception as exc:
        logger.error(f"Career analysis failed: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to analyze career: {str(exc)}")


@app.get("/api/career/report/{user_id}", tags=["Career"])
async def get_career_report(user_id: str):
    """
    Fetches the latest career report for a user.
    """
    if supabase is None:
        raise HTTPException(status_code=500, detail="Persistence disabled")

    try:
        res = supabase.table("career_reports")\
            .select("*")\
            .eq("user_id", user_id)\
            .order("created_at", desc=True)\
            .limit(1)\
            .execute()
        
        if not res.data:
            raise HTTPException(status_code=404, detail="No career report found for this user")
            
        report_data = res.data[0]["report"]
        return {"user_id": user_id, "career_paths": report_data["career_paths"]}

    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"Failed to fetch career report: {exc}")
        raise HTTPException(status_code=500, detail="Data fetch failure")
