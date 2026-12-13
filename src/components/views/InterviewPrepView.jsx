import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { extractKeywords } from '../../utils/atsEngine';
import { extractSkillsFromResume, SAMPLE_TECH_JOBS } from '../../utils/jobMatchingEngine';
import { generateInterviewQuestions } from '../../utils/gemini';
import { INITIAL_INTERVIEW_QUESTIONS } from '../../utils/initialData';
import {
  GraduationCap,
  Search,
  CheckCircle2,
  Circle,
  Sparkles,
  Bookmark,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Terminal,
  HelpCircle,
  Lightbulb,
  RefreshCw,
  Loader2,
  AlertCircle,
  Upload,
  FileText,
  Briefcase,
  SlidersHorizontal,
  Tag
} from 'lucide-react';

const SAVED_QUESTIONS_STORAGE_KEY = 'resumate_ai_interview_questions';

function readSavedQuestionsFromStorage() {
  try {
    const saved = localStorage.getItem(SAVED_QUESTIONS_STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {}
  return INITIAL_INTERVIEW_QUESTIONS;
}

function isApiLimitError(error) {
  if (error?.status === 429 || error?.status === 503) return true;
  const message = typeof error?.message === 'string' ? error?.message : '';
  return /rate limit|quota|resource_exhausted|429|too many requests|api limit|high demand|overloaded/i.test(
    message
  );
}

function getDifficultyBadgeClass(difficulty) {
  if (difficulty === 'Easy') {
    return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
  }
  if (difficulty === 'Medium') {
    return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
  }
  return 'text-purple-400 bg-purple-500/10 border-purple-500/30';
}

const EXPERIENCE_LEVELS = [
  'Entry-Level (0-1 years)',
  'Mid-Level (2-4 years)',
  'Senior (5-8 years)',
  'Lead / Staff (8+ years)'
];

const DEFAULT_ROLE_PRESETS = [
  'Java Developer',
  'Python Developer',
  'Senior Full Stack Engineer',
  'Frontend React Developer',
  'Machine Learning Engineer',
  'Cloud & DevOps Engineer',
  'Data Analyst'
];

export default function InterviewPrepView({ resumeData, plainTextResume = '', addToast }) {
  useLanguage();
  const fileInputRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Build deduplicated job role suggestions from active resume + job catalog
  const roleOptions = useMemo(() => {
    const roles = new Set();
    if (resumeData?.personal?.roleTitle) {
      roles.add(resumeData.personal.roleTitle.trim());
    }
    DEFAULT_ROLE_PRESETS.forEach((r) => roles.add(r));
    SAMPLE_TECH_JOBS.forEach((job) => {
      if (job?.title) roles.add(job.title.trim());
    });
    return Array.from(roles);
  }, [resumeData]);

  // 1. Generation Context State (Job Role, Experience Level, Resume Text)
  const [jobRole, setJobRole] = useState(
    () => resumeData?.personal?.roleTitle?.trim() || 'Senior Full Stack Engineer'
  );
  const [experienceLevel, setExperienceLevel] = useState('Mid-Level (2-4 years)');
  const [customResumeText, setCustomResumeText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [showResumeEditor, setShowResumeEditor] = useState(false);

  // Active resume text: uploaded/edited text if present, otherwise active ResuMate resume
  const activeResumeText = useMemo(() => {
    return customResumeText.trim() ? customResumeText : plainTextResume || '';
  }, [customResumeText, plainTextResume]);

  // Reuse existing resume skill extraction utilities
  const extractedSkills = useMemo(() => {
    const skillSet = new Set();
    const keywordMatch = extractKeywords(activeResumeText);
    (keywordMatch.foundSkills || []).forEach((s) => skillSet.add(s));

    if (!customResumeText.trim() && resumeData) {
      extractSkillsFromResume(resumeData).forEach((s) => skillSet.add(s));
    }

    return Array.from(skillSet);
  }, [activeResumeText, customResumeText, resumeData]);

  // 2. AI-Generated Questions & Request State
  const [questions, setQuestions] = useState(() => readSavedQuestionsFromStorage());
  const [lastMeta, setLastMeta] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLimitError, setIsLimitError] = useState(false);

  // 3. Filter & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all'); // 'all', 'Technical', 'Conceptual', 'HR', 'Scenario-Based', 'saved'
  const [selectedDifficulty, setSelectedDifficulty] = useState('all'); // 'all', 'Easy', 'Medium', 'Hard'

  // 4. Accordion & Copy State
  const [expandedId, setExpandedId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  // 5. Persistent Practiced & Bookmarked State (no hardcoded default IDs)
  const [practicedIds, setPracticedIds] = useState(() => {
    try {
      const saved = localStorage.getItem('resumate_practiced_questions');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [savedIds, setSavedIds] = useState(() => {
    try {
      const saved = localStorage.getItem('resumate_bookmarked_questions');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Sync to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(SAVED_QUESTIONS_STORAGE_KEY, JSON.stringify(questions));
    } catch {}
  }, [questions]);

  useEffect(() => {
    try {
      localStorage.setItem('resumate_practiced_questions', JSON.stringify(practicedIds));
    } catch {}
  }, [practicedIds]);

  useEffect(() => {
    try {
      localStorage.setItem('resumate_bookmarked_questions', JSON.stringify(savedIds));
    } catch {}
  }, [savedIds]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Upload resume file (.txt, .md, .json) and extract text
  const handleResumeUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['txt', 'md', 'json', 'csv'].includes(ext)) {
      if (addToast) {
        addToast(
          'Please upload a plain-text resume (.txt, .md, .json) or paste your resume text below.',
          'info'
        );
      }
      setShowResumeEditor(true);
      event.target.value = '';
      return;
    }

    try {
      const text = await file.text();
      if (!text.trim()) {
        if (addToast) addToast('The uploaded file appears to be empty.', 'error');
        return;
      }
      setCustomResumeText(text);
      setUploadedFileName(file.name);
      if (addToast) addToast(`Loaded resume "${file.name}" and extracted skills!`, 'success');
    } catch {
      if (addToast) addToast('Failed to read the uploaded file.', 'error');
    } finally {
      event.target.value = '';
    }
  };

  const handleUseActiveResume = () => {
    setCustomResumeText('');
    setUploadedFileName('');
    if (addToast) addToast('Synced with your active ResuMate resume.', 'info');
  };

  // Generate or Regenerate Questions via Gemini Serverless API
  const handleGenerateQuestions = async ({ isRegenerate = false } = {}) => {
    if (!jobRole.trim()) {
      const msg = 'Please select or enter a target job role first.';
      setErrorMessage(msg);
      if (addToast) addToast(msg, 'error');
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setErrorMessage('');
    setIsLimitError(false);

    try {
      const previousQuestions = isRegenerate ? questions.map((q) => q.question) : [];
      const result = await generateInterviewQuestions({
        jobRole,
        experienceLevel,
        resumeText: activeResumeText,
        extractedSkills,
        previousQuestions,
        count: 8,
        signal: controller.signal
      });

      setQuestions(result.questions);
      setLastMeta(result.meta);
      setExpandedId(result.questions[0]?.id || null);
      setSelectedCategory('all');
      setSelectedDifficulty('all');
      setSearchQuery('');

      if (addToast) {
        addToast(
          isRegenerate
            ? `Regenerated ${result.questions.length} fresh AI questions for ${jobRole}!`
            : `Generated ${result.questions.length} tailored questions for ${jobRole}!`,
          'success'
        );
      }
    } catch (error) {
      if (error?.name === 'AbortError') return;
      const msg = error?.message || 'Failed to generate interview questions with Gemini.';
      setErrorMessage(msg);
      if (addToast) addToast(msg, 'error');

      const storedQuestions = readSavedQuestionsFromStorage();
      if (isApiLimitError(error) || storedQuestions.length > 0) {
        setIsLimitError(true);
        setQuestions(storedQuestions);
        setSelectedCategory('all');
        setSelectedDifficulty('all');
        setSearchQuery('');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle Practiced
  const handleTogglePracticed = (id) => {
    setPracticedIds((prev) => {
      const exists = prev.includes(id);
      const updated = exists ? prev.filter((x) => x !== id) : [...prev, id];
      if (addToast) {
        addToast(exists ? 'Marked as unpracticed' : 'Question marked as Practiced! 🎯', 'success');
      }
      return updated;
    });
  };

  // Toggle Bookmark
  const handleToggleBookmark = (id) => {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const updated = exists ? prev.filter((x) => x !== id) : [...prev, id];
      if (addToast) {
        addToast(exists ? 'Removed bookmark' : 'Bookmarked for interview review ⭐', 'info');
      }
      return updated;
    });
  };

  // 1-Click Copy Answer
  const handleCopyAnswer = (q) => {
    const topicsLine =
      Array.isArray(q.expected_topics) && q.expected_topics.length > 0
        ? `\n\nExpected Topics: ${q.expected_topics.join(', ')}`
        : '';
    const textToCopy = `Question: ${q.question}\nCategory: ${q.category} | Difficulty: ${q.difficulty}${topicsLine}\n\nConcept: ${q.concept}\n\nKey Answer:\n${q.answer}\n\nInterview Tip:\n${q.starTip}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedId(q.id);
    if (addToast) addToast('Copied full answer & STAR tips to clipboard!', 'success');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Reset progress
  const handleResetProgress = () => {
    if (window.confirm('Reset all practiced interview questions?')) {
      setPracticedIds([]);
      if (addToast) addToast('Interview practice progress reset.', 'info');
    }
  };

  const savedInCurrentCount = useMemo(() => {
    const activeIds = new Set(questions.map((q) => q.id));
    return savedIds.filter((id) => activeIds.has(id)).length;
  }, [questions, savedIds]);

  // Filtered Questions with useMemo
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (selectedCategory !== 'all') {
        if (selectedCategory === 'saved') {
          if (!savedIds.includes(q.id)) return false;
        } else if (q.category !== selectedCategory) {
          return false;
        }
      }

      if (selectedDifficulty !== 'all' && q.difficulty !== selectedDifficulty) {
        return false;
      }

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchQ = q.question.toLowerCase().includes(query);
        const matchC = (q.concept || '').toLowerCase().includes(query);
        const matchA = (q.answer || '').toLowerCase().includes(query);
        const matchT = (q.starTip || '').toLowerCase().includes(query);
        const matchTopics = (q.expected_topics || []).some((topic) =>
          topic.toLowerCase().includes(query)
        );
        if (!matchQ && !matchC && !matchA && !matchT && !matchTopics) return false;
      }

      return true;
    });
  }, [questions, selectedCategory, selectedDifficulty, searchQuery, savedIds]);

  // Overall Readiness Calculation scoped to active generated questions
  const readinessMetrics = useMemo(() => {
    const total = questions.length;
    const activeIds = new Set(questions.map((q) => q.id));
    const practiced = practicedIds.filter((id) => activeIds.has(id)).length;
    const percentage = total > 0 ? Math.round((practiced / total) * 100) : 0;
    return { total, practiced, percentage };
  }, [questions, practicedIds]);

  return (
    <div className="py-8 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8 animate-fadeIn">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-medium mb-3">
            <GraduationCap className="w-3.5 h-3.5 text-emerald-400" />
            <span>GEMINI AI INTERVIEW COPILOT</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Interview Prep & Q&A Hub
          </h1>
          <p className="text-sm sm:text-base text-slate-400 mt-1 max-w-2xl">
            Generate tailored technical, conceptual, HR, and scenario-based interview questions powered by Google Gemini using your resume and target job role.
          </p>
        </div>

        {/* Readiness Score Progress Pill */}
        <div className="p-4 rounded-2xl bg-[#090f1d] border border-emerald-500/30 shadow-md min-w-[220px]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-mono text-slate-400 uppercase">Readiness Score</span>
            <span className="font-black text-emerald-400 font-mono text-sm">
              {readinessMetrics.percentage}%
            </span>
          </div>
          <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden mb-2">
            <div
              className="bg-gradient-to-r from-emerald-500 to-cyan-400 h-full rounded-full transition-all duration-500"
              style={{ width: `${readinessMetrics.percentage}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              {readinessMetrics.practiced} of {readinessMetrics.total} mastered
            </span>
            {readinessMetrics.practiced > 0 && (
              <button
                onClick={handleResetProgress}
                className="text-slate-500 hover:text-slate-300 flex items-center gap-1 transition-colors"
                title="Reset progress"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Gemini Interview Configuration Panel */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#090f1d] border border-white/10 shadow-lg space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider">
            <SlidersHorizontal className="w-4 h-4" />
            <span>Role, Experience & Resume Context</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.json,.csv"
              onChange={handleResumeUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              <span>Upload Resume (.txt/.md)</span>
            </button>
            <button
              type="button"
              onClick={() => setShowResumeEditor((prev) => !prev)}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 flex items-center gap-1.5 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-cyan-400" />
              <span>{showResumeEditor ? 'Hide Resume Text' : 'Edit / Paste Resume'}</span>
            </button>
            {customResumeText.trim() && (
              <button
                type="button"
                onClick={handleUseActiveResume}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-xs font-semibold text-emerald-300 transition-colors"
              >
                Use Active Profile Resume
              </button>
            )}
          </div>
        </div>

        {/* Role & Experience Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 space-y-1.5">
            <label className="text-[11px] font-mono text-slate-400 uppercase flex items-center gap-1.5">
              <Briefcase className="w-3 h-3 text-emerald-400" />
              <span>Target Job Role</span>
            </label>
            <input
              type="text"
              list="resumate-job-roles"
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              placeholder="e.g. Java Developer, Python Developer..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
            />
            <datalist id="resumate-job-roles">
              {roleOptions.map((role) => (
                <option key={role} value={role} />
              ))}
            </datalist>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {['Java Developer', 'Python Developer', 'Senior Full Stack Engineer', 'Frontend React Developer'].map(
                (quickRole) => (
                  <button
                    key={quickRole}
                    type="button"
                    onClick={() => setJobRole(quickRole)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono border transition-colors ${
                      jobRole.trim().toLowerCase() === quickRole.toLowerCase()
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-bold'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {quickRole}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <label className="text-[11px] font-mono text-slate-400 uppercase block">
              Experience Level
            </label>
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-emerald-500 transition-all"
            >
              {EXPERIENCE_LEVELS.map((level) => (
                <option key={level} value={level} className="bg-[#090f1d]">
                  {level}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 pt-1">
              {uploadedFileName
                ? `Using uploaded file: ${uploadedFileName}`
                : customResumeText.trim()
                  ? 'Using custom pasted resume text'
                  : `Using active resume (${resumeData?.personal?.fullName || 'Profile'})`}
            </p>
          </div>

          <div className="md:col-span-3 flex flex-col justify-end gap-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => handleGenerateQuestions({ isRegenerate: false })}
              className="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Questions</span>
                </>
              )}
            </button>

            {questions.length > 0 && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handleGenerateQuestions({ isRegenerate: true })}
                className="w-full px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-50 border border-white/10 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Regenerate Unique Set</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Resume Text Editor */}
        {showResumeEditor && (
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Paste or edit resume text used by Gemini:</span>
              <span className="font-mono text-[11px]">{activeResumeText.length} chars</span>
            </div>
            <textarea
              rows={5}
              value={customResumeText}
              onChange={(e) => {
                setCustomResumeText(e.target.value);
                if (uploadedFileName) setUploadedFileName('');
              }}
              placeholder={
                plainTextResume
                  ? 'Leave empty to automatically use your active ResuMate Builder resume, or paste a different resume here...'
                  : 'Paste your resume text here...'
              }
              className="w-full p-3.5 rounded-xl bg-black/40 border border-white/10 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 leading-relaxed"
            />
          </div>
        )}

        {/* Extracted Skills Preview */}
        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono text-slate-400 uppercase flex items-center gap-1">
            <Tag className="w-3 h-3 text-emerald-400" />
            <span>Extracted Resume Skills ({extractedSkills.length}):</span>
          </span>
          {extractedSkills.length > 0 ? (
            extractedSkills.slice(0, 14).map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[11px] font-mono"
              >
                {skill}
              </span>
            ))
          ) : (
            <span className="text-xs text-slate-500">
              No explicit skills detected yet — paste or upload a resume for tighter personalization.
            </span>
          )}
          {extractedSkills.length > 14 && (
            <span className="text-[11px] font-mono text-slate-500">
              +{extractedSkills.length - 14} more
            </span>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-rose-200 text-xs sm:text-sm">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span>{errorMessage}</span>
              {isLimitError && (
                <p className="text-[11px] text-amber-300/90">
                  {questions.length > 0
                    ? 'These are previously stored questions from local storage.'
                    : 'No previously stored questions found in local storage.'}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => handleGenerateQuestions({ isRegenerate: questions.length > 0 })}
            className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-bold self-start sm:self-center transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* 3. Search & Category Filters */}
      <div className="space-y-4">
        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search generated questions by topic, skill, or keyword..."
            className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#090f1d] border border-white/10 text-white text-xs sm:text-sm placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all shadow-md"
          />
        </div>

        {/* Category Pills & Difficulty Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Topics' },
              { id: 'Technical', label: '💻 Technical' },
              { id: 'Conceptual', label: '🧠 Conceptual' },
              { id: 'HR', label: '🤝 HR & Behavioral' },
              { id: 'Scenario-Based', label: '⚡ Scenario-Based' },
              { id: 'saved', label: `⭐ Saved (${savedInCurrentCount})` }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedCategory(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  selectedCategory === tab.id
                    ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20 font-black'
                    : 'bg-[#090f1d] border border-white/10 hover:bg-white/5 text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={selectedDifficulty}
            onChange={(e) => setSelectedDifficulty(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#090f1d] border border-white/10 text-xs text-slate-300 focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
        </div>
      </div>

      {/* 4. Loading Skeletons / Questions List */}
      {isLoading ? (
        <div className="space-y-4" aria-live="polite">
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3 text-emerald-300 text-xs sm:text-sm font-medium">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            <span>
              Gemini is analyzing your resume ({extractedSkills.length} skills) and crafting custom{' '}
              <strong>{jobRole}</strong> interview questions...
            </span>
          </div>
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="p-5 rounded-2xl bg-[#090f1d]/80 border border-white/10 animate-pulse space-y-3"
            >
              <div className="flex gap-2">
                <div className="h-5 w-24 rounded-full bg-white/10" />
                <div className="h-5 w-16 rounded-full bg-white/10" />
              </div>
              <div className="h-5 w-3/4 rounded bg-white/10" />
              <div className="h-3 w-1/2 rounded bg-white/5" />
            </div>
          ))}
        </div>
      ) : questions.length === 0 ? (
        <div className="py-16 px-6 text-center rounded-2xl bg-[#090f1d] border border-white/10 space-y-4">
          <Sparkles className="w-10 h-10 text-emerald-400 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-white">
              Ready to Generate Personalized Questions
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
              Confirm your target job role, experience level, and resume above, then click{' '}
              <span className="text-emerald-400 font-semibold">Generate Questions</span> to create a unique Gemini-powered interview prep session.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleGenerateQuestions({ isRegenerate: false })}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Questions Now</span>
          </button>
        </div>
      ) : filteredQuestions.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#090f1d] border border-white/10 space-y-3">
          <HelpCircle className="w-10 h-10 text-emerald-400 mx-auto" />
          <h3 className="text-base font-bold text-white">No matching questions found</h3>
          <p className="text-xs text-slate-400">
            Try adjusting your search query or reset the category and difficulty filters.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {(isLimitError || lastMeta?.jobRole) && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-mono text-slate-400">
              <span>
                {isLimitError ? (
                  <span className="text-amber-300 font-semibold">
                    These are previously stored questions from local storage
                  </span>
                ) : (
                  <>
                    Showing AI-generated set for <strong className="text-emerald-300">{lastMeta.jobRole}</strong> ({lastMeta.experienceLevel})
                  </>
                )}
              </span>
              <span>{filteredQuestions.length} of {questions.length} shown</span>
            </div>
          )}

          {filteredQuestions.map((q) => {
            const isExpanded = expandedId === q.id;
            const isPracticed = practicedIds.includes(q.id);
            const isSaved = savedIds.includes(q.id);

            const difficultyColor = getDifficultyBadgeClass(q.difficulty);

            return (
              <div
                key={q.id}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  isExpanded
                    ? 'bg-[#090f1d] border-emerald-500/40 shadow-lg shadow-emerald-500/5'
                    : 'bg-[#090f1d]/80 border-white/10 hover:border-white/20'
                }`}
              >
                {/* Question Header Bar */}
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div
                    className="flex items-start gap-3 flex-1 cursor-pointer"
                    onClick={() => setExpandedId(isExpanded ? null : q.id)}
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePracticed(q.id);
                      }}
                      className="mt-0.5 text-slate-500 hover:text-emerald-400 transition-colors flex-shrink-0"
                      title={isPracticed ? 'Mark as unpracticed' : 'Mark as practiced'}
                    >
                      {isPracticed ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-600 hover:text-slate-400" />
                      )}
                    </button>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
                          {q.categoryLabel || q.category}
                        </span>
                        <span
                          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${difficultyColor}`}
                        >
                          {q.difficulty}
                        </span>
                        {isPracticed && (
                          <span className="text-[10px] font-mono text-emerald-400 font-bold">
                            ✓ Mastered
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-white hover:text-emerald-300 transition-colors leading-snug">
                        {q.question}
                      </h3>
                      <p className="text-xs text-slate-400">{q.concept}</p>

                      {Array.isArray(q.expected_topics) && q.expected_topics.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {q.expected_topics.map((topic, topicIdx) => (
                            <span
                              key={`${q.id}-topic-${topicIdx}`}
                              className="px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-[10px] font-mono"
                            >
                              {topic}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions: Bookmark & Expand */}
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      onClick={() => handleToggleBookmark(q.id)}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-amber-400 transition-colors"
                      title="Bookmark Question"
                    >
                      <Bookmark
                        className={`w-4 h-4 ${isSaved ? 'fill-amber-400 text-amber-400' : ''}`}
                      />
                    </button>

                    <button
                      onClick={() => setExpandedId(isExpanded ? null : q.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                        isExpanded
                          ? 'bg-emerald-500 text-slate-950 font-black'
                          : 'bg-white/5 hover:bg-white/10 text-slate-300'
                      }`}
                    >
                      <span>{isExpanded ? 'Hide Answer' : 'View Answer'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Answer Content */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-white/5 space-y-4 animate-fadeIn text-xs sm:text-sm">
                    {/* Key Model Answer */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-emerald-400 font-bold font-mono text-xs uppercase tracking-wider">
                        <Terminal className="w-3.5 h-3.5" />
                        <span>Recommended Model Answer</span>
                      </div>
                      <div className="p-4 rounded-xl bg-black/40 border border-white/5 text-slate-200 leading-relaxed whitespace-pre-line font-normal">
                        {q.answer}
                      </div>
                    </div>

                    {/* Pro Tip / STAR Framework Box */}
                    <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/20 flex items-start gap-2.5">
                      <Lightbulb className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <span className="font-bold text-emerald-300 text-xs block">
                          Recruiter & Interviewer Tip:
                        </span>
                        <p className="text-slate-300 text-xs leading-relaxed">{q.starTip}</p>
                      </div>
                    </div>

                    {/* Footer Actions inside Card */}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={() => handleTogglePracticed(q.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                          isPracticed
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/5 hover:bg-white/10 text-slate-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isPracticed ? 'Marked as Practiced ✓' : 'Mark as Practiced'}</span>
                      </button>

                      <button
                        onClick={() => handleCopyAnswer(q)}
                        className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-all"
                      >
                        {copiedId === q.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === q.id ? 'Copied!' : 'Copy Answer'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
