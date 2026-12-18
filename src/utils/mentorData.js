/**
 * Insider Mentor Directory & Fallback Guidance Engine
 * Connects applicants with verified mentors already working at target companies/roles
 * for 1:1 doubt chat and face-to-face video mentoring sessions.
 */

export const INITIAL_MENTORS = [
  {
    id: 'mentor-1',
    name: 'Rohan Malhotra',
    initials: 'RM',
    role: 'Senior Full Stack Engineer',
    company: 'Stripe',
    experience: '6 yrs',
    location: 'Bangalore / Remote',
    rating: 4.9,
    sessionsCompleted: 84,
    isOnline: true,
    languages: ['English', 'Hindi'],
    expertise: ['React', 'Node.js', 'TypeScript', 'System Design', 'API Design'],
    availableSlots: ['Today, 07:00 PM', 'Tomorrow, 11:00 AM', 'Tomorrow, 08:30 PM'],
    bio: 'Working on Stripe checkout & developer dashboards. Happy to clarify interview rounds, practical coding assessments, and resume shortlisting.',
    interviewInsights:
      'Stripe emphasizes clean debugging, practical integration coding, and clear communication over trick LeetCode puzzles.',
    accent: 'cyan',
  },
  {
    id: 'mentor-2',
    name: 'Ananya Verma',
    initials: 'AV',
    role: 'SDE-2 (Java Backend)',
    company: 'Amazon',
    experience: '4.5 yrs',
    location: 'Hyderabad',
    rating: 4.9,
    sessionsCompleted: 112,
    isOnline: true,
    languages: ['English', 'Hindi'],
    expertise: ['Java', 'Spring Boot', 'Microservices', 'DSA', 'Leadership Principles'],
    availableSlots: ['Today, 08:00 PM', 'Tomorrow, 06:30 PM', 'Sat, 10:30 AM'],
    bio: 'Cleared Amazon SDE-2 loop and mentored 40+ candidates on LLD, distributed caching, and STAR stories for Leadership Principles.',
    interviewInsights:
      'Expect 2 Leadership Principle questions in every Amazon round alongside DSA and Low-Level Design.',
    accent: 'amber',
  },
  {
    id: 'mentor-3',
    name: 'Karthik Nair',
    initials: 'KN',
    role: 'Machine Learning Engineer',
    company: 'Google',
    experience: '5 yrs',
    location: 'Bangalore',
    rating: 4.8,
    sessionsCompleted: 67,
    isOnline: false,
    languages: ['English'],
    expertise: ['Python', 'PyTorch', 'ML System Design', 'Statistics', 'LLMs'],
    availableSlots: ['Tomorrow, 05:00 PM', 'Sat, 11:30 AM', 'Sun, 04:00 PM'],
    bio: 'Building ranking and recommendation models at Google. I guide applicants through ML breadth/depth rounds and portfolio project storytelling.',
    interviewInsights:
      'Be ready to justify feature choices, evaluation metrics, and latency trade-offs in production ML pipelines.',
    accent: 'violet',
  },
  {
    id: 'mentor-4',
    name: 'Priya Deshmukh',
    initials: 'PD',
    role: 'Staff Frontend React Engineer',
    company: 'Razorpay',
    experience: '7 yrs',
    location: 'Bangalore / Hybrid',
    rating: 5.0,
    sessionsCompleted: 95,
    isOnline: true,
    languages: ['English', 'Hindi', 'Marathi'],
    expertise: ['React', 'JavaScript', 'Performance', 'Machine Coding', 'CSS Architecture'],
    availableSlots: ['Today, 06:30 PM', 'Tomorrow, 01:00 PM', 'Sat, 03:00 PM'],
    bio: 'Hiring panelist for Razorpay frontend roles. Ask me anything about machine coding rounds, state management, and web vitals optimization.',
    interviewInsights:
      'Razorpay frontend loops heavily test clean UI machine coding, accessibility, and edge-case handling.',
    accent: 'emerald',
  },
  {
    id: 'mentor-5',
    name: 'Vikram Singhania',
    initials: 'VS',
    role: 'Senior Data Analyst',
    company: 'Flipkart',
    experience: '4 yrs',
    location: 'Bangalore',
    rating: 4.8,
    sessionsCompleted: 53,
    isOnline: true,
    languages: ['English', 'Hindi'],
    expertise: ['SQL', 'Python', 'Pandas', 'Tableau', 'Product Case Studies'],
    availableSlots: ['Today, 09:00 PM', 'Tomorrow, 07:30 PM', 'Sun, 11:00 AM'],
    bio: 'Help aspiring analysts crack SQL window-function rounds, guesstimates, and e-commerce product metric case interviews.',
    interviewInsights:
      'Practice writing bug-free SQL CTEs/window functions and structuring root-cause metric drop answers.',
    accent: 'blue',
  },
  {
    id: 'mentor-6',
    name: 'Meera Krishnan',
    initials: 'MK',
    role: 'Lead Cloud & DevOps Engineer',
    company: 'Atlassian',
    experience: '6.5 yrs',
    location: 'Remote',
    rating: 4.9,
    sessionsCompleted: 71,
    isOnline: false,
    languages: ['English'],
    expertise: ['AWS', 'Docker', 'Kubernetes', 'CI/CD', 'Incident Management'],
    availableSlots: ['Tomorrow, 04:00 PM', 'Sat, 12:00 PM', 'Mon, 07:00 PM'],
    bio: 'Guiding engineers targeting Atlassian platform & SRE roles on reliability scenarios, observability, and culture-fit values rounds.',
    interviewInsights:
      'Atlassian values collaborative problem-solving, blameless postmortems, and pragmatic architecture.',
    accent: 'pink',
  },
];

