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
  language = 'en',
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
      language,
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
