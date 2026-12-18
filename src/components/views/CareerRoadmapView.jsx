import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  CAREER_ROADMAPS,
  getRoadmapStats,
  crossCheckResumeWithRoadmap,
  getHardcodedQuestionsForRole,
  getHardcodedRoadmapFallback,
} from '../../utils/roadmapData';
import { extractSkillsFromResume } from '../../utils/jobMatchingEngine';
import { generateCareerRoadmap, isGeminiLimitError } from '../../utils/gemini';
import {
  Compass,
  RotateCcw,
  FolderGit2,
  Trophy,
  Check,
  Sparkles,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Lightbulb,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Copy,
  Trash2,
  Briefcase,
  Plus,
} from 'lucide-react';
import confetti from 'canvas-confetti';

const AI_ROADMAPS_STORAGE_KEY = 'resumate_ai_roadmaps';
const AI_ROADMAP_QUESTIONS_STORAGE_KEY = 'resumate_ai_roadmap_questions';

const EXPERIENCE_LEVELS = [
  'Entry-Level (0-1 years)',
  'Mid-Level (2-4 years)',
  'Senior (5-8 years)',
  'Lead / Staff (8+ years)',
];

const QUICK_AI_ROLES = [
  'Cloud & DevOps Engineer',
  'Frontend React Developer',
  'Backend Node.js Engineer',
  'AI / LLM Engineer',
];

function getDifficultyBadgeClass(difficulty) {
  if (difficulty === 'Easy') {
    return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
  }
  if (difficulty === 'Medium') {
    return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
  }
  return 'text-purple-400 bg-purple-500/10 border-purple-500/30';
}

function readStoredJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * CareerRoadmapView Component
 * Supports built-in career tracks, Gemini AI-generated roadmaps & checkpoint questions,
 * and automatic fallback to hardcoded roadmaps + hardcoded questions when API limits are reached.
 */
