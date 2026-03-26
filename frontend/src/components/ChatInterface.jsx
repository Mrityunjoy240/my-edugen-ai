import React, { useState, useRef, useEffect } from 'react';

const API_URL = 'http://localhost:8000/api/chat';

// -- Helpers -----------------------------------------------------------------

function UserBubble({ text }) {
  return (
    <div className="flex justify-end mb-4">
      <div className="max-w-[80%] bg-indigo-600 text-white px-4 py-3 rounded-2xl rounded-tr-sm shadow-md text-sm leading-relaxed">
        {text}
      </div>
    </div>
  );
}

function AiBubble({ text, sources }) {
  return (
    <div className="flex justify-start mb-4 gap-3">
      {/* Avatar */}
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white text-xs font-bold shadow">
        AI
      </div>
      <div className="max-w-[80%] space-y-2">
        <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
          {text}
        </div>
        {sources && sources.length > 0 && (
          <div className="flex flex-wrap gap-1 pl-1">
            {sources.map((s, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-indigo-100"
              >
                <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                  <path fillRule="evenodd" d="M4 5a2 2 0 012-2 1 1 0 010 2H6v11h8V5h-.586A1 1 0 0114 3a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V5z" clipRule="evenodd" />
                </svg>
                {typeof s === 'object' ? `${s.source}${s.page ? ` p.${s.page}` : ''}` : s}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ThinkingBubble() {
  return (
    <div className="flex justify-start mb-4 gap-3">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white text-xs font-bold shadow">
        AI
      </div>
      <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-2">
        <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
        <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
        <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" />
        <span className="text-xs text-slate-400 font-medium ml-1">AI Teacher is thinking...</span>
      </div>
    </div>
  );
}

// -- Main Component ----------------------------------------------------------

const ChatInterface = ({ user, language = 'english' }) => {
  const translations = {
    english: {
      initial: "👋 Hello! I'm your EduGen AI Teacher. Ask me anything about your NCERT study material.",
      placeholder: "Ask about your NCERT lessons… (Enter to send)",
      thinking: "AI Teacher is thinking...",
      error: "⚠️ Sorry, I couldn't reach the backend. Please try again.",
      header: "AI Teacher Chat",
      footer: "Answers are grounded in your NCERT study material · Shift+Enter for new line"
    },
    hindi: {
      initial: "👋 नमस्ते! मैं आपका EduGen AI शिक्षक हूँ। अपनी NCERT अध्ययन सामग्री के बारे में मुझसे कुछ भी पूछें।",
      placeholder: "अपने NCERT पाठों के बारे में पूछें... (भेजने के लिए Enter दबाएं)",
      thinking: "शिक्षक सोच रहे हैं...",
      error: "⚠️ क्षमा करें, मैं सर्वर तक नहीं पहुँच सका। कृपया पुनः प्रयास करें।",
      header: "AI शिक्षक चैट",
      footer: "उत्तर आपकी NCERT अध्ययन सामग्री पर आधारित हैं · नई लाइन के लिए Shift+Enter दबाएं"
    }
  };

  const t = translations[language] || translations.english;

  const [messages, setMessages] = useState([
    {
      role: 'ai',
      text: t.initial,
      sources: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  // Update initial message when language changes if no other messages
  useEffect(() => {
    if (messages.length === 1 && messages[0].role === 'ai') {
      setMessages([{
        role: 'ai',
        text: t.initial,
        sources: [],
      }]);
    }
  }, [language]);

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async () => {
    const question = input.trim();
    if (!question || loading) return;

    setInput('');
    setError(null);
    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setLoading(true);

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, language }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || `Server error ${response.status}`);
      }

      const data = await response.json();
      const sourceNames = [...new Set(
        (data.sources || []).map((s) => s.source).filter(Boolean)
      )];

      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: data.answer || 'No answer returned.', sources: sourceNames },
      ]);
    } catch (err) {
      console.error('Chat error:', err);
      setError(err.message || 'Failed to connect to the AI Teacher. Is the backend running?');
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: t.error,
          sources: [],
        },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <section className="mt-10 mb-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-md">
          <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t.header}</h2>
          <p className="text-xs text-slate-500">Powered by Groq · llama-3.3-70b · NCERT RAG</p>
        </div>
        {/* Live dot */}
        <div className="ml-auto flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
          <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">{language === 'hindi' ? 'लाइव' : 'Live'}</span>
        </div>
      </div>

      {/* Chat window */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
        {/* Message list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1 min-h-[320px] max-h-[480px]">
          {messages.map((msg, i) =>
            msg.role === 'user' ? (
              <UserBubble key={i} text={msg.text} />
            ) : (
              <AiBubble key={i} text={msg.text} sources={msg.sources} />
            )
          )}
          {loading && (
            <div className="flex justify-start mb-4 gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white text-xs font-bold shadow">
                AI
              </div>
              <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-2">
                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" />
                <span className="text-xs text-slate-400 font-medium ml-1">{t.thinking}</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Error banner */}
        {error && (
          <div className="mx-4 mb-3 px-4 py-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl flex items-center gap-2">
            <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            {error}
          </div>
        )}

        {/* Divider */}
        <div className="border-t border-slate-100" />

        {/* Input row */}
        <div className="flex items-end gap-3 p-3">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t.placeholder}
            rows={1}
            disabled={loading}
            className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition disabled:opacity-60 leading-snug"
            style={{ maxHeight: '120px', overflowY: 'auto' }}
            onInput={(e) => {
              e.target.style.height = 'auto';
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
            }}
          />
          <button
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            className="flex-shrink-0 w-11 h-11 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl flex items-center justify-center transition-all active:scale-95 shadow-md shadow-indigo-200 disabled:shadow-none"
            title="Send"
          >
            {loading ? (
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Footer hint */}
      <p className="text-center text-[11px] text-slate-400 mt-2">
        {t.footer}
      </p>
    </section>
  );
};

export default ChatInterface;
