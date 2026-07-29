"""
Adaptive Quiz Generation & Progress Persistence Service for AI Study Companion.
Generates difficulty-tuned multiple choice & conceptual quizzes and tracks student learning progress.
"""

import os
import json
import sqlite3
import re
from typing import List, Dict, Any, Optional
from pathlib import Path
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
AI_MODEL = os.getenv("AI_MODEL", "gemini-flash-lite-latest")

DB_PATH = Path("data/progress.db")
DB_PATH.parent.mkdir(parents=True, exist_ok=True)


def _init_db():
    """Initializes SQLite database for quiz progress tracking."""
    conn = sqlite3.connect(str(DB_PATH))
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS quiz_attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            topic TEXT NOT NULL,
            difficulty TEXT NOT NULL,
            total_questions INTEGER NOT NULL,
            correct_answers INTEGER NOT NULL,
            score_percentage REAL NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS user_progress (
            topic TEXT PRIMARY KEY,
            total_quizzes INTEGER DEFAULT 0,
            average_score REAL DEFAULT 0.0,
            mastery_level TEXT DEFAULT 'Beginner',
            last_studied DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()


_init_db()


def generate_adaptive_quiz(
    topic: str,
    retrieved_chunks: List[Dict[str, Any]],
    difficulty: str = "medium",
    num_questions: int = 4
) -> Dict[str, Any]:
    """Generates an adaptive quiz with options, correct answer keys, and explanations based on context chunks."""
    
    context_text = "\n\n".join([c.get("text", "") for c in retrieved_chunks])
    
    prompt = f"""
You are an adaptive AI Exam Creator. Create a {num_questions}-question quiz on '{topic}' at '{difficulty}' difficulty using ONLY the study notes provided below.

### RETRIEVED NOTES CONTEXT:
{context_text}

### INSTRUCTIONS:
- Generate {num_questions} multiple-choice questions.
- Provide 4 options (A, B, C, D) for each question.
- Mark the correct option letter ("A", "B", "C", or "D").
- Provide a brief, encouraging explanation grounding the correct answer.
- Output MUST be strict JSON matching this schema:

{{
  "topic": "{topic}",
  "difficulty": "{difficulty}",
  "total_questions": {num_questions},
  "questions": [
    {{
      "id": 1,
      "question": "Clear question text?",
      "options": ["A. Option 1", "B. Option 2", "C. Option 3", "D. Option 4"],
      "correct_option": "A",
      "explanation": "Why A is correct based on notes."
    }}
  ]
}}
"""

    if not GEMINI_API_KEY:
        return {
            "topic": topic,
            "difficulty": difficulty,
            "total_questions": 2,
            "questions": [
                {
                    "id": 1,
                    "question": f"What is a primary concept of {topic}?",
                    "options": [
                        f"A. Fundamental principle of {topic}",
                        "B. Unrelated concept",
                        "C. Incorrect statement",
                        "D. None of the above"
                    ],
                    "correct_option": "A",
                    "explanation": f"A is correct based on the {topic} study notes."
                },
                {
                    "id": 2,
                    "question": f"Which metric best evaluates {topic}?",
                    "options": [
                        "A. Accuracy & Precision",
                        "B. Arbitrary guess",
                        "C. Unrelated metric",
                        "D. Random value"
                    ],
                    "correct_option": "A",
                    "explanation": "Accuracy and Precision measure model effectiveness."
                }
            ]
        }

    try:
        model = genai.GenerativeModel(AI_MODEL)
        response = model.generate_content(
            prompt,
            generation_config=genai.types.GenerationConfig(temperature=0.2)
        )
        raw_text = response.text.strip()
        cleaned_text = re.sub(r"^```json\s*", "", raw_text, flags=re.MULTILINE)
        cleaned_text = re.sub(r"^```\s*", "", cleaned_text, flags=re.MULTILINE)
        cleaned_text = re.sub(r"```$", "", cleaned_text, flags=re.MULTILINE).strip()
        
        return json.loads(cleaned_text)
    except Exception as exc:
        print(f"[Quiz Service] LLM generation warning: {exc}. Using structured quiz template.")
        return {
            "topic": topic,
            "difficulty": difficulty,
            "total_questions": 2,
            "questions": [
                {
                    "id": 1,
                    "question": f"What is a key learning objective of {topic}?",
                    "options": [
                        f"A. Core principle of {topic}",
                        "B. Out-of-scope concept",
                        "C. Invalid definition",
                        "D. None"
                    ],
                    "correct_option": "A",
                    "explanation": "Grounding in retrieved Qdrant chunks."
                }
            ]
        }


def save_quiz_attempt(topic: str, difficulty: str, total_q: int, correct_q: int) -> Dict[str, Any]:
    """Saves quiz result to SQLite and updates mastery level."""
    score_pct = round((correct_q / total_q) * 100, 1) if total_q > 0 else 0.0
    
    conn = sqlite3.connect(str(DB_PATH))
    cursor = conn.cursor()
    
    cursor.execute("""
        INSERT INTO quiz_attempts (topic, difficulty, total_questions, correct_answers, score_percentage)
        VALUES (?, ?, ?, ?, ?)
    """, (topic, difficulty, total_q, correct_q, score_pct))
    
    # Calculate average mastery
    cursor.execute("""
        SELECT COUNT(*), AVG(score_percentage) FROM quiz_attempts WHERE topic = ?
    """, (topic,))
    row = cursor.fetchone()
    total_quizzes = row[0] or 1
    avg_score = round(row[1] or score_pct, 1)
    
    if avg_score >= 85:
        mastery = "Master"
    elif avg_score >= 70:
        mastery = "Intermediate"
    else:
        mastery = "Beginner"
        
    cursor.execute("""
        INSERT INTO user_progress (topic, total_quizzes, average_score, mastery_level, last_studied)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(topic) DO UPDATE SET
            total_quizzes = excluded.total_quizzes,
            average_score = excluded.average_score,
            mastery_level = excluded.mastery_level,
            last_studied = CURRENT_TIMESTAMP
    """, (topic, total_quizzes, avg_score, mastery))
    
    conn.commit()
    conn.close()
    
    return {
        "topic": topic,
        "score_percentage": score_pct,
        "total_quizzes_taken": total_quizzes,
        "average_score": avg_score,
        "mastery_level": mastery
    }


def get_student_progress() -> List[Dict[str, Any]]:
    """Retrieves all student progress and mastery stats."""
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    cursor.execute("SELECT * FROM user_progress ORDER BY last_studied DESC")
    rows = cursor.fetchall()
    conn.close()
    
    return [dict(r) for r in rows]
