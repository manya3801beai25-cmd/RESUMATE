import { Type } from '@google/genai';
import {
  generateStructuredJson,
  mapGeminiError,
  prepareGeminiPostRequest,
} from './_lib/geminiClient.js';

const TONE_GUIDELINES = {
  professional: 'Polished, concise, corporate-ready, and confident without fluff.',
  energetic: 'High-energy, startup-friendly, outcome-driven, and proactive.',
  executive: 'Strategic, leadership-focused, business-ROI oriented, and authoritative.',
  creative: 'Story-driven, human-centered, product-minded, and memorable.',
};

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    subjectLine: {
      type: Type.STRING,
      description: 'A crisp email subject or Re: line for the cover letter.',
    },
    body: {
      type: Type.STRING,
      description:
        'The cover letter body starting with the greeting (e.g., Dear Hiring Team,) and ending with the closing paragraph before Sincerely.',
    },
    keyHighlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 4 brief bullet takeaways of what makes this letter strong.',
    },
  },
  required: ['subjectLine', 'body', 'keyHighlights'],
};

function buildPrompt({
  candidateName,
  targetRole,
  companyName,
  hiringManager,
  keySkills,
  yearsOfExperience,
  keyAchievement,
  tone,
  resumeSummary,
}) {
  const toneGuide = TONE_GUIDELINES[tone] || TONE_GUIDELINES.professional;
  const skillsText =
    Array.isArray(keySkills) && keySkills.length > 0
      ? keySkills.slice(0, 10).join(', ')
      : 'Full-stack software engineering';

  return `You are an expert technical recruiter and executive career writer. Write a tailored, ATS-friendly cover letter.

CANDIDATE & OPPORTUNITY DETAILS:
- Candidate Name: ${candidateName}
- Target Role: ${targetRole}
- Target Company: ${companyName}
- Hiring Manager / Addressee: ${hiringManager}
- Experience: ${yearsOfExperience} years
- Core Skills: ${skillsText}
- Key Achievement to Highlight: ${keyAchievement}
- Resume Summary Context: ${resumeSummary || 'Not provided'}
- Requested Tone (${tone}): ${toneGuide}

REQUIREMENTS:
1. Write a realistic, 3-to-4 paragraph cover letter body (220 to 320 words) that weaves in the candidate's actual skills, experience, and key achievement naturally—avoid generic clichés.
2. Start the body with "Dear ${hiringManager}," and end cleanly after the closing thank-you paragraph (do NOT include "Sincerely" or contact header—the caller adds those).
3. Match the "${tone}" tone cleanly.
4. Provide 2 to 4 concise "keyHighlights" describing the positioning strategy used.`;
}

export default async function handler(req, res) {
  const prepared = prepareGeminiPostRequest(req, res);
  if (!prepared) return;

  const { body, apiKey, modelsToTry } = prepared;
  const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';
  const targetRole = typeof body.targetRole === 'string' ? body.targetRole.trim() : '';

  if (!companyName || !targetRole) {
    return res
      .status(400)
      .json({ error: 'Both companyName and targetRole are required to generate a cover letter.' });
  }

  const candidateName =
    typeof body.candidateName === 'string' && body.candidateName.trim()
      ? body.candidateName.trim()
      : 'Candidate';
  const candidateEmail =
    typeof body.candidateEmail === 'string' ? body.candidateEmail.trim() : '';
  const candidatePhone =
    typeof body.candidatePhone === 'string' ? body.candidatePhone.trim() : '';
  const hiringManager =
    typeof body.hiringManager === 'string' && body.hiringManager.trim()
      ? body.hiringManager.trim()
      : 'Hiring Team';
  const yearsOfExperience =
    typeof body.yearsOfExperience === 'string' && body.yearsOfExperience.trim()
      ? body.yearsOfExperience.trim()
      : '3+';
  const keyAchievement =
    typeof body.keyAchievement === 'string' && body.keyAchievement.trim()
      ? body.keyAchievement.trim()
      : 'delivered scalable production features with measurable user impact';
  const tone = TONE_GUIDELINES[body.tone] ? body.tone : 'professional';
  const resumeSummary =
    typeof body.resumeSummary === 'string' ? body.resumeSummary.trim().slice(0, 1500) : '';
  const keySkills = Array.isArray(body.keySkills)
    ? body.keySkills.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
    : [];

  try {
    const prompt = buildPrompt({
      candidateName,
      targetRole,
      companyName,
      hiringManager,
      keySkills,
      yearsOfExperience,
      keyAchievement,
      tone,
      resumeSummary,
    });

    const { data: parsed, model } = await generateStructuredJson({
      apiKey,
      modelsToTry,
      prompt,
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.75,
    });

    const letterBody = typeof parsed?.body === 'string' ? parsed.body.trim() : '';
    if (!letterBody) {
      throw new Error('Gemini returned an empty cover letter body.');
    }

    const today = new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const contactLine = [candidateEmail, candidatePhone].filter(Boolean).join(' | ');
    const subjectLine =
      typeof parsed.subjectLine === 'string' && parsed.subjectLine.trim()
        ? parsed.subjectLine.trim()
        : `Application for ${targetRole}`;

    const fullLetter = [
      candidateName,
      contactLine,
      today,
      '',
      `${companyName} Recruiting Team`,
      `Attn: ${hiringManager}`,
      '',
      `Re: ${subjectLine}`,
      '',
      letterBody,
      '',
      'Sincerely,',
      '',
      candidateName,
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');

    return res.status(200).json({
      fullLetter,
      body: letterBody,
      subjectLine,
      keyHighlights: Array.isArray(parsed.keyHighlights)
        ? parsed.keyHighlights.filter((item) => typeof item === 'string' && item.trim()).slice(0, 4)
        : [],
      meta: {
        model,
        tone,
        companyName,
        targetRole,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    const mapped = mapGeminiError(error, 'generate cover letter from Gemini');
    return res.status(mapped.statusCode).json({ error: mapped.message });
  }
}
