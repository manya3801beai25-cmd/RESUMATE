import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from '../components/common/ProtectedRoute';
import AuthModal from '../components/common/AuthModal';
import ApplicationTrackerView from '../components/views/ApplicationTrackerView';
import CoverLetterView from '../components/views/CoverLetterView';
import CareerRoadmapView from '../components/views/CareerRoadmapView';
import MentorConnectView from '../components/views/MentorConnectView';
import AtsScannerView from '../components/views/AtsScannerView';
import ResumeBuilderView from '../components/views/ResumeBuilderView';
import { INITIAL_RESUME, INITIAL_USER } from '../utils/initialData';

describe('ProtectedRoute', () => {
  it('redirects unauthorized users and renders protected route for members', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/account']}>
        <Routes>
          <Route path="/" element={<div>Landing Home</div>} />
          <Route element={<ProtectedRoute isAllowed={false} redirectPath="/" />}>
            <Route path="/account" element={<div>Secret Account</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Landing Home')).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/account']}>
        <Routes>
          <Route path="/" element={<div>Landing Home</div>} />
          <Route element={<ProtectedRoute isAllowed={true} redirectPath="/" />}>
            <Route path="/account" element={<div>Secret Account</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Secret Account')).toBeInTheDocument();
  });
});

describe('AuthModal Form Validation', () => {
  it('blocks invalid submissions and saves trimmed valid profile data', async () => {
    const user = userEvent.setup();
    const onSaveUser = vi.fn();
    const onClose = vi.fn();

    render(
      <AuthModal
        isOpen={true}
        onClose={onClose}
        user={{ name: '', email: '' }}
        onSaveUser={onSaveUser}
        onGuestLogin={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /save profile information/i }));
    expect(screen.getByText('Full name is required.')).toBeInTheDocument();
    expect(screen.getByText('Email address is required.')).toBeInTheDocument();
    expect(onSaveUser).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/your full name/i), '  Priya Sharma  ');
    await user.type(screen.getByLabelText(/email address/i), 'priya@example.com');
    await user.click(screen.getByRole('button', { name: /save profile information/i }));

    expect(onSaveUser).toHaveBeenCalledWith('Priya Sharma', 'priya@example.com');
    expect(onClose).toHaveBeenCalled();
  });
});

