# PRD: EduGen AI - AI-Powered Education for Rural India

## 1. Project Overview
**EduGen AI** is an innovative educational platform designed to bridge the gap for rural students in India. By leveraging NCERT textbooks and AI, it provides personalized, voice-enabled learning experiences in local languages.

## 2. Core Features

### 2.1 NCERT RAG Pipeline
- **Description:** Ingests standard school PDFs and turns them into a searchable vector database.
- **Goal:** Provide accurate, context-aware answers to student queries based on school curriculum.
- **Tech:** LangChain, FAISS.

### 2.2 Adaptive Quiz Engine
- **Description:** Generates 5-10 questions per lesson.
- **Logic:** 
  - If a student fails to answer correctly, the system identifies "Knowledge Gaps".
  - Automatically creates a custom sub-lesson targeting those specific gaps.
- **Tech:** LangGraph for stateful multi-step reasoning.

### 2.3 Career DNA Report
- **Description:** Analyzes student performance after 5 lessons.
- **Output:** A personalized report suggesting future career paths (e.g., Civil Engineering for strong spatial reasoning).
- **Tech:** LLM-based analysis of quiz performance data.

### 2.4 Voice Teacher
- **Description:** A voice-based chat interface.
- **Languages:** Hindi, Bengali, and other local languages.
- **Integrations:** Bhashini API for STT (Speech-to-Text) and TTS (Text-to-Speech).

## 3. Tech Stack
- **Frontend:** React + Tailwind CSS (Vite)
- **Backend:** FastAPI + LangChain + LangGraph
- **Database:** FAISS (Vector) + Firebase (User data & progress)
- **AI Models:** Gemini 1.5 Pro (Brain), Bhashini (Voice)

## 4. 48-Hour MVP Roadmap

### Phase 1: Foundation (Hours 0-12)
- [ ] Set up project structure (Frontend/Backend).
- [ ] Initialize FastAPI and React projects.
- [ ] Implement PDF ingestion and FAISS vector store creation.
- [ ] Basic "Ask Gemini" chat UI.

### Phase 2: Intelligence (Hours 12-24)
- [ ] Integrate LangChain for RAG.
- [ ] Develop Adaptive Quiz Engine logic using LangGraph.
- [ ] Implement basic performance tracking in Firebase.

### Phase 3: Personalization & Voice (Hours 24-36)
- [ ] Implement Career DNA Report generation.
- [ ] Integrate Bhashini API for Voice Teacher.
- [ ] Refine UI/UX for rural accessibility (large buttons, intuitive icons).

### Phase 4: Polish & Demo Prep (Hours 36-48)
- [ ] Bug fixes and performance optimization.
- [ ] Create demo-ready NCERT content (e.g., Science/Math for Grade 10).
- [ ] Prepare pitch materials and walkthrough video.
