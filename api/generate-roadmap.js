import { Type } from '@google/genai';
import {
  generateStructuredJson,
  mapGeminiError,
  prepareGeminiPostRequest,
} from './_lib/geminiClient.js';

const VALID_CATEGORIES = ['Technical', 'Conceptual', 'Scenario-Based', 'HR'];
const VALID_DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    roadmap: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Clean career track title (e.g., Cloud & DevOps Engineer).',
        },
        icon: {
          type: Type.STRING,
          description: 'A single relevant emoji icon for the career track.',
        },
        category: {
          type: Type.STRING,
          description: 'Domain category (e.g., Cloud & Platform Engineering).',
        },
        salary: {
          type: Type.STRING,
          description: 'Realistic salary range label (e.g., ₹12 - 28 LPA).',
        },
        description: {
          type: Type.STRING,
          description: 'Concise 1-2 sentence overview of what this roadmap covers.',
        },
        phases: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Phase title starting with "Phase N: ...".',
              },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: {
                      type: Type.STRING,
                      description: 'Focused milestone step title.',
                    },
                    skills: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: '3 to 5 concrete, checkable skills for this step.',
                    },
                    learningTips: {
                      type: Type.STRING,
                      description: 'One concise practical learning tip.',
                    },
                    projectIdea: {
                      type: Type.STRING,
                      description: 'One concrete portfolio project idea applying these skills.',
                    },
                  },
                  required: ['title', 'skills', 'learningTips', 'projectIdea'],
                },
              },
            },
            required: ['title', 'steps'],
          },
        },
      },
      required: ['title', 'icon', 'category', 'salary', 'description', 'phases'],
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description: 'Role-specific checkpoint question tied to the roadmap milestones.',
          },
          category: {
            type: Type.STRING,
            enum: VALID_CATEGORIES,
            description: 'Question category: Technical, Conceptual, Scenario-Based, or HR.',
          },
          difficulty: {
            type: Type.STRING,
            enum: VALID_DIFFICULTIES,
            description: 'Difficulty: Easy, Medium, or Hard.',
          },
          phase: {
            type: Type.STRING,
            description: 'The roadmap phase or topic this question verifies.',
          },
          answer: {
            type: Type.STRING,
            description: 'Strong, concise model answer covering key points.',
          },
          tip: {
            type: Type.STRING,
            description: 'Actionable study or interview tip for this checkpoint.',
          },
        },
        required: ['question', 'category', 'difficulty', 'phase', 'answer', 'tip'],
      },
    },
  },
  required: ['roadmap', 'questions'],
};

function buildPrompt({ targetRole, experienceLevel, currentSkills, customFocus, resumeSummary }) {
  const skillsText =
    Array.isArray(currentSkills) && currentSkills.length > 0
      ? currentSkills.slice(0, 20).join(', ')
      : 'None detected yet';

  const customFocusText =
    typeof customFocus === 'string' && customFocus.trim()
      ? customFocus.trim().slice(0, 500)
      : 'None specified';

  const summaryText =
    typeof resumeSummary === 'string' && resumeSummary.trim()
      ? resumeSummary.trim().slice(0, 2500)
      : 'No detailed resume summary provided.';

  return `You are a senior engineering mentor and career architect. Build a structured, actionable career learning roadmap AND milestone checkpoint questions tailored to this candidate.

CANDIDATE & TARGET ROLE:
- Target Career Role: ${targetRole}
- Target Experience Level: ${experienceLevel}
- Current Skills from Resume: ${skillsText}
- Custom Focus / Topics Requested: ${customFocusText}
- Resume Context: ${summaryText}

REQUIREMENTS:
1. Design 3 to 4 progressive phases ("Phase 1: ...", "Phase 2: ...", etc.) tailored specifically to "${targetRole}" at the "${experienceLevel}" level.
2. Each phase must contain 1 to 2 focused milestone steps, and each step must list 3 to 5 concrete, checkable skills (avoid generic filler; include specific tools, patterns, and frameworks).
3. Include a practical "learningTips" sentence and a specific "projectIdea" for every step.
4. Provide 4 to 6 "questions" (roadmap checkpoint & readiness questions) spanning Technical, Conceptual, Scenario-Based, and HR categories across Easy, Medium, and Hard difficulties, so the learner can test themselves as they progress through the phases.
5. Return ONLY valid JSON matching the schema.`;
}

