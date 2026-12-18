const VALID_CATEGORIES = new Set(['Technical', 'Conceptual', 'HR', 'Scenario-Based']);
const VALID_DIFFICULTIES = new Set(['Easy', 'Medium', 'Hard']);

const CATEGORY_LABELS = {
  Technical: '💻 Technical',
  Conceptual: '🧠 Conceptual',
  HR: '🤝 HR & Behavioral',
  'Scenario-Based': '⚡ Scenario-Based',
};

/**
 * Validates and normalizes the structured JSON payload returned by /api/generate-questions.
 */
export function validateQuestionsResponse(data) {
  if (!data || !Array.isArray(data.questions) || data.questions.length === 0) {
    throw new Error('The AI service returned an invalid or empty question list.');
  }

  const batchTimestamp = Date.now();
  const normalized = data.questions
    .filter((item) => item && typeof item.question === 'string' && item.question.trim().length > 0)
    .map((item, index) => {
      const category = VALID_CATEGORIES.has(item.category) ? item.category : 'Technical';
      const difficulty = VALID_DIFFICULTIES.has(item.difficulty) ? item.difficulty : 'Medium';
      const expectedTopics = Array.isArray(item.expected_topics)
        ? item.expected_topics
            .filter((topic) => typeof topic === 'string' && topic.trim().length > 0)
            .map((topic) => topic.trim())
        : [];

      return {
        id: `gemini-${batchTimestamp}-${index}-${Math.random().toString(36).slice(2, 7)}`,
        question: item.question.trim(),
        category,
        categoryLabel: CATEGORY_LABELS[category] || category,
        difficulty,
        expected_topics: expectedTopics,
        concept:
          typeof item.concept === 'string' && item.concept.trim()
            ? item.concept.trim()
            : expectedTopics.length > 0
              ? `Evaluates: ${expectedTopics.join(', ')}`
              : `Assesses ${category.toLowerCase()} readiness for this role.`,
        answer:
          typeof item.answer === 'string' && item.answer.trim()
            ? item.answer.trim()
            : expectedTopics.length > 0
              ? `Cover these core points clearly: ${expectedTopics.join(', ')}.`
              : 'Structure your response clearly with concrete technical reasoning and measurable outcomes.',
        starTip:
          typeof item.starTip === 'string' && item.starTip.trim()
            ? item.starTip.trim()
            : 'Tie your explanation back to real projects and quantifiable results from your resume.',
      };
    });

  if (normalized.length === 0) {
    throw new Error('No valid interview questions were found in the Gemini response.');
  }

  return {
    questions: normalized,
    meta: data.meta || null,
  };
}

/**
 * Shared POST helper for /api/* serverless Gemini endpoints.
 */
async function postGeminiApi(endpoint, body, { signal, unreachableMessage, actionLabel }) {
  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      unreachableMessage ||
        'Unable to reach the AI service. Please check your connection or local dev server.'
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Server returned an invalid response (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const error = new Error(
      payload?.error || `Failed to ${actionLabel} (HTTP ${response.status}).`
    );
    error.status = response.status;
    throw error;
  }

  return payload;
}

/**
 * Requests dynamically generated interview questions from the serverless /api/generate-questions endpoint.
 */
export async function generateInterviewQuestions({
  jobRole,
  experienceLevel,
  resumeText,
  extractedSkills,
  previousQuestions = [],
  count = 8,
  signal,
}) {
  if (!jobRole || !jobRole.trim()) {
    throw new Error('Please specify a target job role before generating questions.');
  }

  const payload = await postGeminiApi(
    '/api/generate-questions',
    {
      jobRole: jobRole.trim(),
      experienceLevel,
      resumeText: resumeText || '',
      extractedSkills: Array.isArray(extractedSkills) ? extractedSkills : [],
      previousQuestions: Array.isArray(previousQuestions) ? previousQuestions : [],
      count,
    },
    {
      signal,
      unreachableMessage:
        'Unable to reach the interview question API. Please check your connection or local dev server.',
      actionLabel: 'generate interview questions',
    }
  );

  return validateQuestionsResponse(payload);
}

/**
 * Requests an AI-tailored cover letter from /api/generate-cover-letter.
 */
