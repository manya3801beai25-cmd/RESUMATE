import { Type } from '@google/genai';
import {
  generateStructuredJson,
  mapGeminiError,
  prepareGeminiPostRequest,
} from './_lib/geminiClient.js';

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

export default async function handler(req, res) {
  const prepared = prepareGeminiPostRequest(req, res);
  if (!prepared) return;

  const { body, apiKey, modelsToTry } = prepared;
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

  try {
    const prompt = buildPrompt({
      jobRole,
      experienceLevel,
      resumeText,
      extractedSkills,
      previousQuestions,
      count,
    });

    const { data: parsed, model } = await generateStructuredJson({
      apiKey,
      modelsToTry,
      prompt,
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.9,
    });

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
    const mapped = mapGeminiError(error, 'generate interview questions from Gemini');
    return res.status(mapped.statusCode).json({ error: mapped.message });
  }
}