function validateRoadmapPayload(payload, fallbackRole) {
  const rawRoadmap = payload?.roadmap;
  if (!rawRoadmap || !Array.isArray(rawRoadmap.phases) || rawRoadmap.phases.length === 0) {
    throw new Error('Gemini returned an empty or malformed roadmap.');
  }

  const timestamp = Date.now();
  const normalizedPhases = rawRoadmap.phases
    .map((phase, pIndex) => {
      if (!phase || typeof phase.title !== 'string' || !phase.title.trim()) return null;

      const rawSteps = Array.isArray(phase.steps) ? phase.steps : [];
      const steps = rawSteps
        .map((step, sIndex) => {
          if (!step || typeof step.title !== 'string' || !step.title.trim()) return null;
          const skills = Array.isArray(step.skills)
            ? step.skills
                .filter((s) => typeof s === 'string' && s.trim())
                .map((s) => s.trim())
                .slice(0, 6)
            : [];
          if (skills.length === 0) return null;

          return {
            id: `ai-${timestamp}-p${pIndex + 1}-s${sIndex + 1}`,
            title: step.title.trim(),
            skills,
            learningTips:
              typeof step.learningTips === 'string' ? step.learningTips.trim() : '',
            projectIdea:
              typeof step.projectIdea === 'string' ? step.projectIdea.trim() : '',
          };
        })
        .filter(Boolean);

      if (steps.length === 0) return null;

      return {
        id: `ai-${timestamp}-p${pIndex + 1}`,
        title: phase.title.trim(),
        steps,
      };
    })
    .filter(Boolean);

  if (normalizedPhases.length === 0) {
    throw new Error('Gemini roadmap did not include valid phases and skills.');
  }

  const slug = fallbackRole
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);

  const roadmap = {
    id: `ai_${slug || 'custom'}_${timestamp}`,
    title:
      typeof rawRoadmap.title === 'string' && rawRoadmap.title.trim()
        ? rawRoadmap.title.trim()
        : fallbackRole,
    icon:
      typeof rawRoadmap.icon === 'string' && rawRoadmap.icon.trim()
        ? rawRoadmap.icon.trim().slice(0, 4)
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
      typeof rawRoadmap.description === 'string' && rawRoadmap.description.trim()
        ? rawRoadmap.description.trim()
        : `Personalized Gemini AI career roadmap for ${fallbackRole}.`,
    isAiGenerated: true,
    phases: normalizedPhases,
  };

  const questions = Array.isArray(payload.questions)
    ? payload.questions
        .filter((q) => q && typeof q.question === 'string' && q.question.trim())
        .map((q, idx) => ({
          id: `ai-rq-${timestamp}-${idx}`,
          question: q.question.trim(),
          category: VALID_CATEGORIES.includes(q.category) ? q.category : 'Technical',
          difficulty: VALID_DIFFICULTIES.includes(q.difficulty) ? q.difficulty : 'Medium',
          phase: typeof q.phase === 'string' && q.phase.trim() ? q.phase.trim() : 'Core Milestone',
          answer: typeof q.answer === 'string' ? q.answer.trim() : '',
          tip: typeof q.tip === 'string' ? q.tip.trim() : '',
        }))
    : [];

  return { roadmap, questions };
}

export default async function handler(req, res) {
  const prepared = prepareGeminiPostRequest(req, res);
  if (!prepared) return;

  const { body, apiKey, modelsToTry } = prepared;
  const targetRole = typeof body.targetRole === 'string' ? body.targetRole.trim() : '';
  if (!targetRole) {
    return res
      .status(400)
      .json({ error: 'targetRole is required to generate a career roadmap.' });
  }

  const experienceLevel =
    typeof body.experienceLevel === 'string' && body.experienceLevel.trim()
      ? body.experienceLevel.trim()
      : 'Mid-Level (2-4 years)';

  const currentSkills = Array.isArray(body.currentSkills)
    ? body.currentSkills.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
    : [];
  const customFocus = typeof body.customFocus === 'string' ? body.customFocus.trim() : '';
  const resumeSummary =
    typeof body.resumeSummary === 'string' ? body.resumeSummary.trim() : '';

  try {
    const prompt = buildPrompt({
      targetRole,
      experienceLevel,
      currentSkills,
      customFocus,
      resumeSummary,
    });

    const { data: parsed, model } = await generateStructuredJson({
      apiKey,
      modelsToTry,
      prompt,
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.75,
      timeout: 20000,
    });

    const { roadmap, questions } = validateRoadmapPayload(parsed, targetRole);

    return res.status(200).json({
      roadmap,
      questions,
      meta: {
        model,
        targetRole,
        experienceLevel,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    const mapped = mapGeminiError(error, 'generate career roadmap from Gemini');
    return res.status(mapped.statusCode).json({ error: mapped.message });
  }
}
