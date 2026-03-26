# Architecture: EduGen AI

## 1. System Overview
EduGen AI follows a modern AI-ready architecture with a decoupled Frontend and Backend, utilizing agents for specialized tasks.

## 2. Folder Structure
```plaintext
my-edugen-ai/
├── frontend/          (React + Vite)
├── backend/           (FastAPI + Agents logic)
├── agents/            (Agent definition files .agent)
├── prd/               (prd.md and architecture.md)
├── data/ncert_pdfs/   (Store source PDFs here)
├── tasks/             (For GSD task tracking)
└── .env               (API Keys)
```

## 3. API Endpoints (FastAPI)

### 3.1 Ingestion & Knowledge
- `POST /api/ingest`: Trigger PDF processing and FAISS indexing.
- `POST /api/chat`: Main RAG-powered query endpoint.

### 3.2 Quiz & Adaptive Learning
- `GET /api/quiz/{lesson_id}`: Generate a new quiz.
- `POST /api/quiz/submit`: Submit answers and get gap analysis.
- `GET /api/lesson/gap-fix`: Fetch sub-lesson for identified gaps.

### 3.3 User & Career
- `GET /api/user/profile`: Fetch student progress.
- `GET /api/user/career-dna`: Generate and fetch Career DNA report.

### 3.4 Voice
- `POST /api/voice/stt`: Convert voice clip to text (Bhashini).
- `GET /api/voice/tts`: Convert response text to speech (Bhashini).

## 4. Database Schema

### 4.1 FAISS (Vector Store)
- **Indices:** `ncert_documents`
- **Metadata:** `source_pdf`, `page_number`, `topic`, `chapter`.

### 4.2 Firebase (NoSQL)
- **Collection: `users`**
  - `uid`, `name`, `language`, `grade`.
- **Collection: `progress`**
  - `user_id`, `lesson_id`, `quiz_scores[]`, `identified_gaps[]`.
- **Collection: `career_reports`**
  - `user_id`, `report_content`, `timestamp`.

## 5. Agent Team
1. **Architect:** System design and roadmap (Antigravity).
2. **Frontend:** React/Tailwind UI builder.
3. **Backend:** FastAPI/Database logic implementer.
4. **AgentBuilder:** Specializes in LangGraph workflow assembly.
5. **RAG:** Expert in NCERT document retrieval and grounding.
6. **Voice:** Specialist in Bhashini integration and local language nuances.

## 6. Logic Workflows

### 6.1 Adaptive Quiz Logic
```mermaid
graph TD
    A[Start Quiz] --> B[Generate 5-10 Questions]
    B --> C[Student Answers]
    C --> D{Pass Rate > 80%?}
    D -- Yes --> E[Next Lesson]
    D -- No --> F[Identify Gaps via LLM]
    F --> G[Generate Custom Sub-lesson]
    G --> H[Re-test Gaps]
    H --> E
```

### 6.2 Career DNA Logic
- Input: Last 5 lesson performances + quiz category breakdowns (Logic, Language, Memory, Creativity).
- Prompt: "Analyze the student's learning trajectory and strengths. Map to career clusters (STEM, Humanity, Arts). Suggest 3 careers and 1 path for each."
