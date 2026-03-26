import os
import json
from typing import List, Dict, TypedDict, Annotated, Optional
from operator import add

from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.messages import BaseMessage, HumanMessage
from langgraph.graph import StateGraph, END
from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings

# --- State Definition ---

class QuizState(TypedDict):
    topic: str
    num_questions: int
    language: str
    questions: List[Dict]
    answers: Dict[str, str]
    score: int
    results: List[Dict]
    knowledge_gaps: List[str]
    remedial_content: Optional[str]
    vector_store: Optional[any]
    llm: Optional[any]

# --- Nodes ---

def generate_quiz_node(state: QuizState):
    """Generates initial MCQs based on the topic and NCERT context."""
    llm = state["llm"]
    vector_store = state["vector_store"]
    topic = state["topic"]
    num_q = state["num_questions"]
    lang = state["language"]

    # 1. Fetch relevant context
    docs = vector_store.similarity_search(topic, k=3)
    context = "\n\n".join(d.page_content for d in docs)

    # 2. Prompt for Quiz
    lang_instruction = "Respond in simple English."
    if lang == "hindi":
        lang_instruction = "IMPORTANT: Generate the question, options, and explanation in simple Hindi (Devanagari script)."

    prompt = (
        f"You are an expert teacher assistant. Content:\n{context}\n\n"
        f"Task: Generate {num_q} multiple choice questions (MCQs) from this content. "
        f"{lang_instruction} "
        "Each question must have exactly 4 options (A, B, C, and D) and one correct answer. "
        "Return the output ONLY as a valid JSON array of objects with these keys: "
        "'question', 'options' (a list of 4 strings), 'correct_answer' (the string value from options), 'explanation'.\n"
        "DO NOT include any conversational text."
    )
    
    response = llm.invoke(prompt)
    raw_content = response.content.strip()
    
    # Clean JSON
    if raw_content.startswith("```json"): raw_content = raw_content[7:-3].strip()
    elif raw_content.startswith("```"): raw_content = raw_content[3:-3].strip()
    
    questions = json.loads(raw_content)
    return {"questions": questions}

def grade_quiz_node(state: QuizState):
    """Grades the student's submission."""
    questions = state["questions"]
    answers = state["answers"]
    
    results = []
    score = 0
    
    for i, q in enumerate(questions):
        user_answer = answers.get(str(i), "").strip()
        is_correct = user_answer.lower() == q["correct_answer"].lower()
        if is_correct: score += 1
        
        results.append({
            "question": q["question"],
            "your_answer": user_answer,
            "correct_answer": q["correct_answer"],
            "explanation": q["explanation"],
            "is_correct": is_correct
        })
        
    return {"score": score, "results": results}

def analyze_gaps_node(state: QuizState):
    """Identifies topics the student struggled with."""
    results = state["results"]
    llm = state["llm"]
    
    # Filter incorrect answers
    incorrect_ones = [r for r in results if not r["is_correct"]]
    
    if not incorrect_ones:
        return {"knowledge_gaps": [], "remedial_content": None}
        
    # Ask LLM to identify the common concept gap
    gap_prompt = (
        "Based on these questions that the student answered INCORRECTLY, "
        "identify the core concepts or sub-topics they are missing. "
        f"Incorrect Questions: {json.dumps(incorrect_ones)}\n\n"
        "Return a simple comma-separated list of 1-3 sub-topic names."
    )
    
    response = llm.invoke(gap_prompt)
    gaps = [g.strip() for g in response.content.split(",")]
    return {"knowledge_gaps": gaps}

def generate_remedy_node(state: QuizState):
    """Generates a 'Bridge Lesson' for identified gaps."""
    gaps = state["knowledge_gaps"]
    if not gaps:
        return {"remedial_content": None}
        
    llm = state["llm"]
    vector_store = state["vector_store"]
    lang = state["language"]
    
    # Fetch context for the gaps
    gap_query = " ".join(gaps)
    docs = vector_store.similarity_search(gap_query, k=2)
    context = "\n\n".join(d.page_content for d in docs)
    
    lang_instruction = "in simple English"
    if lang == "hindi":
        lang_instruction = "in simple, encouraging Hindi (Devanagari)"

    remedy_prompt = (
        f"The student is struggling with these concepts: {', '.join(gaps)}.\n"
        f"Based on this context:\n{context}\n\n"
        f"Task: Write a very simple, 2-paragraph 'Bridge Lesson' {lang_instruction} that explains "
        "these concepts clearly to a student. Use analogies and keep it friendly."
    )
    
    response = llm.invoke(remedy_prompt)
    return {"remedial_content": response.content.strip()}

# --- Graph Assembly ---

def create_quiz_workflow():
    workflow = StateGraph(QuizState)
    
    # Add Nodes
    workflow.add_node("generate_quiz", generate_quiz_node)
    workflow.add_node("grade_quiz", grade_quiz_node)
    workflow.add_node("analyze_gaps", analyze_gaps_node)
    workflow.add_node("generate_remedy", generate_remedy_node)
    
    # Set Entry Point
    workflow.set_entry_point("generate_quiz")
    
    # Logic Flow
    # Note: In a real app, generate_quiz would be called first, 
    # then grade_quiz after user input. Here we define the full potential path.
    workflow.add_edge("generate_quiz", END) # Return to user for answers
    
    # This part of the graph is triggered ON SUBMISSION
    workflow.add_edge("grade_quiz", "analyze_gaps")
    workflow.add_edge("analyze_gaps", "generate_remedy")
    workflow.add_edge("generate_remedy", END)
    
    return workflow.compile()

# --- Helper for main.py ---

class AdaptiveQuizEngine:
    def __init__(self, llm, vector_store):
        self.llm = llm
        self.vector_store = vector_store
        self.app = create_quiz_workflow()
        
    async def generate_initial_quiz(self, topic: str, num_q: int, language: str):
        initial_state = {
            "topic": topic,
            "num_questions": num_q,
            "language": language,
            "llm": self.llm,
            "vector_store": self.vector_store,
            "questions": [],
            "answers": {},
            "results": [],
            "knowledge_gaps": [],
            "remedial_content": None
        }
        # Run only up to generation
        result = self.app.invoke(initial_state)
        return result["questions"]
        
    async def process_submission(self, questions, answers, language, topic):
        submission_state = {
            "questions": questions,
            "answers": answers,
            "language": language,
            "topic": topic,
            "llm": self.llm,
            "vector_store": self.vector_store,
            "results": [],
            "knowledge_gaps": [],
            "remedial_content": None
        }
        # Run from grading node
        # Since StateGraph usually starts from entry, we can invoke with a different start
        # but for simplicity in this MVP, we'll just call the node functions or re-run logic
        # Here we'll manually execute the sub-graph logic
        
        graded = grade_quiz_node(submission_state)
        submission_state.update(graded)
        
        gaps = analyze_gaps_node(submission_state)
        submission_state.update(gaps)
        
        remedy = generate_remedy_node(submission_state)
        submission_state.update(remedy)
        
        return {
            "score": submission_state["score"],
            "results": submission_state["results"],
            "knowledge_gaps": submission_state["knowledge_gaps"],
            "remedial_content": submission_state["remedial_content"]
        }
