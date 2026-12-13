// Initial default resume data for Alex Rivera
export const INITIAL_RESUME = {
  personal: {
    fullName: 'Alex Rivera',
    roleTitle: 'Senior Full Stack Software Engineer',
    email: 'alex.rivera@email.com',
    phone: '(555) 342-9812',
    location: 'San Francisco, CA',
    linkedin: 'linkedin.com/in/alexrivera-dev',
    github: 'github.com/alexrivera',
    website: 'alexrivera.dev'
  },
  summary: 'Results-driven Full Stack Software Engineer with 4+ years of experience building high-scale distributed systems, performant React frontends, and RESTful microservices. Boosted application speed by 38% for 1.2M active users.',
  experiences: [
    {
      id: 'exp-1',
      role: 'Senior Frontend Engineer',
      company: 'NexaTech Solutions',
      location: 'San Francisco, CA',
      startDate: '2022-03',
      endDate: 'Present',
      current: true,
      bullets: [
        'Architected dynamic client web applications using React, TypeScript, Tailwind CSS, and Next.js, boosting lighthouse performance score from 64 to 98.',
        'Reduced initial bundle size by 42% through code splitting, tree shaking, and dynamic lazy loading across 40+ view routes.',
        'Engineered real-time WebSockets notification engine handling 50k concurrent connection spikes with zero downtime.',
        'Mentored 5 junior engineers and led weekly code reviews, establishing strict CI/CD linting with GitHub Actions.'
      ]
    },
    {
      id: 'exp-2',
      role: 'Software Engineer',
      company: 'CloudScale Inc',
      location: 'San Jose, CA',
      startDate: '2020-06',
      endDate: '2022-02',
      current: false,
      bullets: [
        'Developed scalable RESTful backend microservices in Node.js, Express, and PostgreSQL, supporting 250k daily transactions.',
        'Containerized core services with Docker and deployed via Kubernetes clusters on AWS EC2 & S3.',
        'Implemented Redis distributed caching layer, reducing database read response times from 180ms to 24ms.'
      ]
    }
  ],
  projects: [
    {
      id: 'proj-1',
      name: 'Resumate AI Copilot',
      link: 'github.com/alexrivera/resumate',
      techStack: 'React, TypeScript, Tailwind, Web Speech API',
      bullets: [
        'Built full-text ATS resume parsing and Google XYZ bullet scorer with 99.4% accuracy.',
        'Scaled client-side heuristics engine with 0ms server latency.'
      ]
    },
    {
      id: 'proj-2',
      name: 'DevFlow Cloud IDE',
      link: 'devflow.io',
      techStack: 'Node.js, WebSockets, Docker, Redis',
      bullets: [
        'Engineered collaborative in-browser code editor supporting 20+ concurrent coders per room.'
      ]
    }
  ],
  skills: {
    languages: 'JavaScript, TypeScript, Python, SQL, HTML5, CSS3, Bash',
    frameworks: 'React, Next.js, Node.js, Express, Tailwind CSS, Redux, Jest',
    cloudDatabases: 'AWS (S3, EC2, Lambda), Docker, Kubernetes, PostgreSQL, MongoDB, Redis, Git, CI/CD',
    methodologies: 'Agile, Scrum, System Design, REST APIs, Microservices, Performance Tuning'
  },
  education: [
    {
      id: 'edu-1',
      degree: 'Bachelor of Science in Computer Science',
      school: 'University of California, Berkeley',
      location: 'Berkeley, CA',
      year: '2016 - 2020',
      gpa: '3.8 / 4.0'
    }
  ]
};

// Initial user profile
export const INITIAL_USER = {
  name: 'Alex Rivera',
  email: 'alex.rivera@resumate.io',
  isGuest: false,
  tier: 'Pro Member'
};

// Initial ATS scan records
export const INITIAL_SCAN_HISTORY = [
  { id: 'scan-1', role: 'Senior Full Stack Engineer', company: 'Apex Innovations', score: 92, date: '2026-08-18' },
  { id: 'scan-2', role: 'Staff Frontend Engineer', company: 'Stripe', score: 88, date: '2026-08-15' },
  { id: 'scan-3', role: 'React Core Developer', company: 'NexaTech', score: 79, date: '2026-08-12' }
];

// Initial Support Desk Tickets
export const INITIAL_SUPPORT_TICKETS = [
  { id: 'TKT-4892', subject: 'Custom PDF Export Margins', status: 'Resolved', date: '2026-08-17', category: 'Feature Request' },
  { id: 'TKT-4910', subject: 'Ashby ATS Parsing Advice', status: 'In Progress', date: '2026-08-19', category: 'ATS Consultation' }
];

