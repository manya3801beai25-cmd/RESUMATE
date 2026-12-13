# RESUMATE — AI-Powered ATS Resume Intelligence & Career Copilot

An interactive React + Vite career platform built with React 18, React Router v7, Tailwind CSS, Vitest + React Testing Library, and Vercel Serverless Functions powered by the Google Gemini API.

---

## Core Features

1. **Live ATS Resume Builder (`/builder`, `/builder/:templateId`)**
   - Dual-pane live resume editor with real-time preview and live ATS score indicator.
   - 4 ATS-friendly themes (`modern`, `minimal`, `executive`, `emerald`) with vector PDF export (`jsPDF` + `html2canvas`) and browser print support.

2. **ATS Resume Intelligence Scanner (`/scanner`, `/scanner/:presetId`)**
   - Scans resume text against target job descriptions with hard/soft skill breakdown, missing keyword gaps, and formatting health audits.
   - Includes preset sample profiles (`softwareEngineer`, `productManager`) via dynamic route parameters.

3. **AI Cover Letter Generator (`/cover-letter`)**
   - Supports both instant local template preview (4 tone styles: `professional`, `energetic`, `executive`, `creative`) and live **Gemini AI** generation via `POST /api/generate-cover-letter`.
   - Controlled form validation, resume skill extraction, positioning highlights, clipboard copy, and `.txt` export.

4. **AI Interview Preparation & Q&A Hub (`/interview-prep`)**
   - Dynamically generates tailored Technical, Conceptual, HR, and Scenario-Based questions via `POST /api/generate-questions` using the candidate's target role, experience level, and resume/skills.
   - Includes loading, error + retry, `AbortController` cancellation, and local fallback questions (`INITIAL_INTERVIEW_QUESTIONS`).

5. **LinkedIn Profile Analyzer & Optimizer (`/linkedin-analyzer`)**
   - Instant recruiter SEO scoring and heuristic headline/About analysis, plus live **Gemini AI** optimization via `POST /api/optimize-linkedin`.

6. **Job Application Tracker (`/tracker`)**
   - Track applications across `Applied`, `Interview`, `Offered`, and `Rejected` stages with KPI summary cards, quick inline add, full edit modal, status filters, search, and `localStorage` persistence.

7. **Personalized Career Roadmap (`/roadmap`)**
   - 4 curated tracks (`Machine Learning Engineer`, `Full Stack Web Developer`, `Java Backend Specialist`, `Data Analyst & Business Intelligence`) with interactive skill checklists, resume cross-checking, and progress persistence.

8. **Help Desk & Protected Account Dashboard (`/help-desk`, `/account`)**
   - Searchable FAQ accordion (`/help-desk`) and a protected member profile + ATS scan history dashboard (`/account` guarded by `ProtectedRoute`).

---

## Tech Stack & Architecture

- **Frontend:** React 18 (functional components, `useState`, `useEffect`, `useRef`, `useMemo`, `useCallback`), custom hooks (`useLocalStorage`, `useTitle`), Tailwind CSS, Lucide React, Canvas Confetti.
- **Routing & Optimization:** React Router v7 with dynamic parameters (`/builder/:templateId`, `/scanner/:presetId`), `<ProtectedRoute>`, 404 fallback, and route-level code splitting (`React.lazy` + `Suspense`).
- **REST API Integration:** Vercel Serverless Functions in `api/` (`@google/genai` SDK) proxied locally in Vite dev/preview via `vite.config.js`, keeping `GEMINI_API_KEY` server-side.
- **Validation & Persistence:** Reusable input validation helpers (`src/utils/validation.js`) and client-side `localStorage` persistence for resume, applications, roadmap progress, and scan history.
- **Testing:** Vitest + React Testing Library + `jsdom` (`src/test/engines.test.js`, `src/test/components.test.jsx`).

---

## Run Locally

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and add your Gemini API key:
```bash
cp .env.example .env
```
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Start Development Server
```bash
npm run dev
```
Open **http://localhost:3001/** in your browser. Vite automatically serves `/api/*` endpoints locally using `.env`.

### 4. Run Tests
```bash
npm test
```
Or run in watch mode:
```bash
npm run test:watch
```

### 5. Build for Production
```bash
npm run build
```
Outputs optimized production bundles and lazy-loaded route chunks into `dist/`.

---

## Deployment (Vercel)

1. Import the GitHub repository into Vercel (set **Root Directory** to `RESUMATE_COMPLETE_PROJECT` if deploying from the outer folder).
2. Add `GEMINI_API_KEY` (and optional `GEMINI_MODEL`) under **Project Settings → Environment Variables**.
3. Deploy — `vercel.json` builds `dist/` via `npm run build`, serves `api/*.js` as serverless endpoints, and rewrites SPA routes to `/index.html`.

---

## Project Structure

```text
RESUMATE_COMPLETE_PROJECT/
├── .env.example
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vercel.json
├── vite.config.js
├── vitest.config.js
├── README.md
├── api/
│   ├── _lib/
│   │   └── geminiClient.js
│   ├── generate-cover-letter.js
│   ├── generate-questions.js
│   └── optimize-linkedin.js
└── src/
    ├── App.jsx
    ├── index.css
    ├── main.jsx
    ├── components/
    │   ├── 3d/
    │   │   └── ParticleBackground.jsx
    │   ├── common/
    │   │   ├── AuthModal.jsx
    │   │   ├── GlassCard.jsx
    │   │   ├── Navbar.jsx
    │   │   ├── ProtectedRoute.jsx
    │   │   ├── ScoreGauge.jsx
    │   │   └── Toast.jsx
    │   └── views/
    │       ├── AccountView.jsx
    │       ├── ApplicationTrackerView.jsx
    │       ├── AtsScannerView.jsx
    │       ├── CareerRoadmapView.jsx
    │       ├── CoverLetterView.jsx
    │       ├── CustomerSupportView.jsx
    │       ├── InterviewPrepView.jsx
    │       ├── LandingPageView.jsx
    │       ├── LinkedInAnalyzerView.jsx
    │       ├── NotFoundView.jsx
    │       └── ResumeBuilderView.jsx
    ├── context/
    │   ├── AuthContext.jsx
    │   └── ResumeContext.jsx
    ├── hooks/
    │   ├── useLocalStorage.js
    │   └── useTitle.js
    ├── test/
    │   ├── components.test.jsx
    │   ├── engines.test.js
    │   └── setup.js
    └── utils/
        ├── atsDetectorEngine.js
        ├── atsEngine.js
        ├── bulletImpactEngine.js
        ├── coverLetterEngine.js
        ├── gemini.js
        ├── initialData.js
        ├── jobMatchingEngine.js
        ├── linkedinEngine.js
        ├── roadmapData.js
        └── validation.js
```
