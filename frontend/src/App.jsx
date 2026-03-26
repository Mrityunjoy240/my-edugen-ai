import React, { useState, useEffect, useMemo } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import ChatInterface from './components/ChatInterface';
import QuizInterface from './components/QuizInterface';
import CareerDNA from './components/CareerDNA';
import { supabase } from './supabase';


const App = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [language, setLanguage] = useState(localStorage.getItem('language') || 'english');
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({ total_xp: 0, streak: 0, history: [] });

  const translations = {
    english: {
      dashboard: "Dashboard",
      quiz: "Practice Quiz",
      career: "Career DNA",
      welcome: "Welcome back",
      sub: "Resume your personalized learning path for Grade 12 NCERT Mathematics & Science.",
      lesson: "Recommended Lesson",
      chapter: "Chapter 1: Relations and Functions",
      desc: "Master the concept of types of relations and composite functions.",
      progress: "Progress",
      continue: "Continue Learning",
      start: "Start Quiz",
      stats_quiz: "Quizzes Done",
      stats_streak: "Current Streak",
      stats_xp: "Total XP",
      stats_topics: "Topics Studied",
      activity: "Recent Activity",
      chart_title: "Weekly XP Progress",
      career_sidebar: "Career DNA Analysis",
      career_desc: "Complete quizzes to unlock your next career path prediction.",
      days: "Days"
    },
    hindi: {
      dashboard: "डैशबोर्ड",
      quiz: "प्रैक्टिस क्विज",
      career: "करियर DNA",
      welcome: "स्वागत है",
      sub: "कक्षा 12 NCERT गणित और विज्ञान के लिए अपनी व्यक्तिगत सीखने की यात्रा जारी रखें।",
      lesson: "अनुशंसित पाठ",
      chapter: "अध्याय 1: संबंध और फलन",
      desc: "संबंधों के प्रकार और संयुक्त फलनों की अवधारणा में महारत हासिल करें।",
      progress: "प्रगति",
      continue: "पढ़ना जारी रखें",
      start: "क्विज शुरू करें",
      stats_quiz: "किए गए क्विज",
      stats_streak: "लगातार दिन",
      stats_xp: "कुल XP",
      stats_topics: "पढ़े गए विषय",
      activity: "हाल की गतिविधि",
      chart_title: "साप्ताहिक XP प्रगति",
      career_sidebar: "करियर DNA विश्लेषण",
      career_desc: "अगले करियर पथ की भविष्यवाणी को अनलॉक करने के लिए क्विज पूरा करें।",
      days: "दिन"
    }
  };

  const t = translations[language] || translations.english;

  // Handle Supabase Auth
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Fetch stats when user logged in
  useEffect(() => {
    if (user) {
      fetchStats();
    } else {
      setStats({ total_xp: 0, streak: 0, history: [] });
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem('language', language);
  }, [language]);

  const toggleLanguage = () => {
    setLanguage(prev => prev === 'english' ? 'hindi' : 'english');
  };

  const fetchStats = async () => {
    if (!user) return;
    try {
      const resp = await fetch(`http://localhost:8000/api/user/progress/${user.id}`);
      const data = await resp.json();
      setStats(data);
    } catch (err) {
      console.error("Failed to fetch user stats", err);
    }
  };

  // Process chart data: XP per day for the last 7 days
  const chartData = useMemo(() => {
    const last7Days = [...Array(7)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return {
        date: d.toISOString().split('T')[0],
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        xp: 0
      };
    }).reverse();

    stats.history.forEach(item => {
      const itemDate = item.created_at.split('T')[0];
      const day = last7Days.find(d => d.date === itemDate);
      if (day) {
        day.xp += item.xp_earned;
      }
    });

    return last7Days;
  }, [stats.history]);

  const topicsStudied = useMemo(() => {
    return new Set(stats.history.map(h => h.topic)).size;
  }, [stats.history]);

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Navigation */}
      <nav className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center sticky top-0 z-10">
        <div className="flex items-center space-x-2">
          <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">E</div>
          <span className="text-xl font-bold tracking-tight">EduGen AI</span>
        </div>
        <div className="flex items-center space-x-6 text-sm font-medium">
          <button 
            onClick={toggleLanguage}
            className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition-colors text-slate-700"
          >
            <span>{language === 'english' ? '🇮🇳 हिंदी' : '🇬🇧 English'}</span>
          </button>
          <button 
            onClick={() => setActiveTab('home')}
            className={`transition-colors ${activeTab === 'home' ? 'text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg' : 'text-slate-600 hover:text-indigo-600'}`}
          >
            {t.dashboard}
          </button>
          <button 
            onClick={() => setActiveTab('quiz')}
            className={`transition-colors ${activeTab === 'quiz' ? 'text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg' : 'text-slate-600 hover:text-indigo-600'}`}
          >
            {t.quiz}
          </button>
          <button 
            onClick={() => setActiveTab('career')}
            className={`transition-colors ${activeTab === 'career' ? 'text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg' : 'text-slate-600 hover:text-indigo-600'}`}
          >
            {t.career}
          </button>
          
          {user ? (
            <div className="flex items-center space-x-3 pl-4 border-l border-slate-200">
              <img 
                src={user.user_metadata.avatar_url} 
                alt="Profile" 
                className="w-8 h-8 rounded-full border border-indigo-200"
              />
              <button 
                onClick={handleLogout}
                className="text-slate-400 hover:text-red-500 transition-colors"
                title="Logout"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 102 0V4a1 1 0 00-1-1zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          ) : (
            <button 
              onClick={handleGoogleLogin}
              className="bg-indigo-600 text-white px-4 py-1.5 rounded-lg font-bold hover:bg-indigo-700 transition-all shadow-md flex items-center space-x-2"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="currentColor" d="M12.48 10.92v3.28h7.84c-.24 1.84-.9 3.32-2.12 4.48-1.2 1.2-3.08 2.2-6.28 2.2-5.12 0-9.12-4.12-9.12-9.24s4-9.24 9.12-9.24c3.08 0 5.48 1.2 7.12 2.76l2.32-2.32C19.04 1.32 15.88 0 12.04 0 5.44 0 0 5.4 0 12s5.44 12 12.04 12c3.28 0 6.04-1.12 8.12-3.24 2.12-2.12 3.12-5.12 3.12-7.68 0-.6-.04-1.2-.12-1.72h-11.04z"/>
              </svg>
              <span>Login</span>
            </button>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        <header className="mb-10 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">
              {t.welcome}, {user ? user.user_metadata.full_name?.split(' ')[0] : 'Student'}! 👋
            </h1>
            <p className="text-slate-500">{t.sub}</p>
          </div>
          {stats.history.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-100 px-4 py-2 rounded-xl text-emerald-700 font-bold text-sm flex items-center space-x-2">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
              <span>{language === 'hindi' ? 'सक्रिय अध्ययन सत्र' : 'Active Study Session'}</span>
            </div>
          )}
        </header>

        {activeTab === 'home' ? (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Main Learning Card */}
              <div className="lg:col-span-2 space-y-8">
                <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-full mb-3 uppercase tracking-wider">{t.lesson}</span>
                      <h2 className="text-2xl font-bold text-slate-900">{t.chapter}</h2>
                      <p className="text-slate-600 mt-2">{t.desc}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-indigo-600">{stats.history.length > 0 ? '60%' : '0%'}</div>
                      <div className="text-xs text-slate-400 font-medium">{t.progress}</div>
                    </div>
                  </div>
                  
                  <div className="w-full bg-slate-100 rounded-full h-2.5 mb-8">
                    <div className="bg-indigo-600 h-2.5 rounded-full shadow-[0_0_8px_rgba(79,70,229,0.4)] transition-all duration-1000" style={{ width: stats.history.length > 0 ? '60%' : '0%' }}></div>
                  </div>

                  <div className="flex space-x-4">
                    <button 
                      onClick={() => setActiveTab('quiz')}
                      className="flex-1 bg-indigo-600 text-white py-3.5 px-6 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center space-x-2"
                    >
                      <span>{t.continue}</span>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                    </button>
                    <button 
                      onClick={() => setActiveTab('quiz')}
                      className="bg-white border-2 border-slate-200 text-slate-700 py-3.5 px-8 rounded-xl font-bold hover:bg-slate-50 transition-all"
                    >
                      {t.start}
                    </button>
                  </div>
                </div>

                {/* Quick Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm transition-all hover:bg-indigo-50/30">
                    <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">{t.stats_quiz}</div>
                    <div className="text-2xl font-black text-slate-900">{stats.history?.length || 0} 📝</div>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm transition-all hover:bg-amber-50/30">
                    <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">{t.stats_streak}</div>
                    <div className="text-2xl font-black text-slate-900">{stats.streak} {t.days} 🔥</div>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm transition-all hover:bg-emerald-50/30">
                    <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">{t.stats_xp}</div>
                    <div className="text-2xl font-black text-slate-900">{stats.total_xp} ✨</div>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm transition-all hover:bg-violet-50/30">
                    <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">{t.stats_topics}</div>
                    <div className="text-2xl font-black text-slate-900">{topicsStudied} 📚</div>
                  </div>
                </div>

                {/* Weekly Progress Chart */}
                <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="font-bold text-slate-900 mb-6 flex items-center space-x-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                    <span>{t.chart_title}</span>
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="colorXp" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1}/>
                            <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis 
                          dataKey="label" 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{fill: '#94a3b8', fontSize: 12, fontWeight: 500}}
                          dy={10}
                        />
                        <YAxis hide />
                        <Tooltip 
                          contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                          itemStyle={{color: '#4f46e5', fontWeight: 'bold'}}
                        />
                        <Area 
                          type="monotone" 
                          dataKey="xp" 
                          stroke="#4f46e5" 
                          strokeWidth={3}
                          fillOpacity={1} 
                          fill="url(#colorXp)" 
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Sidebar */}
              <div className="space-y-6">
                <div 
                  onClick={() => setActiveTab('career')}
                  className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-2xl p-6 text-white shadow-xl shadow-indigo-100 cursor-pointer hover:scale-[1.02] transition-transform"
                >
                  <h3 className="font-bold text-lg mb-2">{t.career_sidebar}</h3>
                  <p className="text-indigo-100 text-sm mb-6">{t.career_desc}</p>
                  <div className="space-y-3">
                    <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                      <div className="h-full bg-white transition-all duration-1000" style={{ width: `${Math.min(100, (stats.history.length / 5) * 100)}%` }}></div>
                    </div>
                    <div className="flex justify-between text-xs font-medium text-indigo-100">
                      <span>{stats.history?.length || 0}/5 {language === 'hindi' ? 'क्विज' : 'Quizzes'}</span>
                      <span>{language === 'hindi' ? 'प्रगति ट्रैकिंग' : 'Progress Tracking'}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                  <h3 className="font-bold text-slate-900 mb-4 flex items-center justify-between">
                    <span>{t.activity}</span>
                    <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md uppercase tracking-wider">{language === 'hindi' ? 'अंतिम 5' : 'Last 5'}</span>
                  </h3>
                  <div className="space-y-4">
                    {stats.history.length > 0 ? (
                      stats.history.slice(0, 5).map((h, idx) => (
                        <div key={idx} className="flex items-center space-x-3 p-3 rounded-lg bg-slate-50 border border-slate-100 transition-all hover:bg-white hover:shadow-sm">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-xs ${h.score/h.total >= 0.8 ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                            {Math.round((h.score / h.total) * 100)}%
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-bold text-slate-800 truncate">{h.topic}</div>
                            <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                              {new Date(h.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • +{h.xp_earned} XP
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-6">
                        <div className="text-4xl mb-2">🔭</div>
                        <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">No activity yet</div>
                        <button 
                          onClick={() => setActiveTab('quiz')}
                          className="mt-4 text-xs font-bold text-indigo-600 hover:text-indigo-700 underline underline-offset-4"
                        >
                          Start your first quiz
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* AI Teacher Chat — connected to live backend */}
            <ChatInterface user={user} language={language} />
          </>
        ) : activeTab === 'quiz' ? (
          <QuizInterface user={user} onQuizComplete={fetchStats} language={language} />
        ) : (
          <CareerDNA user={user} stats={stats} />
        )}
      </main>

      {/* Floating Voice Help Button */}
      <button className="fixed bottom-8 right-8 w-16 h-16 bg-white text-indigo-600 rounded-full shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-slate-100 flex items-center justify-center hover:scale-110 active:scale-95 transition-all group z-50">
        <div className="absolute inset-0 bg-indigo-600 rounded-full scale-0 group-hover:scale-100 transition-transform duration-300 opacity-[0.03]"></div>
        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor font-bold">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
        <span className="absolute right-20 bg-slate-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none uppercase tracking-widest shadow-xl">
          Voice Teacher
        </span>
      </button>
    </div>
  );
};

export default App;
