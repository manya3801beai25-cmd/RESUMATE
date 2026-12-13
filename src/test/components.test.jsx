import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import ProtectedRoute from '../components/common/ProtectedRoute';
import AuthModal from '../components/common/AuthModal';
import ApplicationTrackerView from '../components/views/ApplicationTrackerView';
import CoverLetterView from '../components/views/CoverLetterView';
import { INITIAL_RESUME } from '../utils/initialData';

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

    render(
      <LanguageProvider>
        <ApplicationTrackerView addToast={addToast} />
      </LanguageProvider>
    );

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

    render(
      <LanguageProvider>
        <CoverLetterView resumeData={INITIAL_RESUME} addToast={addToast} />
      </LanguageProvider>
    );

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