describe('ApplicationTrackerView', () => {
  it('validates quick-add inputs, adds a new application, and filters by status', async () => {
    const user = userEvent.setup();
    const addToast = vi.fn();

    render(<ApplicationTrackerView addToast={addToast} />);

    await user.click(screen.getByRole('button', { name: /quick add/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Company name is required.');

    await user.type(screen.getByPlaceholderText(/company \(e\.g\./i), 'Atlassian');
    await user.type(screen.getByPlaceholderText(/role \(e\.g\./i), 'Frontend Engineer');
    await user.click(screen.getByRole('button', { name: /quick add/i }));

    expect(screen.getByText('Atlassian')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /offered \(1\)/i }));
    expect(screen.getByText('Razorpay')).toBeInTheDocument();
    expect(screen.queryByText('Atlassian')).not.toBeInTheDocument();
  });
});

describe('CoverLetterView AI Integration & Validation', () => {
  it('validates required inputs and handles AI generation success and error states', async () => {
    const user = userEvent.setup();
    const addToast = vi.fn();

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        fullLetter: 'Alex Rivera\n\nDear Hiring Team,\nAI generated cover letter body.',
        keyHighlights: ['Tailored to React and Node.js'],
        meta: { model: 'gemini-3.5-flash-lite' },
      }),
    });

    render(<CoverLetterView resumeData={INITIAL_RESUME} addToast={addToast} />);

    await user.click(screen.getByRole('button', { name: /generate with gemini ai/i }));

    await waitFor(() => {
      expect(screen.getByText(/ai positioning highlights/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByDisplayValue(/ai generated cover letter body/i)).toBeInTheDocument();

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: async () => ({ error: 'Gemini is busy right now.' }),
    });

    await user.click(screen.getByRole('button', { name: /generate with gemini ai/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Gemini is busy right now.');
    });
  });
});

describe('CareerRoadmapView Gemini Integration & Hardcoded Fallback', () => {
  it('generates an AI roadmap with questions and falls back to hardcoded roadmap & questions on API limit', async () => {
    const user = userEvent.setup();
    const addToast = vi.fn();

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        roadmap: {
          id: 'ai_devops_1',
          title: 'Cloud & DevOps Engineer',
          icon: '☁️',
          category: 'Cloud Engineering',
          salary: '₹14 - 28 LPA',
          description: 'Master CI/CD, Docker, and Kubernetes.',
          phases: [
            {
              id: 'ai-p1',
              title: 'Phase 1: Containers & Automation',
              steps: [
                {
                  id: 'ai-s1',
                  title: 'Docker & Containerization',
                  skills: ['Docker Compose', 'Container Security'],
                  learningTips: 'Practice writing minimal Dockerfiles.',
                  projectIdea: 'Containerize a multi-service app.',
                },
              ],
            },
          ],
        },
        questions: [
          {
            id: 'ai-q1',
            question: 'How do multi-stage Docker builds optimize production images?',
            category: 'Technical',
            difficulty: 'Medium',
            phase: 'Phase 1: Containers & Automation',
            answer: 'They separate build dependencies from the minimal runtime image.',
            tip: 'Highlight reduced attack surface and faster CI pulls.',
          },
        ],
        meta: { model: 'gemini-3.5-flash-lite' },
      }),
    });

    render(<CareerRoadmapView resumeData={INITIAL_RESUME} addToast={addToast} />);

    await user.click(screen.getByRole('button', { name: /generate for custom/i }));
    const roleInput = screen.getByLabelText(/target career role/i);
    expect(roleInput).toHaveFocus();
    await user.type(roleInput, 'Cloud & DevOps Engineer');
    await user.click(screen.getByRole('button', { name: /generate custom roadmap/i }));

    await waitFor(() => {
      expect(screen.getByText('Phase 1: Containers & Automation')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Gemini AI Tailored')).toBeInTheDocument();
    expect(
      screen.getByText('How do multi-stage Docker builds optimize production images?')
    ).toBeInTheDocument();

    // Simulate Gemini API rate limit (429) for a Java Backend role
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({
        error: 'Gemini API rate limit or quota exceeded. Please wait a moment and try again.',
      }),
    });

    await user.clear(roleInput);
    await user.type(roleInput, 'Java Backend Developer');
    await user.click(screen.getByRole('button', { name: /generate custom roadmap/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/rate limit/i);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/hardcoded Java Backend Specialist/i);
    expect(screen.getByText('Hardcoded Fallback Set')).toBeInTheDocument();
    expect(
      screen.getByText(/What is the Hibernate N\+1 query problem/i)
    ).toBeInTheDocument();
  });
});

