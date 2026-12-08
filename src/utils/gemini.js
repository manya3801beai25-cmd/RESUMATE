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

  let response;
  try {
    response = await fetch('/api/generate-questions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jobRole: jobRole.trim(),
        experienceLevel,
        resumeText: resumeText || '',
        extractedSkills: Array.isArray(extractedSkills) ? extractedSkills : [],
        previousQuestions: Array.isArray(previousQuestions) ? previousQuestions : [],
        count,
      }),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      'Unable to reach the interview question API. Please check your connection or local dev server.'
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Server returned an invalid response (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(
      payload?.error || `Failed to generate interview questions (HTTP ${response.status}).`
    );
  }

  return validateQuestionsResponse(payload);
}
