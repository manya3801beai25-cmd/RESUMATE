import { describe, it, expect, vi } from 'vitest';
import {
  extractKeywords,
  auditFormatting,
  calculateAtsMatch,
  SAMPLE_RESUMES,
  SAMPLE_JOB_DESCRIPTIONS,
} from '../utils/atsEngine';
import {
  validateRequiredText,
  validateEmail,
  validateAuthForm,
  validateApplicationForm,
} from '../utils/validation';
import {
  validateQuestionsResponse,
  generateAiCoverLetter,
  optimizeLinkedInWithAi,
} from '../utils/gemini';

describe('ATS Engine', () => {
  it('extracts known technical and soft skills from resume text', () => {
    const result = extractKeywords('Built React, TypeScript, and Node.js APIs with PostgreSQL and leadership.');
    expect(result.foundSkills).toEqual(
      expect.arrayContaining(['react', 'typescript', 'node.js', 'postgresql', 'leadership'])
    );
  });

  it('audits formatting health and flags missing contact info', () => {
    const poor = auditFormatting('Short resume text');
    expect(poor.hasEmail).toBe(false);
    expect(poor.hasPhone).toBe(false);
    expect(poor.score).toBeLessThan(70);

    const strong = auditFormatting(SAMPLE_RESUMES.softwareEngineer);
    expect(strong.hasEmail).toBe(true);
    expect(strong.hasPhone).toBe(true);
    expect(strong.score).toBeGreaterThanOrEqual(80);
  });

  it('calculates ATS match scores and returns 0 when inputs are empty', () => {
    const empty = calculateAtsMatch('', '');
    expect(empty.overallScore).toBe(0);

    const match = calculateAtsMatch(
      SAMPLE_RESUMES.softwareEngineer,
      SAMPLE_JOB_DESCRIPTIONS.seniorReactNode
    );
    expect(match.overallScore).toBeGreaterThan(65);
    expect(match.matchedSkills.length).toBeGreaterThan(3);
  });
});

describe('Validation Helpers', () => {
  it('validates required text and minimum length', () => {
    expect(validateRequiredText('', 'Full name')).toBe('Full name is required.');
    expect(validateRequiredText('A', 'Full name', 2)).toBe('Full name must be at least 2 characters.');
    expect(validateRequiredText('Alex Rivera', 'Full name', 2)).toBe('');
  });

  it('validates email addresses', () => {
    expect(validateEmail('')).toBe('Email address is required.');
    expect(validateEmail('not-an-email')).toBe('Please enter a valid email address.');
    expect(validateEmail('alex@resumate.io')).toBe('');
  });

  it('validates auth and application tracker forms', () => {
    const invalidAuth = validateAuthForm({ name: ' ', email: 'bad' });
    expect(invalidAuth.isValid).toBe(false);
    expect(invalidAuth.errors.name).toBeTruthy();
    expect(invalidAuth.errors.email).toBeTruthy();

    const validApp = validateApplicationForm(
      { company: 'Stripe', role: 'Frontend Engineer', date: '2026-08-20' },
      { requireDate: true }
    );
    expect(validApp.isValid).toBe(true);

    const missingDateApp = validateApplicationForm(
      { company: 'Stripe', role: 'Frontend Engineer', date: '' },
      { requireDate: true }
    );
    expect(missingDateApp.isValid).toBe(false);
    expect(missingDateApp.errors.date).toBe('Application date is required.');
  });
});

describe('Gemini Client Helpers', () => {
  it('normalizes valid question payloads and rejects empty lists', () => {
    expect(() => validateQuestionsResponse({ questions: [] })).toThrow();

    const parsed = validateQuestionsResponse({
      questions: [
        {
          question: 'Explain React Fiber.',
          category: 'Technical',
          difficulty: 'Medium',
          expected_topics: ['Fiber', 'Reconciliation'],
          concept: 'Tests React internals.',
          answer: 'Fiber enables incremental rendering.',
          starTip: 'Cite a real optimization example.',
        },
      ],
    });

    expect(parsed.questions).toHaveLength(1);
    expect(parsed.questions[0].categoryLabel).toBe('💻 Technical');
  });

  it('calls /api/generate-cover-letter and propagates server errors cleanly', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        fullLetter: 'Dear Hiring Team,\n\nTailored AI letter.',
        keyHighlights: ['Aligned React & AWS skills'],
        meta: { model: 'gemini-3.5-flash-lite' },
      }),
    });

    const result = await generateAiCoverLetter({
      candidateName: 'Alex Rivera',
      targetRole: 'Full Stack Engineer',
      companyName: 'Stripe',
      keySkills: ['React', 'Node.js'],
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/generate-cover-letter',
      expect.objectContaining({ method: 'POST' })
    );
    expect(result.fullLetter).toContain('Tailored AI letter.');

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({ error: 'Rate limit exceeded' }),
    });

    await expect(
      optimizeLinkedInWithAi({ targetRole: 'Frontend Engineer', headline: 'React Dev' })
    ).rejects.toThrow('Rate limit exceeded');
  });
});