describe('MentorConnectView Chat, Face-to-Face Meetings & Mentor Registration', () => {
  it('supports filtering mentors, 1:1 doubt chat, booking/joining a face-to-face call, and registering as a mentor', async () => {
    const user = userEvent.setup();
    const addToast = vi.fn();

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        reply: 'At Amazon, prepare 2 STAR stories per Leadership Principle.',
        followUpSuggestions: ['How many rounds are there?'],
      }),
    });

    render(<MentorConnectView resumeData={INITIAL_RESUME} user={INITIAL_USER} addToast={addToast} />);

    // Filter by Amazon
    await user.selectOptions(screen.getByLabelText(/filter by company/i), 'Amazon');
    expect(screen.getByText('Ananya Verma')).toBeInTheDocument();
    expect(screen.queryByText('Rohan Malhotra')).not.toBeInTheDocument();

    // Open 1:1 Chat & send doubt
    await user.click(screen.getByRole('button', { name: /chat & doubts/i }));
    const chatBox = screen.getByPlaceholderText(/ask ananya verma/i);
    await user.type(chatBox, 'How do I prepare for Amazon SDE-2?');
    await user.click(screen.getByRole('button', { name: /send message/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/At Amazon, prepare 2 STAR stories per Leadership Principle/i)
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /close chat/i }));

    // Book 1:1 Face-to-Face Meeting
    await user.click(screen.getByRole('button', { name: /1:1 meeting/i }));
    await user.type(
      screen.getByLabelText(/your doubts \/ interview agenda/i),
      'Need help with Java LLD round and resume feedback'
    );
    await user.click(screen.getByRole('button', { name: /confirm 1:1 meeting/i }));

    expect(screen.getByText(/need help with java lld round/i)).toBeInTheDocument();

    // Join Face-to-Face Call Room
    await user.click(screen.getByRole('button', { name: /join face-to-face call/i }));
    expect(screen.getByRole('dialog', { name: /face-to-face mentor call room/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /end meeting/i }));

    // Register as a Mentor
    await user.click(screen.getByRole('button', { name: /become a mentor/i }));
    await user.clear(screen.getByLabelText(/your name/i));
    await user.type(screen.getByLabelText(/your name/i), 'Siddharth Rao');
    await user.type(screen.getByLabelText(/current company/i), 'Microsoft');
    await user.type(screen.getByLabelText(/current role/i), 'SDE-2');
    await user.type(
      screen.getByLabelText(/how you can help applicants/i),
      'Happy to mentor applicants on Azure and DSA interview rounds.'
    );
    await user.click(screen.getByRole('button', { name: /publish mentor profile/i }));

    await user.selectOptions(screen.getByLabelText(/filter by company/i), 'All Companies');
    expect(screen.getByText('Siddharth Rao')).toBeInTheDocument();
  });
});

describe('AtsScannerView Local Keyword Scan', () => {
  it('runs local ATS keyword matching without external API calls', async () => {
    const user = userEvent.setup();
    const addToast = vi.fn();
    const onAddScanRecord = vi.fn();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    render(
      <MemoryRouter>
        <AtsScannerView onAddScanRecord={onAddScanRecord} addToast={addToast} />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /run comprehensive scan/i }));

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(onAddScanRecord).toHaveBeenCalledTimes(1);
    expect(addToast).toHaveBeenCalledWith(
      expect.stringMatching(/Scan complete! Overall ATS Match:/i),
      'success'
    );
  });
});

describe('ResumeBuilderView Education Placeholders', () => {
  it('allows adding a new education entry with placeholders and deleting it', async () => {
    const user = userEvent.setup();
    const addToast = vi.fn();

    function Wrapper() {
      const [resume, setResume] = React.useState(INITIAL_RESUME);
      return (
        <MemoryRouter>
          <ResumeBuilderView
            resumeData={resume}
            onUpdateResume={setResume}
            addToast={addToast}
          />
        </MemoryRouter>
      );
    }

    render(<Wrapper />);

    await user.click(screen.getByRole('button', { name: /^education$/i }));
    await user.click(screen.getByRole('button', { name: /add education/i }));

    const degreeInputs = screen.getAllByPlaceholderText(/degree \/ program/i);
    expect(degreeInputs).toHaveLength(2);
    expect(degreeInputs[1]).toHaveValue('');
    expect(screen.getAllByPlaceholderText(/university \/ college \/ school/i)).toHaveLength(2);
    expect(screen.getAllByPlaceholderText(/honors \/ relevant coursework/i)).toHaveLength(2);

    await user.type(degreeInputs[1], 'M.S. in Data Science');
    expect(screen.getByText('M.S. in Data Science')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete education 2/i }));
    expect(screen.getAllByPlaceholderText(/degree \/ program/i)).toHaveLength(1);
  });
});