export const MEETING_TYPES = [
  'Company & Role Doubt Clearing',
  'Face-to-Face Mock Interview',
  'Resume & Referral Walkthrough',
];

export function filterMentors(mentors = [], { searchQuery = '', companyFilter = 'all', onlineOnly = false } = {}) {
  const query = searchQuery.trim().toLowerCase();

  return mentors.filter((mentor) => {
    if (onlineOnly && !mentor.isOnline) return false;

    if (companyFilter !== 'all' && mentor.company.toLowerCase() !== companyFilter.toLowerCase()) {
      return false;
    }

    if (!query) return true;

    const haystack = [
      mentor.name,
      mentor.role,
      mentor.company,
      mentor.bio,
      ...(mentor.expertise || []),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });
}

/**
 * Generates an insider fallback response when Gemini API is unavailable or rate-limited.
 */
export function generateFallbackMentorReply({ mentor, userMessage = '', candidateRole = '' }) {
  const msg = userMessage.toLowerCase();
  const topSkills = (mentor.expertise || []).slice(0, 3).join(', ');
  const roleLabel = candidateRole ? ` for ${candidateRole}` : '';

  if (/(interview|round|loop|process|prepare|dsa|coding|system design)/i.test(msg)) {
    return {
      reply: `Great question! At ${mentor.company}, interviews for ${mentor.role} focus strongly on ${topSkills}. ${mentor.interviewInsights} My suggestion${roleLabel}: lock down 2–3 deep project stories with measurable impact and practice explaining trade-offs aloud. Want to book a quick face-to-face mock session so we can test this live?`,
      followUpSuggestions: [
        `What are the exact rounds at ${mentor.company}?`,
        'Can we do a 1:1 mock interview?',
        'Which skills should I highlight on my resume?',
      ],
    };
  }

  if (/(resume|cv|shortlist|refer|referral|ats)/i.test(msg)) {
    return {
      reply: `For ${mentor.company} (${mentor.role}), recruiters scan for concrete impact metrics and hands-on ownership with ${topSkills}. Trim generic buzzwords, put your strongest production project at the top, and mirror keywords from the job description. If you'd like, schedule a 1:1 face-to-face resume walkthrough and I'll review it line-by-line with you.`,
      followUpSuggestions: [
        'How do referrals work internally?',
        `What projects impress ${mentor.company} interviewers?`,
        'Book a Resume Walkthrough call',
      ],
    };
  }

  if (/(culture|team|wlb|work life|salary|day to day|growth)/i.test(msg)) {
    return {
      reply: `Working as a ${mentor.role} at ${mentor.company} gives great ownership—especially around ${topSkills}. Teams move fast, expect clear written design docs, and value proactive communication. Feel free to ask about specific team expectations or hop on a face-to-face chat!`,
      followUpSuggestions: [
        `What does a typical week at ${mentor.company} look like?`,
        'How should I negotiate or prepare for HM rounds?',
      ],
    };
  }

  return {
    reply: `Thanks for reaching out! As a ${mentor.role} at ${mentor.company}, I'd be happy to help you${roleLabel}. ${mentor.interviewInsights} Start by focusing on ${topSkills}, and share any specific doubts you have—or book a face-to-face meeting slot so we can discuss them in detail.`,
    followUpSuggestions: [
      `How should I prepare for ${mentor.company} interviews?`,
      'Can you review my resume strategy?',
      'What common mistakes do applicants make?',
    ],
  };
}