export async function generateAiCoverLetter({
  candidateName,
  candidateEmail,
  candidatePhone,
  targetRole,
  companyName,
  hiringManager,
  keySkills,
  yearsOfExperience,
  keyAchievement,
  tone = 'professional',
  resumeSummary = '',
  signal,
}) {
  if (!companyName?.trim() || !targetRole?.trim()) {
    throw new Error('Please provide both target company and job title.');
  }

  const payload = await postGeminiApi(
    '/api/generate-cover-letter',
    {
      candidateName,
      candidateEmail,
      candidatePhone,
      targetRole: targetRole.trim(),
      companyName: companyName.trim(),
      hiringManager,
      keySkills: Array.isArray(keySkills) ? keySkills : [],
      yearsOfExperience,
      keyAchievement,
      tone,
      resumeSummary,
    },
    {
      signal,
      unreachableMessage:
        'Unable to reach the Cover Letter AI API. Please check your connection or local dev server.',
      actionLabel: 'generate cover letter',
    }
  );

  if (!payload?.fullLetter || typeof payload.fullLetter !== 'string') {
    throw new Error('The AI service returned an invalid cover letter response.');
  }

  return payload;
}

/**
 * Requests AI LinkedIn headline & About optimization from /api/optimize-linkedin.
 */
export async function optimizeLinkedInWithAi({
  targetRole,
  headline,
  skills,
  resumeSummary = '',
  signal,
}) {
  if (!targetRole?.trim()) {
    throw new Error('Please enter a target job title before optimizing.');
  }

  const payload = await postGeminiApi(
    '/api/optimize-linkedin',
    {
      targetRole: targetRole.trim(),
      headline: headline || '',
      skills: Array.isArray(skills) ? skills : [],
      resumeSummary,
    },
    {
      signal,
      unreachableMessage:
        'Unable to reach the LinkedIn Optimizer AI API. Please check your connection or local dev server.',
      actionLabel: 'optimize LinkedIn profile',
    }
  );

  if (
    !Array.isArray(payload?.generatedHeadlines) ||
    payload.generatedHeadlines.length === 0 ||
    typeof payload?.generatedAbout !== 'string'
  ) {
    throw new Error('The AI service returned an incomplete LinkedIn optimization response.');
  }

  return payload;
}

/**
 * Returns true when an error indicates Gemini rate limits, quota exhaustion, or transient high demand.
 */
export function isGeminiLimitError(error) {
  if (error?.status === 429 || error?.status === 503) return true;
  const message = typeof error?.message === 'string' ? error.message : '';
  return /rate limit|quota|resource_exhausted|429|too many requests|api limit|high demand|overloaded|unavailable/i.test(
    message
  );
}

/**
 * Validates and normalizes the structured JSON payload returned by /api/generate-roadmap.
 */
