import { Type } from '@google/genai';
import {
  generateStructuredJson,
  mapGeminiError,
  prepareGeminiPostRequest,
} from './_lib/geminiClient.js';

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Helpful, realistic, insider mentor reply answering the candidate doubt.',
    },
    followUpSuggestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 3 short follow-up questions the applicant can ask next.',
    },
  },
  required: ['reply', 'followUpSuggestions'],
};

function buildPrompt({ mentor, userMessage, candidateName, candidateRole, candidateSkills }) {
  const skillsText =
    Array.isArray(candidateSkills) && candidateSkills.length > 0
      ? candidateSkills.slice(0, 12).join(', ')
      : 'Not specified';

  return `You are ${mentor.name}, currently working as a ${mentor.role} at ${mentor.company} (${mentor.experience || '4+ yrs'} experience).
You are mentoring a job applicant in a 1:1 doubt-clearing chat inside RESUMATE.

YOUR INSIDER PROFILE:
- Expertise: ${(mentor.expertise || []).join(', ')}
- Company Interview Insight: ${mentor.interviewInsights || 'Focus on fundamentals and real project impact.'}

APPLICANT CONTEXT:
- Name: ${candidateName || 'Candidate'}
- Target Role: ${candidateRole || mentor.role}
- Applicant Skills: ${skillsText}

APPLICANT MESSAGE:
"${userMessage}"

INSTRUCTIONS:
1. Reply in a warm, practical, honest insider tone (60–130 words) directly answering their question about ${mentor.company}, ${mentor.role}, interview preparation, or resume strategy.
2. Give concrete, actionable advice—not generic fluff. Mention scheduling a 1:1 face-to-face meeting when deep mock practice or resume review would help.
3. Provide 2 to 3 concise follow-up question suggestions.`;
}

export default async function handler(req, res) {
  const prepared = prepareGeminiPostRequest(req, res);
  if (!prepared) return;

  const { body, apiKey, modelsToTry } = prepared;
  const mentor = body.mentor && typeof body.mentor === 'object' ? body.mentor : null;
  const userMessage = typeof body.userMessage === 'string' ? body.userMessage.trim() : '';

  if (!mentor || !mentor.name || !mentor.company || !mentor.role || !userMessage) {
    return res
      .status(400)
      .json({ error: 'mentor details and userMessage are required for mentor chat.' });
  }

  try {
    const prompt = buildPrompt({
      mentor,
      userMessage,
      candidateName: typeof body.candidateName === 'string' ? body.candidateName.trim() : '',
      candidateRole: typeof body.candidateRole === 'string' ? body.candidateRole.trim() : '',
      candidateSkills: Array.isArray(body.candidateSkills) ? body.candidateSkills : [],
    });

    const { data: parsed, model } = await generateStructuredJson({
      apiKey,
      modelsToTry,
      prompt,
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.75,
      timeout: 15000,
    });

    const reply = typeof parsed?.reply === 'string' ? parsed.reply.trim() : '';
    if (!reply) {
      throw new Error('Gemini returned an empty mentor reply.');
    }

    const followUpSuggestions = Array.isArray(parsed.followUpSuggestions)
      ? parsed.followUpSuggestions.filter((s) => typeof s === 'string' && s.trim()).slice(0, 3)
      : [];

    return res.status(200).json({
      reply,
      followUpSuggestions,
      meta: {
        model,
        mentorId: mentor.id || '',
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    const mapped = mapGeminiError(error, 'generate mentor reply from Gemini');
    return res.status(mapped.statusCode).json({ error: mapped.message });
  }
}