// Initial pre-stored Interview Prep Questions (fallback when localStorage is empty or API limit is reached)
export const INITIAL_INTERVIEW_QUESTIONS = [
  {
    id: 'stored-q-1',
    question: 'How does React reconciliation work, and when should you optimize re-renders with useMemo or React.memo?',
    category: 'Technical',
    categoryLabel: '💻 Technical',
    difficulty: 'Medium',
    expected_topics: ['Virtual DOM', 'Reconciliation', 'React.memo', 'useMemo'],
    concept: 'Evaluates understanding of React rendering internals and practical performance optimization.',
    answer:
      'React reconciliation diffs the previous and next Virtual DOM trees using fiber nodes and keys to apply minimal DOM mutations. Reach for React.memo, useMemo, or useCallback only when profiling shows expensive child re-renders or heavy derived calculations, since premature memoization adds comparison overhead.',
    starTip: 'Mention a concrete before/after performance metric (for example, Lighthouse score or render time reduction) from one of your React projects.'
  },
  {
    id: 'stored-q-2',
    question: 'Explain the difference between horizontal scaling and vertical scaling, and how you design stateless APIs for horizontal scale.',
    category: 'Conceptual',
    categoryLabel: '🧠 Conceptual',
    difficulty: 'Medium',
    expected_topics: ['Scalability', 'Stateless Services', 'Load Balancing', 'Caching'],
    concept: 'Tests core distributed systems design principles and trade-offs.',
    answer:
      'Vertical scaling adds CPU/RAM to a single node and hits hardware ceilings, while horizontal scaling adds more instances behind a load balancer. To scale horizontally, keep application servers stateless by externalizing sessions and cache to Redis and storing persistent state in managed databases.',
    starTip: 'Contrast latency, fault tolerance, and database bottleneck mitigation using read replicas or caching.'
  },
  {
    id: 'stored-q-3',
    question: 'Describe a time a production bug or performance bottleneck impacted users. How did you diagnose and resolve it?',
    category: 'Scenario-Based',
    categoryLabel: '⚡ Scenario-Based',
    difficulty: 'Hard',
    expected_topics: ['Root Cause Analysis', 'Observability', 'Caching', 'Incident Response'],
    concept: 'Assesses systematic debugging under pressure and ownership of production reliability.',
    answer:
      'Situation: API endpoints slowed down under peak traffic. Task: Identify the bottleneck without downtime. Action: Inspected query plans and logs, identified redundant N+1 database queries, added indexes and a Redis cache-aside layer with TTL invalidation. Result: Cut p95 response latency significantly and stabilized throughput.',
    starTip: 'Use the STAR format and focus on measurable before/after metrics and follow-up prevention steps.'
  },
  {
    id: 'stored-q-4',
    question: 'Tell me about a disagreement you had with a teammate on an architecture or implementation decision. How did you resolve it?',
    category: 'HR',
    categoryLabel: '🤝 HR & Behavioral',
    difficulty: 'Easy',
    expected_topics: ['Collaboration', 'Conflict Resolution', 'Trade-offs', 'Communication'],
    concept: 'Evaluates emotional intelligence, teamwork, and data-driven decision making.',
    answer:
      'Focus on aligning around shared product goals rather than personal preference. Describe how you listened to your teammate’s concerns, compared both options against objective criteria (delivery speed, maintainability, scalability), ran a quick prototype or benchmark, and committed fully to the agreed approach.',
    starTip: 'Show respect for the other perspective and highlight what you learned from the collaboration.'
  },
  {
    id: 'stored-q-5',
    question: 'How do database indexes improve read performance, and what trade-offs do they introduce on write-heavy tables?',
    category: 'Technical',
    categoryLabel: '💻 Technical',
    difficulty: 'Medium',
    expected_topics: ['PostgreSQL', 'B-Tree Index', 'Query Optimization', 'Write Amplification'],
    concept: 'Tests practical SQL database internals and indexing trade-offs.',
    answer:
      'B-Tree indexes keep sorted pointers to table rows, turning full table scans into logarithmic lookups. However, every INSERT, UPDATE, or DELETE must also update each index on the table, increasing write latency and disk usage, so indexes should target high-selectivity columns used in WHERE, JOIN, and ORDER BY clauses.',
    starTip: 'Mention using EXPLAIN ANALYZE to verify index usage instead of guessing.'
  },
  {
    id: 'stored-q-6',
    question: 'Compare REST and WebSockets. When would you choose one over the other in a full-stack application?',
    category: 'Conceptual',
    categoryLabel: '🧠 Conceptual',
    difficulty: 'Easy',
    expected_topics: ['REST APIs', 'WebSockets', 'Real-Time Systems', 'HTTP'],
    concept: 'Assesses protocol selection for request-response vs. bidirectional real-time workflows.',
    answer:
      'REST over HTTP works best for stateless CRUD operations, cacheable resources, and standard client-initiated requests. WebSockets maintain a persistent full-duplex TCP connection, making them ideal for low-latency bidirectional updates such as live notifications, chat, or collaborative editors.',
    starTip: 'Also mention Server-Sent Events (SSE) when updates are strictly server-to-client.'
  },
  {
    id: 'stored-q-7',
    question: 'Your team needs to ship a major feature under a tight deadline while technical debt is slowing down builds. How do you balance both?',
    category: 'Scenario-Based',
    categoryLabel: '⚡ Scenario-Based',
    difficulty: 'Medium',
    expected_topics: ['Prioritization', 'CI/CD', 'Risk Management', 'Incremental Refactoring'],
    concept: 'Evaluates engineering judgment, scope management, and pragmatic delivery.',
    answer:
      'Break the feature into an MVP behind feature flags so core value ships on time safely. Fix only the high-risk debt directly blocking the release, document remaining shortcuts with clear owners, and schedule dedicated cleanup right after launch.',
    starTip: 'Demonstrate stakeholder communication—explain trade-offs in terms of user impact and reliability.'
  },
  {
    id: 'stored-q-8',
    question: 'What motivates you about this role, and what kind of engineering culture helps you do your best work?',
    category: 'HR',
    categoryLabel: '🤝 HR & Behavioral',
    difficulty: 'Easy',
    expected_topics: ['Role Alignment', 'Ownership', 'Continuous Learning', 'Engineering Culture'],
    concept: 'Assesses role fit, motivation, and long-term alignment with the team.',
    answer:
      'Connect your past experience directly to the company’s product domain and technical challenges. Highlight that you thrive in collaborative environments with clear ownership, constructive code reviews, automated testing, and measurable user impact.',
    starTip: 'Keep your answer specific to the target role rather than giving a generic career summary.'
  }
];