export function validateRoadmapResponse(data) {
  const rawRoadmap = data?.roadmap;
  if (!rawRoadmap || !Array.isArray(rawRoadmap.phases) || rawRoadmap.phases.length === 0) {
    throw new Error('The AI service returned an invalid or empty career roadmap.');
  }

  const timestamp = Date.now();
  const normalizedPhases = rawRoadmap.phases
    .map((phase, pIndex) => {
      if (!phase || typeof phase.title !== 'string' || !phase.title.trim()) return null;
      const steps = Array.isArray(phase.steps)
        ? phase.steps
            .map((step, sIndex) => {
              if (!step || typeof step.title !== 'string' || !step.title.trim()) return null;
              const skills = Array.isArray(step.skills)
                ? step.skills.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
                : [];
              if (skills.length === 0) return null;
              return {
                id: step.id || `ai-p${pIndex + 1}-s${sIndex + 1}-${timestamp}`,
                title: step.title.trim(),
                skills,
                learningTips:
                  typeof step.learningTips === 'string' ? step.learningTips.trim() : '',
                projectIdea:
                  typeof step.projectIdea === 'string' ? step.projectIdea.trim() : '',
              };
            })
            .filter(Boolean)
        : [];

      if (steps.length === 0) return null;
      return {
        id: phase.id || `ai-p${pIndex + 1}-${timestamp}`,
        title: phase.title.trim(),
        steps,
      };
    })
    .filter(Boolean);

  if (normalizedPhases.length === 0) {
    throw new Error('No valid phases or skills were found in the Gemini roadmap response.');
  }

  const roadmap = {
    id:
      typeof rawRoadmap.id === 'string' && rawRoadmap.id.trim()
        ? rawRoadmap.id.trim()
        : `ai_roadmap_${timestamp}`,
    title:
      typeof rawRoadmap.title === 'string' && rawRoadmap.title.trim()
        ? rawRoadmap.title.trim()
        : 'AI Career Roadmap',
    icon:
      typeof rawRoadmap.icon === 'string' && rawRoadmap.icon.trim()
        ? rawRoadmap.icon.trim()
        : '🧭',
    category:
      typeof rawRoadmap.category === 'string' && rawRoadmap.category.trim()
        ? rawRoadmap.category.trim()
        : 'AI Personalized Track',
    salary:
      typeof rawRoadmap.salary === 'string' && rawRoadmap.salary.trim()
        ? rawRoadmap.salary.trim()
        : 'Competitive Market Band',
    description:
      typeof rawRoadmap.description === 'string' ? rawRoadmap.description.trim() : '',
    isAiGenerated: true,
    phases: normalizedPhases,
  };

  const questions = Array.isArray(data.questions)
    ? data.questions
        .filter((q) => q && typeof q.question === 'string' && q.question.trim())
        .map((q, index) => ({
          id: q.id || `ai-rq-${timestamp}-${index}`,
          question: q.question.trim(),
          category: VALID_CATEGORIES.has(q.category) ? q.category : 'Technical',
          difficulty: VALID_DIFFICULTIES.has(q.difficulty) ? q.difficulty : 'Medium',
          phase: typeof q.phase === 'string' && q.phase.trim() ? q.phase.trim() : 'Core Milestone',
          answer: typeof q.answer === 'string' ? q.answer.trim() : '',
          tip: typeof q.tip === 'string' ? q.tip.trim() : '',
        }))
    : [];

  return {
    roadmap,
    questions,
    meta: data.meta || null,
  };
}

/**
 * Requests a personalized career roadmap and checkpoint questions from /api/generate-roadmap.
 */
export async function generateCareerRoadmap({
  targetRole,
  experienceLevel = 'Mid-Level (2-4 years)',
  currentSkills = [],
  customFocus = '',
  resumeSummary = '',
  signal,
}) {
  if (!targetRole || !targetRole.trim()) {
    throw new Error('Please enter a target career role before generating a roadmap.');
  }

  const payload = await postGeminiApi(
    '/api/generate-roadmap',
    {
      targetRole: targetRole.trim(),
      experienceLevel,
      currentSkills: Array.isArray(currentSkills) ? currentSkills : [],
      customFocus: typeof customFocus === 'string' ? customFocus.trim() : '',
      resumeSummary: resumeSummary || '',
    },
    {
      signal,
      unreachableMessage:
        'Unable to reach the Career Roadmap AI API. Please check your connection or local dev server.',
      actionLabel: 'generate career roadmap',
    }
  );

  return validateRoadmapResponse(payload);
}

/**
 * Requests an insider mentor reply from /api/mentor-chat.
 */
export async function sendMentorChatMessage({
  mentor,
  userMessage,
  candidateName = '',
  candidateRole = '',
  candidateSkills = [],
  signal,
}) {
  if (!mentor?.name || !userMessage?.trim()) {
    throw new Error('Please enter a message for your mentor.');
  }

  const payload = await postGeminiApi(
    '/api/mentor-chat',
    {
      mentor,
      userMessage: userMessage.trim(),
      candidateName,
      candidateRole,
      candidateSkills: Array.isArray(candidateSkills) ? candidateSkills : [],
    },
    {
      signal,
      unreachableMessage: 'Unable to reach Mentor Chat AI service.',
      actionLabel: 'send mentor chat message',
    }
  );

  if (typeof payload?.reply !== 'string' || !payload.reply.trim()) {
    throw new Error('Mentor AI service returned an empty reply.');
  }

  return payload;
}
