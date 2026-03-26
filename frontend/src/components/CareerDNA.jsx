import React, { useState, useEffect } from 'react';

const CareerDNA = ({ user, stats, language = 'english' }) => {
  const translations = {
    english: {
      header: "Your Career DNA Report",
      sub: `Our AI has analyzed your performance in ${stats.history?.length || 0} quizzes and identified your unique learning strengths.`,
      generate: "Generate My Career Report",
      refresh: "Refresh Analysis",
      analyzing: "Analyzing Learning DNA...",
      why: "Why this matches you",
      skills: "Key Skills Needed",
      colleges: "Top Colleges in India",
      salary: "Est. Salary",
      match: "Best Match",
      login_header: "Login to Unlock Career DNA",
      login_sub: "We analyze your learning patterns and quiz performance to recommend the perfect career paths for you."
    },
    hindi: {
      header: "आपकी करियर DNA रिपोर्ट",
      sub: `हमारे AI ने ${stats.history?.length || 0} क्विज में आपके प्रदर्शन का विश्लेषण किया है और आपकी अद्वितीय सीखने की क्षमताओं की पहचान की है।`,
      generate: "मेरी करियर रिपोर्ट बनाएं",
      refresh: "विश्लेषण अपडेट करें",
      analyzing: "सीखने के DNA का विश्लेषण...",
      why: "यह आपसे क्यों मेल खाता है",
      skills: "आवश्यक मुख्य कौशल",
      colleges: "भारत के शीर्ष कॉलेज",
      salary: "अनुमानित वेतन",
      match: "सबसे अच्छा मैच",
      login_header: "करियर DNA अनलॉक करने के लिए लॉगिन करें",
      login_sub: "हम आपके सीखने के पैटर्न और क्विज प्रदर्शन का विश्लेषण करके आपके लिए सही करियर पथ की सिफारिश करते हैं।"
    }
  };

  const t = translations[language] || translations.english;
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user) {
      fetchExistingReport();
    }
  }, [user]);

  const fetchExistingReport = async () => {
    try {
      const resp = await fetch(`http://localhost:8000/api/career/report/${user.id}`);
      if (resp.ok) {
        const data = await resp.json();
        setReport(data);
      }
    } catch (err) {
      console.log("No existing report found");
    }
  };

  const analyzeCareer = async () => {
    setLoading(true);
    setError(null);
    try {
      // Collect interests (mocked or from user profile if we had one)
      const interests = ["Mathematics", "Problem Solving", "Technology"]; 
      
      const resp = await fetch('http://localhost:8000/api/career/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          interests: interests
        })
      });
      
      if (!resp.ok) throw new Error("Analysis failed");
      
      const data = await resp.json();
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 shadow-sm">
        <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-6 text-indigo-600">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">{t.login_header}</h2>
        <p className="text-slate-500 max-w-md mx-auto">{t.login_sub}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="bg-gradient-to-r from-indigo-600 to-violet-700 rounded-3xl p-10 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl"></div>
        <div className="relative z-10">
          <div className="flex items-center space-x-3 mb-4">
            <span className="px-3 py-1 bg-white/20 rounded-full text-xs font-bold tracking-widest uppercase">AI-Powered Analysis</span>
          </div>
          <h2 className="text-4xl font-black mb-4">{t.header}</h2>
          <p className="text-indigo-100 text-lg max-w-2xl mb-8">
            {t.sub}
          </p>
          
          <button 
            onClick={analyzeCareer}
            disabled={loading}
            className="bg-white text-indigo-600 px-8 py-4 rounded-2xl font-bold hover:bg-indigo-50 transition-all shadow-lg flex items-center space-x-3 disabled:opacity-50 disabled:cursor-not-allowed group"
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                <span>{t.analyzing}</span>
              </>
            ) : (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 group-hover:rotate-12 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
                <span>{report ? t.refresh : t.generate}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-100">
          Error: {error}
        </div>
      )}

      {report && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {report.career_paths.map((path, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-xl transition-all hover:-translate-y-1 flex flex-col group">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                  <span className="text-xl font-bold">{idx + 1}</span>
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-100">
                  {t.match}
                </span>
              </div>
              
              <h3 className="text-xl font-bold text-slate-900 mb-2">{path.title}</h3>
              <p className="text-slate-500 text-sm mb-4 flex-1">{path.description}</p>
              
              <div className="bg-slate-50 rounded-xl p-4 mb-6">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{t.why}</div>
                <p className="text-xs text-slate-700 italic">"{path.why_match}"</p>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{t.skills}</div>
                  <div className="flex flex-wrap gap-2">
                    {path.required_skills.map((skill, sIdx) => (
                      <span key={sIdx} className="text-[10px] font-medium bg-white border border-slate-200 text-slate-600 px-2 py-1 rounded-md">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{t.colleges}</div>
                  <ul className="text-xs text-slate-600 space-y-1">
                    {path.top_colleges.map((college, cIdx) => (
                      <li key={cIdx} className="flex items-center space-x-2">
                        <div className="w-1 h-1 bg-indigo-400 rounded-full"></div>
                        <span>{college}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t.salary}</div>
                  <div className="text-sm font-bold text-indigo-600">{path.salary_range}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CareerDNA;
