import { GoogleGenAI, Type } from '@google/genai';

const VALID_CATEGORIES = ['Technical', 'Conceptual', 'HR', 'Scenario-Based'];
const VALID_DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description: 'The tailored interview question text.',
          },
          category: {
            type: Type.STRING,
            enum: VALID_CATEGORIES,
            description: 'Question category: Technical, Conceptual, HR, or Scenario-Based.',
          },
          difficulty: {
            type: Type.STRING,
            enum: VALID_DIFFICULTIES,
            description: 'Question difficulty: Easy, Medium, or Hard.',
          },
          expected_topics: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Key concepts, technologies, or competencies expected in the answer.',
          },
          concept: {
            type: Type.STRING,
            description: 'A concise one-sentence summary of what the interviewer is evaluating.',
          },
          answer: {
            type: Type.STRING,
            description: 'A strong structured model answer or STAR-method talking points.',
          },
          starTip: {
            type: Type.STRING,
            description: 'Actionable recruiter or interview delivery tip.',
          },
        },
        required: [
          'question',
          'category',
          'difficulty',
          'expected_topics',
          'concept',
          'answer',
          'starTip',
        ],
      },
    },
  },
  required: ['questions'],
};

function parseRequestBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  if (typeof req.body === 'object') {
    return req.body;
  }
  return null;
}

function buildPrompt({
  jobRole,
  experienceLevel,
  resumeText,
  extractedSkills,
  previousQuestions,
  count,
}) {
  const skillsList =
    Array.isArray(extractedSkills) && extractedSkills.length > 0
      ? extractedSkills.join(', ')
      : 'None explicitly extracted';

  const trimmedResume =
    typeof resumeText === 'string' && resumeText.trim()
      ? resumeText.trim().slice(0, 12000)
      : 'No detailed resume text provided; rely on the target job role and skills.';

  const avoidBlock =
    Array.isArray(previousQuestions) && previousQuestions.length > 0
      ? `\nPREVIOUSLY GENERATED QUESTIONS (DO NOT REPEAT OR CLOSELY PARAPHRASE ANY OF THESE):\n${previousQuestions
          .slice(0, 20)
          .map((q, idx) => `${idx + 1}. ${q}`)
          .join('\n')}\n`
      : '';

  return `You are a senior technical interviewer and career coach. Generate ${count} unique, realistic, high-signal interview questions tailored specifically to this candidate.

CANDIDATE & ROLE CONTEXT:
- Target Job Role: ${jobRole}
- Target Experience Level: ${experienceLevel}
- Extracted Skills: ${skillsList}
- Generation Timestamp / Seed: ${new Date().toISOString()}

CANDIDATE RESUME:
"""
${trimmedResume}
"""
${avoidBlock}
REQUIREMENTS:
1. Tailor questions directly to the target job role ("${jobRole}"), the candidate's resume experience/projects, and their extracted skills.
2. Include a balanced mix across all four categories:
   - "Technical" (hands-on coding, architecture, frameworks, debugging, tools from their stack)
   - "Conceptual" (core fundamentals, design principles, trade-offs)
   - "HR" (behavioral, collaboration, ownership, conflict resolution, role motivation)
   - "Scenario-Based" (real-world production incidents, system scaling, ambiguous product/engineering decisions)
3. Scale complexity to "${experienceLevel}", while spanning "Easy", "Medium", and "Hard" difficulty levels appropriately (for Entry-Level lean Easy/Medium with 1-2 Hard stretch questions; for Mid-Level balance Easy/Medium/Hard; for Senior/Lead emphasize Medium and Hard architectural/leadership depth).
4. Ensure every question is unique, specific, and non-generic. Reference specific technologies, projects, or responsibilities from the resume when relevant.
5. Return ONLY valid JSON matching the schema with:
   - question: clear interview question
   - category: one of "Technical", "Conceptual", "HR", "Scenario-Based"
   - difficulty: one of "Easy", "Medium", "Hard"
   - expected_topics: 2 to 5 concise topic tags (e.g., ["Java", "Concurrency", "Thread Pools"])
   - concept: 1-sentence summary of what the interviewer is testing
   - answer: detailed, practical model answer (use STAR format for HR/Scenario-Based)
   - starTip: concise insider tip for delivering a standout answer`;
}

function validateGeminiPayload(payload) {
  if (!payload || !Array.isArray(payload.questions) || payload.questions.length === 0) {
    throw new Error('Gemini returned an empty or malformed questions list.');
  }

  const normalized = payload.questions
    .filter((item) => item && typeof item.question === 'string' && item.question.trim())
    .map((item) => ({
      question: item.question.trim(),
      category: VALID_CATEGORIES.includes(item.category) ? item.category : 'Technical',
      difficulty: VALID_DIFFICULTIES.includes(item.difficulty) ? item.difficulty : 'Medium',
      expected_topics: Array.isArray(item.expected_topics)
        ? item.expected_topics
            .filter((topic) => typeof topic === 'string' && topic.trim())
            .map((topic) => topic.trim())
            .slice(0, 6)
        : [],
      concept: typeof item.concept === 'string' ? item.concept.trim() : '',
      answer: typeof item.answer === 'string' ? item.answer.trim() : '',
      starTip: typeof item.starTip === 'string' ? item.starTip.trim() : '',
    }));

  if (normalized.length === 0) {
    throw new Error('Gemini response did not contain any valid question objects.');
  }

  return normalized;
}

