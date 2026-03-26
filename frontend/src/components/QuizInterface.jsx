import React, { useState, useEffect } from 'react';

const GEN_URL = 'http://localhost:8000/api/quiz/generate';
const SUBMIT_URL = 'http://localhost:8000/api/quiz/submit-adaptive';

// -- Components --------------------------------------------------------------

const ProgressBar = ({ current, total }) => {
  const progress = (current / total) * 100;
  return (
    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
      <div 
        className="h-full bg-indigo-600 transition-all duration-500 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
};

const QuizInterface = ({ user, onQuizComplete, language = 'english' }) => {
  // State: 'setup' | 'quiz' | 'result'
  const [step, setStep] = useState('setup'); 
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Quiz data
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { "0": "Newton" }
  const [report, setReport] = useState(null);

  // Animations & UX
  const [feedback, setFeedback] = useState(null); // { type: 'correct' | 'wrong', xp: true }
  const [shake, setShake] = useState(false);

  // -- Actions ----------------------------------------------------------------

  const startQuiz = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(GEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, num_questions: 5, language })
      });
      if (!resp.ok) throw new Error('Failed to generate quiz. Try a different topic.');
      const data = await resp.json();
      if (!data || data.length === 0) throw new Error('No questions generated for this topic.');
      
      setQuestions(data);
      setCurrentIndex(0);
      setAnswers({});
      setStep('quiz');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOptionClick = (option) => {
    if (feedback) return; // Prevent double clicking

    const currentQ = questions[currentIndex];
    const isCorrect = option === currentQ.correct_answer;

    // Show feedback
    setFeedback({ type: isCorrect ? 'correct' : 'wrong', selected: option });
    if (!isCorrect) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }

    // Save answer
    const newAnswers = { ...answers, [currentIndex]: option };
    setAnswers(newAnswers);

    // Move next after delay
    setTimeout(() => {
      setFeedback(null);
      if (currentIndex < questions.length - 1) {
        setCurrentIndex(prev => prev + 1);
      } else {
        submitQuiz(newAnswers);
      }
    }, 1500);
  };

  const submitQuiz = async (finalAnswers) => {
    setLoading(true);
    try {
      const resp = await fetch(SUBMIT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, questions, answers: finalAnswers, language })
      });
      const result = await resp.json();
      setReport(result);
      setStep('result');

      // Sync with Supabase via backend if user is logged in
      if (user) {
        await saveToSupabase(result);
      }
    } catch (err) {
      console.error("Submission error", err);
      // Local fallback calculation if server fails
      const score = questions.reduce((acc, q, i) => acc + (finalAnswers[i] === q.correct_answer ? 1 : 0), 0);
      const res = {
          score,
          total: questions.length,
          percentage: (score / questions.length) * 100,
          results: questions.map((q, i) => ({
              question: q.question,
              your_answer: finalAnswers[i],
              correct_answer: q.correct_answer,
              explanation: q.explanation,
              is_correct: finalAnswers[i] === q.correct_answer
          }))
      };
      setReport(res);
      setStep('result');
      
      if (user) {
        await saveToSupabase(res);
      }
    } finally {
      setLoading(false);
    }
  };

  const saveToSupabase = async (res) => {
    try {
      await fetch('http://localhost:8000/api/user/save-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          topic: topic,
          score: res.score,
          total: res.total,
          xp_earned: res.score * 25 // 25 XP per correct answer
        })
      });
      if (onQuizComplete) onQuizComplete();
    } catch (err) {
      console.warn("Could not save progress to cloud", err);
    }
  };

  const reset = () => {
    setStep('setup');
    setTopic('');
    setQuestions([]);
    setReport(null);
    setError(null);
  };

  // -- Render Helpers ---------------------------------------------------------

  if (step === 'setup') {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-8">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center text-amber-600 shadow-inner">
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Adaptive Practice</h2>
            <p className="text-sm text-slate-500">Test your knowledge on any topic from your textbooks.</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Topic to practice</label>
            <input 
              type="text" 
              placeholder="e.g. Newton's First Law, Periodic Table..."
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-400 focus:border-transparent outline-none transition"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl flex items-center gap-2">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
              {error}
            </div>
          )}

          <button 
            onClick={startQuiz}
            disabled={loading || !topic}
            className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white font-bold rounded-xl shadow-lg shadow-indigo-100 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : "Generate Quiz"}
          </button>
        </div>
      </div>
    );
  }

  if (step === 'quiz') {
    const q = questions[currentIndex];
    return (
      <div className={`bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-8 relative transition-transform duration-100 ${shake ? 'animate-shake' : ''}`}>
        
        {/* XP Animation Overlay */}
        {feedback?.type === 'correct' && (
            <div className="absolute top-0 right-10 -translate-y-full animate-float-up text-indigo-600 font-black text-2xl z-20 pointer-events-none">
                +25 XP ✨
            </div>
        )}

        <div className="flex justify-between items-center mb-6">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Question {currentIndex + 1} of {questions.length}</span>
          <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full uppercase">Practice Mode</span>
        </div>

        <ProgressBar current={currentIndex + 1} total={questions.length} />

        <div className="mt-8 mb-10">
          <h3 className="text-xl font-bold text-slate-900 leading-tight">{q.question}</h3>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {q.options.map((opt, idx) => {
            const isSelected = feedback?.selected === opt;
            const isCorrect = opt === q.correct_answer;
            const status = feedback ? (isCorrect ? 'correct' : isSelected ? 'wrong' : 'dim') : 'idle';

            let styles = "p-4 rounded-xl border-2 text-left transition-all duration-200 font-medium text-sm flex items-center justify-between group ";
            if (status === 'correct') styles += "bg-emerald-50 border-emerald-500 text-emerald-700 scale-[1.02] shadow-md shadow-emerald-100";
            else if (status === 'wrong') styles += "bg-red-50 border-red-500 text-red-700";
            else if (status === 'dim') styles += "opacity-40 border-slate-100 grayscale-[0.5]";
            else styles += "bg-slate-50 border-slate-50 hover:border-indigo-200 hover:bg-white text-slate-700";

            return (
              <button key={idx} onClick={() => handleOptionClick(opt)} className={styles}>
                <span>{opt}</span>
                {status === 'correct' && (
                     <svg className="w-5 h-5 text-emerald-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                )}
                {status === 'wrong' && (
                     <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" /></svg>
                )}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div className={`mt-6 p-4 rounded-xl border animate-in fade-in slide-in-from-top-2 duration-300 ${feedback.type === 'correct' ? 'bg-emerald-50/50 border-emerald-100' : 'bg-amber-50/50 border-amber-100'}`}>
            <p className={`text-xs font-bold uppercase tracking-widest mb-1 ${feedback.type === 'correct' ? 'text-emerald-700' : 'text-amber-700'}`}>
                {feedback.type === 'correct' ? 'Excellent!' : 'Learn more'}
            </p>
            <p className="text-sm text-slate-700 leading-relaxed font-medium">{q.explanation}</p>
          </div>
        )}
      </div>
    );
  }

  if (step === 'result' && report) {
    const isGreat = report.percentage >= 80;
    const isGood = report.percentage >= 50;

    return (
      <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm mb-8">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center p-4 bg-indigo-50 rounded-2xl mb-4">
             <span className="text-4xl">
                 {isGreat ? '🏆' : isGood ? '💪' : '📚'}
             </span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 italic">
              {isGreat ? 'Great job!' : isGood ? 'Keep practicing!' : 'Let\'s try again!'}
          </h2>
          <p className="text-slate-500 text-sm mt-1">Quiz results for "{topic}"</p>
        </div>

        <div className="flex justify-center gap-10 mb-12">
            <div className="text-center">
                <p className="text-4xl font-black text-indigo-600">{report.score}/{report.total}</p>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Score</p>
            </div>
            <div className="w-px h-12 bg-slate-100" />
            <div className="text-center">
                <p className="text-4xl font-black text-slate-900">{Math.round(report.percentage)}%</p>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Result</p>
            </div>
        </div>

        {report.remedial_content && (
          <div className="mb-10 p-6 bg-indigo-50 border border-indigo-100 rounded-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
               <svg className="w-16 h-16 text-indigo-600" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
            </div>
            <h4 className="text-sm font-black text-indigo-700 uppercase tracking-widest mb-3 flex items-center gap-2">
              <span className="w-2 h-2 bg-indigo-600 rounded-full animate-pulse"></span>
              Bridge Lesson: Overcoming Gaps
            </h4>
            <div className="text-slate-700 text-sm leading-relaxed whitespace-pre-wrap">
              {report.remedial_content}
            </div>
            <div className="mt-4 pt-4 border-t border-indigo-100 flex items-center gap-2 text-[10px] font-bold text-indigo-400 uppercase tracking-widest">
              <span>Personalized for you based on {report.knowledge_gaps?.length || 0} gaps</span>
            </div>
          </div>
        )}

        <div className="space-y-6">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">Topic Breakdown</h4>
            {report.results.map((res, i) => (
                <div key={i} className="flex gap-4 p-4 rounded-2xl border border-slate-100 bg-slate-50/50">
                    <div className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shadow-sm ${res.is_correct ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'}`}>
                        {res.is_correct ? '✓' : '×'}
                    </div>
                    <div>
                        <p className="text-sm font-bold text-slate-800 mb-1">{res.question}</p>
                        <p className="text-xs text-slate-500 leading-relaxed">{res.explanation}</p>
                    </div>
                </div>
            ))}
        </div>

        <button 
          onClick={reset}
          className="w-full mt-10 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-xl shadow-indigo-100 transition active:scale-95"
        >
          Try Another Topic
        </button>
      </div>
    );
  }

  return null;
};

export default QuizInterface;