export default function CareerRoadmapView({ resumeData, addToast }) {
  const abortControllerRef = useRef(null);
  const targetRoleInputRef = useRef(null);

  // 1. Custom AI-Generated Roadmaps & Questions (Persisted in localStorage)
  const [aiRoadmaps, setAiRoadmaps] = useState(() => {
    const saved = readStoredJson(AI_ROADMAPS_STORAGE_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [aiQuestionsMap, setAiQuestionsMap] = useState(() => {
    const saved = readStoredJson(AI_ROADMAP_QUESTIONS_STORAGE_KEY, {});
    return saved && typeof saved === 'object' ? saved : {};
  });

  // Combine built-in tracks with any AI-generated tracks
  const allRoadmaps = useMemo(() => {
    return [...aiRoadmaps, ...CAREER_ROADMAPS];
  }, [aiRoadmaps]);

  // 2. Active Role Selection & Gemini Generator Inputs
  const [selectedRoleId, setSelectedRoleId] = useState('ml_engineer');
  const [targetRoleInput, setTargetRoleInput] = useState(
    () => resumeData?.personal?.roleTitle?.trim() || 'Cloud & DevOps Engineer'
  );
  const [customFocusInput, setCustomFocusInput] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('Mid-Level (2-4 years)');
  const [highlightCustomPanel, setHighlightCustomPanel] = useState(false);

  // 3. Gemini Request & Fallback State
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLimitFallback, setIsLimitFallback] = useState(false);
  const [lastAiMeta, setLastAiMeta] = useState(null);

  // 4. Checkpoint Questions UI State
  const [questionCategoryFilter, setQuestionCategoryFilter] = useState('all');
  const [expandedQuestionId, setExpandedQuestionId] = useState(null);
  const [copiedQuestionId, setCopiedQuestionId] = useState(null);

  // 5. Completed Skills Map (Stored in localStorage)
  const [completedSkillsMap, setCompletedSkillsMap] = useState(() => {
    const saved = readStoredJson('resumate_roadmap_progress', null);
    if (saved && typeof saved === 'object') return saved;
    return {
      ml_engineer: ['Python Basics', 'OOPs in Python', 'NumPy Arrays'],
      fullstack: ['Semantic HTML5', 'Box Model & Responsive Design', 'Flexbox & CSS Grid', 'useState & State Management'],
      java_backend: ['OOPs (Polymorphism, Inheritance, Encapsulation)', 'Java Collections Framework'],
      data_analyst: ['SELECT, WHERE, GROUP BY', 'JOINs (INNER, LEFT, FULL)'],
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem('resumate_roadmap_progress', JSON.stringify(completedSkillsMap));
    } catch {}
  }, [completedSkillsMap]);

  useEffect(() => {
    try {
      localStorage.setItem(AI_ROADMAPS_STORAGE_KEY, JSON.stringify(aiRoadmaps));
    } catch {}
  }, [aiRoadmaps]);

  useEffect(() => {
    try {
      localStorage.setItem(AI_ROADMAP_QUESTIONS_STORAGE_KEY, JSON.stringify(aiQuestionsMap));
    } catch {}
  }, [aiQuestionsMap]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Current Roadmap Object
  const currentRoadmap = useMemo(() => {
    return allRoadmaps.find((r) => r.id === selectedRoleId) || allRoadmaps[0];
  }, [allRoadmaps, selectedRoleId]);

  const activeCompletedSkills = useMemo(() => {
    return completedSkillsMap[currentRoadmap.id] || [];
  }, [completedSkillsMap, currentRoadmap.id]);

  const totalSkillsCount = useMemo(() => {
    return getRoadmapStats(currentRoadmap);
  }, [currentRoadmap]);

  const progressPercentage = useMemo(() => {
    if (totalSkillsCount === 0) return 0;
    return Math.round((activeCompletedSkills.length / totalSkillsCount) * 100);
  }, [activeCompletedSkills, totalSkillsCount]);

  // Resume Cross Check
  const userResumeSkills = useMemo(() => extractSkillsFromResume(resumeData), [resumeData]);
  const resumeCrossCheck = useMemo(
    () => crossCheckResumeWithRoadmap(userResumeSkills, currentRoadmap),
    [userResumeSkills, currentRoadmap]
  );

  // Active Checkpoint Questions (AI-generated if present and not in fallback mode, else hardcoded)
  const { activeQuestions, isUsingHardcodedQuestions } = useMemo(() => {
    const aiQs = aiQuestionsMap[currentRoadmap.id];
    if (Array.isArray(aiQs) && aiQs.length > 0) {
      return { activeQuestions: aiQs, isUsingHardcodedQuestions: false };
    }
    return {
      activeQuestions: getHardcodedQuestionsForRole(currentRoadmap.id),
      isUsingHardcodedQuestions: true,
    };
  }, [aiQuestionsMap, currentRoadmap.id]);

  const filteredQuestions = useMemo(() => {
    if (questionCategoryFilter === 'all') return activeQuestions;
    return activeQuestions.filter((q) => q.category === questionCategoryFilter);
  }, [activeQuestions, questionCategoryFilter]);

  // Milestone Badge
  const achievementBadge = useMemo(() => {
    if (progressPercentage >= 80) return { text: 'Industry Ready 🚀', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
    if (progressPercentage >= 40) return { text: 'Skilled Developer ⚡', color: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' };
    return { text: 'Fresh Explorer 🌱', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  }, [progressPercentage]);

  // Generate Personalized Roadmap & Checkpoint Questions via Gemini API
  const handleGenerateAiRoadmap = async () => {
    const trimmedRole = targetRoleInput.trim();
    if (!trimmedRole) {
      const msg = 'Please enter a target career role before generating a roadmap.';
      setErrorMessage(msg);
      setIsLimitFallback(false);
      if (addToast) addToast(msg, 'error');
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGenerating(true);
    setErrorMessage('');
    setIsLimitFallback(false);

    try {
      const result = await generateCareerRoadmap({
        targetRole: trimmedRole,
        experienceLevel,
        currentSkills: userResumeSkills,
        customFocus: customFocusInput,
        resumeSummary: resumeData?.summary || '',
        signal: controller.signal,
      });

      const { roadmap, questions, meta } = result;
      setAiRoadmaps((prev) => [roadmap, ...prev.slice(0, 5)]);
      if (questions.length > 0) {
        setAiQuestionsMap((prev) => ({ ...prev, [roadmap.id]: questions }));
        setExpandedQuestionId(questions[0].id);
      } else {
        setExpandedQuestionId(null);
      }

      setSelectedRoleId(roadmap.id);
      setQuestionCategoryFilter('all');
      setLastAiMeta(meta);

      if (addToast) {
        addToast(`Generated personalized Gemini roadmap for ${roadmap.title}!`, 'success');
      }
    } catch (error) {
      if (error?.name === 'AbortError') return;

      const msg = error?.message || 'Failed to generate career roadmap with Gemini.';
      const limitReached = isGeminiLimitError(error);
      setErrorMessage(msg);

      if (limitReached) {
        const fallback = getHardcodedRoadmapFallback(trimmedRole);
        setIsLimitFallback(true);
        setSelectedRoleId(fallback.roadmap.id);
        setQuestionCategoryFilter('all');
        setExpandedQuestionId(fallback.questions[0]?.id || null);
        // Ensure hardcoded questions are used for the fallback track if no AI questions exist
        if (addToast) {
          addToast(
            `Gemini API limit reached. Loaded hardcoded ${fallback.roadmap.title} roadmap & questions.`,
            'info'
          );
        }
      } else if (addToast) {
        addToast(msg, 'error');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectRole = (roleId) => {
    setSelectedRoleId(roleId);
    setQuestionCategoryFilter('all');
    setExpandedQuestionId(null);
  };

  const handleOpenCustomGenerator = () => {
    setHighlightCustomPanel(true);
    setTargetRoleInput('');
    targetRoleInputRef.current?.focus();
    targetRoleInputRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    setTimeout(() => setHighlightCustomPanel(false), 1800);
  };

  const handleDeleteAiRoadmap = (e, roleId) => {
    e.stopPropagation();
    setAiRoadmaps((prev) => prev.filter((r) => r.id !== roleId));
    setAiQuestionsMap((prev) => {
      const next = { ...prev };
      delete next[roleId];
      return next;
    });
    if (selectedRoleId === roleId) {
      setSelectedRoleId(CAREER_ROADMAPS[0].id);
    }
    if (addToast) addToast('Removed custom AI roadmap.', 'info');
  };

  // Toggle Skill Checkbox
  const handleToggleSkill = (skill) => {
    setCompletedSkillsMap((prev) => {
      const currentList = prev[currentRoadmap.id] || [];
      const isDone = currentList.includes(skill);
      let updated;
      if (isDone) {
        updated = currentList.filter((s) => s !== skill);
      } else {
        updated = [...currentList, skill];
        if (updated.length === totalSkillsCount) {
          confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
          if (addToast) addToast(`🏆 Congratulations! Completed 100% of ${currentRoadmap.title}!`, 'success');
        } else if (addToast) {
          addToast('Skill mastered! 🎯', 'success', 1500);
        }
      }
      return { ...prev, [currentRoadmap.id]: updated };
    });
  };

  // Reset Progress
  const handleResetProgress = () => {
    if (window.confirm(`Reset progress for ${currentRoadmap.title}?`)) {
      setCompletedSkillsMap((prev) => ({ ...prev, [currentRoadmap.id]: [] }));
      if (addToast) addToast('Progress reset', 'info');
    }
  };

  const handleCopyQuestion = (q) => {
    const text = `Question: ${q.question}\nCategory: ${q.category} | Difficulty: ${q.difficulty}\nPhase: ${q.phase}\n\nAnswer:\n${q.answer}\n\nTip:\n${q.tip}`;
    navigator.clipboard.writeText(text);
    setCopiedQuestionId(q.id);
    if (addToast) addToast('Checkpoint question & answer copied!', 'success');
    setTimeout(() => setCopiedQuestionId(null), 2000);
  };

  return (
    <div className="py-10 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8 animate-fadeIn">

      {/* 1. CLEAN & AIRY HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 text-violet-400 text-xs font-semibold mb-1">
            <Compass className="w-3.5 h-3.5" />
            <span>Gemini AI Career Roadmaps</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Step-by-Step Learning Track
          </h1>
          <p className="text-sm text-slate-400">
            Generate a personalized roadmap with Gemini AI or explore curated tracks with checkpoint questions.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleOpenCustomGenerator}
            className="px-3.5 py-1.5 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-xs font-bold text-violet-200 flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate for Custom</span>
          </button>

          <button
            type="button"
            onClick={handleResetProgress}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 flex items-center gap-1.5 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* 2. GEMINI AI ROADMAP GENERATOR PANEL */}
      <div
        className={`p-5 sm:p-6 rounded-2xl bg-[#090f1d] border shadow-lg space-y-4 transition-all ${
          highlightCustomPanel
            ? 'border-violet-400 ring-2 ring-violet-500/40'
            : 'border-violet-500/25'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-violet-300 uppercase tracking-wider">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <span>Generate Custom Roadmap with Gemini AI</span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Resume context: <strong className="text-emerald-300">{userResumeSkills.length} skills</strong> detected
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 space-y-1.5">
            <label
              htmlFor="roadmap-target-role"
              className="text-[11px] font-mono text-slate-400 uppercase flex items-center gap-1.5"
            >
              <Briefcase className="w-3 h-3 text-violet-400" />
              <span>Target Career Role</span>
            </label>
            <input
              ref={targetRoleInputRef}
              id="roadmap-target-role"
              type="text"
              value={targetRoleInput}
              onChange={(e) => setTargetRoleInput(e.target.value)}
              placeholder="e.g. Cloud & DevOps Engineer, AI Engineer..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 transition-all"
            />
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <label
              htmlFor="roadmap-experience-level"
              className="text-[11px] font-mono text-slate-400 uppercase block"
            >
              Experience Level
            </label>
            <select
              id="roadmap-experience-level"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-violet-500 transition-all"
            >
              {EXPERIENCE_LEVELS.map((level) => (
                <option key={level} value={level} className="bg-[#090f1d]">
                  {level}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGenerateAiRoadmap}
              className="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 hover:from-violet-400 hover:to-cyan-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-violet-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Custom Roadmap</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Optional Custom Focus / Topics */}
        <div className="space-y-1.5">
          <label
            htmlFor="roadmap-custom-focus"
            className="text-[11px] font-mono text-slate-400 uppercase block"
          >
            Custom Focus / Topics (Optional)
          </label>
          <input
            id="roadmap-custom-focus"
            type="text"
            value={customFocusInput}
            onChange={(e) => setCustomFocusInput(e.target.value)}
            placeholder="e.g. Kubernetes, Terraform, System Design, GraphQL..."
            className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 transition-all"
          />
        </div>

        {/* Quick Role Suggestions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500 mr-1">Try:</span>
          {QUICK_AI_ROLES.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setTargetRoleInput(role)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-mono border transition-colors ${
                targetRoleInput.trim().toLowerCase() === role.toLowerCase()
                  ? 'bg-violet-500/20 border-violet-500/40 text-violet-300 font-bold'
                  : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {role}
            </button>
          ))}
        </div>
      </div>

      {/* API Error / Limit Fallback Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-rose-200 text-xs sm:text-sm">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span>{errorMessage}</span>
              {isLimitFallback && (
                <p className="text-[11px] text-amber-300/95">
                  API limit reached — showing the hardcoded {currentRoadmap.title} roadmap and hardcoded checkpoint questions below so you can keep practicing.
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateAiRoadmap}
            className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-bold self-start sm:self-center transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* 3. ROLE TABS (AI Tracks + Built-In Tracks) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {allRoadmaps.map((role) => {
          const isSelected = currentRoadmap.id === role.id;
          const completedCount = (completedSkillsMap[role.id] || []).length;
          const total = getRoadmapStats(role);
          const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;

          return (
            <button
              key={role.id}
              type="button"
              onClick={() => handleSelectRole(role.id)}
              className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between relative group ${
                isSelected
                  ? 'bg-[#12102b] border-violet-500 shadow-xl shadow-violet-500/20 ring-1 ring-violet-500/50'
                  : 'bg-[#080d1a] border-white/10 hover:border-violet-500/30'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-2xl">{role.icon}</span>
                  {role.isAiGenerated && (
                    <div className="flex items-center gap-1">
                      <span className="px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-500/30 text-[10px] font-mono text-violet-300 font-bold">
                        AI
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label={`Remove ${role.title}`}
                        onClick={(e) => handleDeleteAiRoadmap(e, role.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            handleDeleteAiRoadmap(e, role.id);
                          }
                        }}
                        className="p-1 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-300 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </span>
                    </div>
                  )}
                </div>
                <h3 className={`text-xs sm:text-sm font-bold ${isSelected ? 'text-violet-300' : 'text-white'}`}>
                  {role.title}
                </h3>
              </div>
              <div className="pt-3 mt-2 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span className="text-emerald-400 font-semibold">{role.salary}</span>
                <span>{percent}%</span>
              </div>
            </button>
          );
        })}

        {/* Custom Role Card Button */}
        <button
          type="button"
          onClick={handleOpenCustomGenerator}
          className="p-4 rounded-2xl border border-dashed border-violet-500/40 bg-violet-500/5 hover:bg-violet-500/10 hover:border-violet-400 text-left transition-all flex flex-col justify-between"
        >
          <div className="space-y-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-violet-500/20 text-violet-300">
              <Plus className="w-4 h-4" />
            </span>
            <h3 className="text-xs sm:text-sm font-bold text-violet-200">
              Custom Role
            </h3>
          </div>
          <div className="pt-3 mt-2 border-t border-violet-500/15 flex items-center justify-between text-[11px] font-mono text-violet-300">
            <span>Gemini AI</span>
            <Sparkles className="w-3.5 h-3.5" />
          </div>
        </button>
      </div>

      {/* 4. ELEGANT & SPACIOUS PROGRESS CARD */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-[#0d1029] via-[#09152b] to-[#0d1029] border border-violet-500/30 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <span>{currentRoadmap.icon}</span>
                <span>{currentRoadmap.title}</span>
              </h2>
              {currentRoadmap.isAiGenerated && (
                <span className="px-2 py-0.5 rounded-full bg-violet-500/20 border border-violet-500/40 text-violet-300 text-[10px] font-mono font-bold">
                  {lastAiMeta?.model ? `Gemini • ${lastAiMeta.model}` : 'Gemini AI Track'}
                </span>
              )}
            </div>
            {currentRoadmap.description && (
              <p className="text-xs text-slate-400 mt-1">{currentRoadmap.description}</p>
            )}
            <p className="text-xs text-slate-400 mt-1">
              Target Salary: <strong className="text-emerald-300">{currentRoadmap.salary}</strong>
            </p>
          </div>

          <div className={`px-3 py-1 rounded-xl border text-xs font-bold font-mono self-start sm:self-auto flex items-center gap-1.5 ${achievementBadge.color}`}>
            <Trophy className="w-3.5 h-3.5" />
            <span>{achievementBadge.text}</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono text-slate-300">
            <span>Progress: {progressPercentage}%</span>
            <span>{activeCompletedSkills.length}/{totalSkillsCount} Skills Mastered</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-black/40 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </div>

        {/* Resume Matched Notice */}
        {resumeCrossCheck.masteredInResume.length > 0 && (
          <div className="pt-2 text-xs text-slate-400 flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
            <span>
              <strong className="text-emerald-300">{resumeCrossCheck.masteredInResume.length} skills</strong> already verified from your resume ({resumeCrossCheck.masteredInResume.slice(0, 4).join(', ')})
            </span>
          </div>
        )}
      </div>

      {/* 5. SPACIOUS MILESTONE PHASES */}
      <div className="space-y-6">
        {currentRoadmap.phases.map((phase, pIndex) => (
          <div key={phase.id} className="p-6 rounded-2xl bg-[#080d19] border border-white/10 space-y-5 shadow-lg">

            {/* Phase Header */}
            <div className="flex items-center gap-3 pb-3 border-b border-white/5">
              <span className="w-7 h-7 rounded-lg bg-violet-500/20 text-violet-300 font-mono text-xs font-bold flex items-center justify-center">
                0{pIndex + 1}
              </span>
              <h3 className="text-base font-bold text-white tracking-wide">
                {phase.title}
              </h3>
            </div>

            {/* Steps & Checklists */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {phase.steps.map((step) => {
                return (
                  <div key={step.id} className="p-4 rounded-xl bg-black/30 border border-white/5 space-y-3">
                    <h4 className="text-xs font-bold text-white">
                      {step.title}
                    </h4>

                    {/* Skill Checkboxes */}
                    <div className="space-y-1.5">
                      {step.skills.map((skill, sIdx) => {
                        const isDone = activeCompletedSkills.includes(skill);
                        return (
                          <div
                            key={sIdx}
                            onClick={() => handleToggleSkill(skill)}
                            className={`p-2 rounded-lg border flex items-center gap-2.5 cursor-pointer select-none transition-all ${
                              isDone
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-black/20 border-white/5 hover:border-white/10 text-slate-300'
                            }`}
                          >
                            <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center ${
                              isDone ? 'bg-emerald-500 border-emerald-400 text-slate-950' : 'border-slate-500'
                            }`}>
                              {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </div>
                            <span className={`text-xs ${isDone ? 'line-through text-slate-400' : 'text-slate-200'}`}>
                              {skill}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Learning Tip */}
                    {step.learningTips && (
                      <p className="text-[11px] text-amber-200/80 pt-1 flex items-start gap-1.5">
                        <Lightbulb className="w-3 h-3 text-amber-400 flex-shrink-0 mt-0.5" />
                        <span>{step.learningTips}</span>
                      </p>
                    )}

                    {/* Short Project Tip */}
                    {step.projectIdea && (
                      <p className="text-[11px] text-cyan-300/80 pt-0.5 flex items-start gap-1.5">
                        <FolderGit2 className="w-3 h-3 text-cyan-400 flex-shrink-0 mt-0.5" />
                        <span>Build: {step.projectIdea}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

          </div>
        ))}
      </div>

      {/* 6. ROADMAP CHECKPOINT & READINESS QUESTIONS (Gemini AI + Hardcoded Fallback) */}
      <div className="p-6 rounded-2xl bg-[#080d19] border border-white/10 space-y-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <HelpCircle className="w-4 h-4 text-cyan-400" />
              <h3 className="text-base font-bold text-white">
                Roadmap Checkpoint Questions
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                  isUsingHardcodedQuestions
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                    : 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                }`}
              >
                {isUsingHardcodedQuestions ? 'Hardcoded Fallback Set' : 'Gemini AI Tailored'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Test your readiness for <strong className="text-slate-200">{currentRoadmap.title}</strong> with milestone Q&amp;As.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['all', 'Technical', 'Conceptual', 'Scenario-Based', 'HR'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setQuestionCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                  questionCategoryFilter === cat
                    ? 'bg-violet-500 text-slate-950 font-bold'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
                }`}
              >
                {cat === 'all' ? 'All' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {filteredQuestions.map((q) => {
            const isExpanded = expandedQuestionId === q.id;
            return (
              <div
                key={q.id}
                className="rounded-xl bg-black/30 border border-white/10 overflow-hidden transition-all"
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedQuestionId(isExpanded ? null : q.id)}
                  className="w-full p-4 text-left flex items-start justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono">
                        {q.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-mono ${getDifficultyBadgeClass(
                          q.difficulty
                        )}`}
                      >
                        {q.difficulty}
                      </span>
                      {q.phase && (
                        <span className="text-[10px] font-mono text-slate-400">
                          • {q.phase}
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-white">
                      {q.question}
                    </p>
                  </div>

                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0 mt-1" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0 mt-1" />
                  )}
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-white/5 space-y-3 bg-black/20">
                    {q.answer && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold">
                          Model Answer
                        </span>
                        <p className="text-xs text-slate-300 leading-relaxed">{q.answer}</p>
                      </div>
                    )}
                    {q.tip && (
                      <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200 flex items-start gap-2">
                        <Lightbulb className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                        <span>{q.tip}</span>
                      </div>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleCopyQuestion(q)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-300 flex items-center gap-1.5 transition-colors"
                      >
                        {copiedQuestionId === q.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Q&amp;A</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}