function extractErrorInfo(error) {
  const rawMessage = typeof error?.message === 'string' ? error.message : 'Unknown Gemini API error';
  let status = error?.status || error?.statusCode;
  let message = rawMessage;
  let apiStatus = '';

  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const errObj = parsed?.error || parsed;
      if (typeof errObj?.code === 'number') status = status || errObj.code;
      if (typeof errObj?.message === 'string' && errObj.message.trim()) {
        message = errObj.message.trim();
      }
      if (typeof errObj?.status === 'string') apiStatus = errObj.status;
    } catch {}
  }

  return { status, apiStatus, message, rawMessage };
}

function isRetryableModelError(error) {
  const { status, apiStatus, message } = extractErrorInfo(error);
  if (error?.name === 'AbortError' || error?.name === 'TimeoutError') return true;
  if ([404, 408, 429, 500, 502, 503, 504].includes(status)) return true;
  if (['UNAVAILABLE', 'RESOURCE_EXHAUSTED', 'INTERNAL', 'NOT_FOUND', 'DEADLINE_EXCEEDED'].includes(apiStatus)) {
    return true;
  }
  return /high demand|unavailable|overloaded|try again later|rate limit|quota|not found|timeout|timed out|abort|deadline|fetch failed|econnreset/i.test(
    message
  );
}

function mapGeminiError(error) {
  const { status, apiStatus, message } = extractErrorInfo(error);

  if (
    status === 401 ||
    status === 403 ||
    /api key|api_key|unauthorized|permission denied/i.test(message)
  ) {
    return {
      statusCode: 401,
      message: 'Invalid or unauthorized Gemini API key. Check GEMINI_API_KEY in your environment.',
    };
  }

  if (
    status === 503 ||
    apiStatus === 'UNAVAILABLE' ||
    /high demand|unavailable|overloaded/i.test(message)
  ) {
    return {
      statusCode: 503,
      message: 'Gemini is temporarily experiencing high demand. Please click Retry in a few seconds.',
    };
  }

  if (status === 429 || /quota|rate limit|resource_exhausted/i.test(message)) {
    return {
      statusCode: 429,
      message: 'Gemini API rate limit or quota exceeded. Please wait a moment and try again.',
    };
  }

  if (status >= 400 && status < 500) {
    return {
      statusCode: status,
      message,
    };
  }

  return {
    statusCode: 502,
    message: `Failed to generate interview questions from Gemini: ${message}`,
  };
}

async function generateWithFallback(ai, prompt, modelsToTry) {
  let lastError = null;

  for (let i = 0; i < modelsToTry.length; i += 1) {
    const model = modelsToTry[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.9,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      });
      return { response, model };
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) {
        throw err;
      }
    }
  }

  throw lastError || new Error('All Gemini models failed to respond.');
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return res.status(500).json({
      error:
        'GEMINI_API_KEY is not configured. Add a valid key to .env (locally) or Vercel Environment Variables.',
    });
  }

  const body = parseRequestBody(req);
  if (body === null) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  const jobRole = typeof body.jobRole === 'string' ? body.jobRole.trim() : '';
  if (!jobRole) {
    return res.status(400).json({ error: 'jobRole is required to generate interview questions.' });
  }

  const experienceLevel =
    typeof body.experienceLevel === 'string' && body.experienceLevel.trim()
      ? body.experienceLevel.trim()
      : 'Mid-Level (2-4 years)';

  const resumeText = typeof body.resumeText === 'string' ? body.resumeText : '';
  const extractedSkills = Array.isArray(body.extractedSkills)
    ? body.extractedSkills.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
    : [];
  const previousQuestions = Array.isArray(body.previousQuestions)
    ? body.previousQuestions.filter((q) => typeof q === 'string' && q.trim())
    : [];

  const parsedCount = Number.parseInt(body.count, 10);
  const count = Number.isFinite(parsedCount) ? Math.min(Math.max(parsedCount, 4), 12) : 8;
  const modelsToTry = Array.from(
    new Set(
      [
        (process.env.GEMINI_MODEL || '').trim(),
        'gemini-3.5-flash-lite',
        'gemini-3.1-flash-lite',
        'gemini-3.8-flash',
      ].filter(Boolean)
    )
  );

  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 15000 } });
    const prompt = buildPrompt({
      jobRole,
      experienceLevel,
      resumeText,
      extractedSkills,
      previousQuestions,
      count,
    });

    const { response, model } = await generateWithFallback(ai, prompt, modelsToTry);

    const rawText = typeof response?.text === 'string' ? response.text.trim() : '';
    if (!rawText) {
      throw new Error('Gemini returned an empty response.');
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error('Gemini returned invalid JSON output.');
    }

    const questions = validateGeminiPayload(parsed);

    return res.status(200).json({
      questions,
      meta: {
        model,
        jobRole,
        experienceLevel,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    const mapped = mapGeminiError(error);
    return res.status(mapped.statusCode).json({ error: mapped.message });
  }
}
