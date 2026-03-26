# EduGen AI — RAG-powered Educational Assistant 🎓

EduGen AI is an AI-powered educational platform designed specifically for Indian school students, particularly in rural areas. It uses Retrieval-Augmented Generation (RAG) to provide grounded answers from NCERT textbooks and features a "Career DNA" analyzer to help students discover their future paths.

## ✨ Features

- **RAG Chat:** Ask questions and get answers directly from NCERT textbooks.
- **Adaptive Quiz Engine:** Generate personalized MCQs on any topic to test your knowledge.
- **Career DNA Report:** AI-powered career recommendations based on your learning performance and interests.
- **Hindi Language Support:** Full support for Hindi to help students in rural India.
- **Real-time Progress Dashboard:** Track your XP, streaks, and quiz history.

## 🛠️ Database Setup (Supabase)

Run this SQL in your Supabase SQL Editor to create the required tables:

```sql
-- Progress Table
create table progress (
  id uuid default gen_random_uuid() primary key,
  user_id text not null,
  topic text not null,
  score int not null,
  total int not null,
  xp_earned int not null,
  created_at timestamp with time zone default now()
);

-- Career Reports Table
create table career_reports (
  id uuid default gen_random_uuid() primary key,
  user_id text not null,
  report jsonb,
  created_at timestamp with time zone default now()
);
```

## 🛠️ Tech Stack

- **LLM:** Groq (llama-3.3-70b-versatile)
- **Vector Database:** FAISS
- **Embeddings:** HuggingFace (all-MiniLM-L6-v2)
- **Backend:** FastAPI (Python)
- **Frontend:** React + Vite + Tailwind CSS
- **Database:** Supabase (PostgreSQL)
- **Auth:** Google OAuth via Supabase

## 🚀 Setup Instructions

### 1. Clone the repository
```bash
git clone https://github.com/your-repo/my-edugen-ai.git
cd my-edugen-ai
```

### 2. Environment Variables
Create a `.env` file in the root and add your keys:
```env
GROQ_API_KEY=your_groq_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Backend Setup
```bash
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
```

### 4. Ingest NCERT Content
Place your NCERT PDF files in `data/ncert_pdfs/` and run:
```bash
python ingest.py
```
Or use the API: `POST /api/ingest`

### 5. Frontend Setup
```bash
cd ../frontend
npm install
npm run dev
```

### 6. Run Backend
```bash
cd ../backend
uvicorn main:app --reload
```

## 📸 Screenshots
(Add screenshots here)

## 📄 License
MIT License
