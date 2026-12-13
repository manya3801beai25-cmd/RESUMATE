import { Type } from '@google/genai';
import {
  generateStructuredJson,
  mapGeminiError,
  prepareGeminiPostRequest,
} from './_lib/geminiClient.js';

const LANGUAGE_NAMES = {
  en: 'English',
  hi: 'Hindi (Devanagari script)',
  pa: 'Punjabi (Gurmukhi script)',
};

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    overallScore: {
      type: Type.INTEGER,
      description: 'Recruiter search optimization score from 20 to 99.',
    },
    headlineFeedback: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 4 specific actionable critiques of the current LinkedIn headline.',
    },
    generatedHeadlines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING },
          description: { type: Type.STRING },
          headline: { type: Type.STRING },
        },
        required: ['type', 'description', 'headline'],
      },
      description: '3 distinct recruiter-optimized LinkedIn headline variations under 220 characters each.',
    },
    generatedAbout: {
      type: Type.STRING,
      description: 'A compelling, structured recruiter-ready LinkedIn About section.',
    },
  },
  required: ['overallScore', 'headlineFeedback', 'generatedHeadlines', 'generatedAbout'],
};

function buildPrompt({ targetRole, headline, skills, resumeSummary, language }) {
  const outputLanguage = LANGUAGE_NAMES[language] || LANGUAGE_NAMES.en;
  const skillsText =
    Array.isArray(skills) && skills.length > 0 ? skills.join(', ') : 'React, TypeScript, Node.js';

  return `You are a technical recruiter and LinkedIn SEO specialist. Audit the user's current LinkedIn headline and generate optimized recruiter-ready headlines and an About summary.

CANDIDATE INPUT:
- Target Job Title: ${targetRole}
- Current Headline: ${headline || '(empty)'}
- Candidate Skills: ${skillsText}
- Resume Summary Context: ${resumeSummary || 'Not provided'}
- Preferred Language for generated About section: ${outputLanguage}

REQUIREMENTS:
1. Score the current headline realistically between 20 and 99 ("overallScore") based on keyword relevance, clarity, value proposition, and recruiter searchability.
2. Provide 2 to 4 concise, concrete "headlineFeedback" bullets tailored to their actual headline.
3. Generate 3 distinct "generatedHeadlines" (each <= 200 characters) tailored to "${targetRole}" and their actual skills—do NOT invent fake metrics if none were provided; use strong role/stack/value positioning instead.
4. Write a well-structured "generatedAbout" section in ${outputLanguage} (120–220 words) with clear sections and a Call-To-Action at the end.`;
}

export default async function handler(req, res) {
  const prepared = prepareGeminiPostRequest(req, res);
  if (!prepared) return;

  const { body, apiKey, modelsToTry } = prepared;
  const targetRole = typeof body.targetRole === 'string' ? body.targetRole.trim() : '';
  const headline = typeof body.headline === 'string' ? body.headline.trim() : '';

  if (!targetRole) {
    return res
      .status(400)
      .json({ error: 'targetRole is required to optimize your LinkedIn profile.' });
  }

  const skills = Array.isArray(body.skills)
    ? body.skills.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
    : [];
  const resumeSummary =
    typeof body.resumeSummary === 'string' ? body.resumeSummary.trim().slice(0, 1500) : '';
  const language = LANGUAGE_NAMES[body.language] ? body.language : 'en';

  try {
    const prompt = buildPrompt({
      targetRole,
      headline,
      skills,
      resumeSummary,
      language,
    });

    const { data: parsed, model } = await generateStructuredJson({
      apiKey,
      modelsToTry,
      prompt,
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.75,
    });

    const headlines = Array.isArray(parsed?.generatedHeadlines)
      ? parsed.generatedHeadlines
          .filter((item) => item && typeof item.headline === 'string' && item.headline.trim())
          .map((item) => ({
            type: typeof item.type === 'string' && item.type.trim() ? item.type.trim() : 'AI Variation',
            description: typeof item.description === 'string' ? item.description.trim() : '',
            headline: item.headline.trim().slice(0, 220),
          }))
      : [];

    if (headlines.length === 0 || typeof parsed?.generatedAbout !== 'string' || !parsed.generatedAbout.trim()) {
      throw new Error('Gemini returned an incomplete LinkedIn optimization payload.');
    }

    const scoreNum = Number(parsed.overallScore);
    const overallScore = Number.isFinite(scoreNum)
      ? Math.max(20, Math.min(99, Math.round(scoreNum)))
      : 75;

    return res.status(200).json({
      overallScore,
      headlineFeedback: Array.isArray(parsed.headlineFeedback)
        ? parsed.headlineFeedback.filter((fb) => typeof fb === 'string' && fb.trim()).slice(0, 4)
        : [],
      generatedHeadlines: headlines,
      generatedAbout: parsed.generatedAbout.trim(),
      meta: {
        model,
        targetRole,
        language,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    const mapped = mapGeminiError(error, 'optimize LinkedIn profile with Gemini');
    return res.status(mapped.statusCode).json({ error: mapped.message });
  }
}
