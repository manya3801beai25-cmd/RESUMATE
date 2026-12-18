/**
 * Personalized Career Roadmap Catalog
 * Provides structured phased milestones, skills checklists, tips, and project ideas.
 * Aligns with Course Syllabus: State Management, Conditional Rendering, Lists, Custom Hooks
 */

export const CAREER_ROADMAPS = [
  {
    id: 'ml_engineer',
    title: 'Machine Learning Engineer',
    icon: '🧠',
    category: 'Artificial Intelligence & Data',
    salary: '₹14 - 30 LPA',
    description: 'Master data pipelines, statistical modeling, neural networks, and scalable ML model inference.',
    phases: [
      {
        id: 'ml-p1',
        title: 'Phase 1: Python & Mathematical Foundations',
        steps: [
          {
            id: 'ml-s1',
            title: 'Core Python & Algorithmic Problem Solving',
            skills: ['Python Basics', 'OOPs in Python', 'File Handling & JSON', 'List Comprehensions', 'Decorators & Generators'],
            learningTips: 'Write clean idiomatic Python 3 code with type hinting and exception handling.',
            projectIdea: 'Build an automated CLI dataset cleaner that validates null values and data types.'
          },
          {
            id: 'ml-s2',
            title: 'Mathematics, Linear Algebra & Statistics',
            skills: ['Descriptive Statistics', 'Probability Distributions', 'Matrix Multiplication & Vectors', 'Calculus & Gradients'],
            learningTips: 'Understand mean, variance, covariance, eigenvalues, and how gradient descent minimizes loss.',
            projectIdea: 'Implement linear regression and gradient descent from scratch using only Python math.'
          }
        ]
      },
      {
        id: 'ml-p2',
        title: 'Phase 2: Scientific Data Stack & Feature Engineering',
        steps: [
          {
            id: 'ml-s3',
            title: 'NumPy for Matrix & Vector Operations',
            skills: ['NumPy Arrays', 'Broadcasting', 'Vectorized Operations', 'Array Slicing & Reshaping'],
            learningTips: 'Avoid slow Python loops by leveraging vectorized NumPy C-speed array operations.',
            projectIdea: 'Create an image filter processor that transforms image matrices with NumPy broadcasting.'
          },
          {
            id: 'ml-s4',
            title: 'Pandas for Data Manipulation & Wrangling',
            skills: ['DataFrames & Series', 'GroupBy & Aggregations', 'Missing Data Imputation', 'Data Merging & Concat'],
            learningTips: 'Master pandas indexing (.loc, .iloc), datetime operations, and pivot tables.',
            projectIdea: 'Analyze Kaggle Titanic or Housing Prices dataset and generate statistical insights.'
          }
        ]
      },
      {
        id: 'ml-p3',
        title: 'Phase 3: Machine Learning Algorithms & Model Evaluation',
        steps: [
          {
            id: 'ml-s5',
            title: 'Scikit-Learn & Classical Machine Learning',
            skills: ['Linear & Logistic Regression', 'Decision Trees & Random Forests', 'K-Means Clustering', 'Cross Validation & Hyperparameter Tuning'],
            learningTips: 'Focus on train-test splits, overfitting vs underfitting, and precision/recall/F1 metrics.',
            projectIdea: 'Train an end-to-end customer churn prediction classifier with ROC-AUC curve evaluation.'
          },
          {
            id: 'ml-s6',
            title: 'Deep Learning & Neural Networks',
            skills: ['Perceptrons & Multi-Layer Neural Nets', 'PyTorch / TensorFlow Basics', 'Convolutional Neural Networks (CNN)', 'Recurrent / Transformers'],
            learningTips: 'Understand backpropagation, activation functions (ReLU, Softmax), and Adam optimizer.',
            projectIdea: 'Build an MNIST handwritten digit classifier or sentiment classifier with PyTorch.'
          }
        ]
      },
      {
        id: 'ml-p4',
        title: 'Phase 4: MLOps, Containerization & Production Deployment',
        steps: [
          {
            id: 'ml-s7',
            title: 'Model Deployment & REST API Serving',
            skills: ['FastAPI / Flask for ML', 'Docker Containerization', 'Model Serialization (Pickle/ONNX)', 'Cloud Deployment (AWS/GCP)'],
            learningTips: 'Wrap your trained ML model inside a containerized FastAPI endpoint ready for production.',
            projectIdea: 'Deploy a live Resumate AI score predictor API containerized with Docker on cloud.'
          }
        ]
      }
    ]
  },
  {
    id: 'fullstack',
    title: 'Full Stack Web Developer',
    icon: '⚡',
    category: 'Web & Cloud Engineering',
    salary: '₹10 - 24 LPA',
    description: 'Architect modern responsive frontend client applications, RESTful backend APIs, and database schemas.',
    phases: [
      {
        id: 'fs-p1',
        title: 'Phase 1: Frontend Core & Responsive Design',
        steps: [
          {
            id: 'fs-s1',
            title: 'HTML5, CSS3, Flexbox & Grid',
            skills: ['Semantic HTML5', 'Box Model & Responsive Design', 'Flexbox & CSS Grid', 'Mobile-First Layouts', 'Tailwind CSS'],
            learningTips: 'Prioritize accessibility (ARIA), fluid layouts, and clean utility classes.',
            projectIdea: 'Build a responsive cyber-themed landing page with mobile hamburger drawer navigation.'
          },
          {
            id: 'fs-s2',
            title: 'Modern JavaScript (ES6+)',
            skills: ['Let/Const & Scope', 'Arrow Functions & Destructuring', 'Promises & Async/Await', 'Fetch API & DOM Handling', 'LocalStorage & JSON'],
            learningTips: 'Master asynchronous event loops, array methods (map, filter, reduce), and module imports.',
            projectIdea: 'Develop an interactive client-side Task Manager with search, filter, and localStorage.'
          }
        ]
      },
      {
        id: 'fs-p2',
        title: 'Phase 2: Modern React Architecture & State Management',
        steps: [
          {
            id: 'fs-s3',
            title: 'React Fundamentals & Component Architecture',
            skills: ['JSX & Props', 'useState & State Management', 'Lists & Conditional Rendering', 'Controlled Forms & Events'],
            learningTips: 'Keep components pure, reusable, and practice lifting state up to common ancestors.',
            projectIdea: 'Create an interactive ATS Resume Score previewer with live field updates.'
          },
          {
            id: 'fs-s4',
            title: 'Advanced React Hooks & React Router',
            skills: ['useEffect & Data Fetching', 'useRef, useMemo, useCallback', 'React Router (Routes, Route, Dynamic Params)', 'Context API for Global State'],
            learningTips: 'Optimize render cycles with useMemo and architect clean SPA routes with 404 pages.',
            projectIdea: 'Build a multi-page portfolio site with protected routes and dynamic theme switcher.'
          }
        ]
      },
      {
        id: 'fs-p3',
        title: 'Phase 3: Backend APIs & Database Persistence',
        steps: [
          {
            id: 'fs-s5',
            title: 'Node.js, Express & REST APIs',
            skills: ['Node.js Runtime', 'Express Router & Middleware', 'RESTful API Standards', 'JWT Authentication & Cookies', 'Input Validation'],
            learningTips: 'Follow REST conventions with proper HTTP status codes (200, 201, 400, 404, 500).',
            projectIdea: 'Build a secure authentication & user profile REST API with JWT tokens.'
          },
          {
            id: 'fs-s6',
            title: 'Relational & NoSQL Databases',
            skills: ['PostgreSQL & SQL Queries', 'Foreign Keys & Joins', 'Prisma ORM / Mongoose', 'Database Indexing & Transactions'],
            learningTips: 'Write optimized queries and ensure relational schema integrity with foreign keys.',
            projectIdea: 'Design a Job Board database schema with applications, recruiters, and candidate profiles.'
          }
        ]
      },
      {
        id: 'fs-p4',
        title: 'Phase 4: Full-Stack Capstone & CI/CD Deployment',
        steps: [
          {
            id: 'fs-s7',
            title: 'Full Stack Integration & Production Launch',
            skills: ['Full Stack CRUD Workflows', 'Debounce & Pagination', 'Git & GitHub Collaboration', 'Vercel / Render Deployment', 'CI/CD Pipelines'],
            learningTips: 'Combine frontend React with backend Node.js and deploy live with automated GitHub Actions.',
            projectIdea: 'Deploy the complete Resumate Career Portal with real-time job application tracking.'
          }
        ]
      }
    ]
  },
  {
    id: 'java_backend',
    title: 'Java Backend Specialist',
    icon: '☕',
    category: 'Enterprise Engineering',
    salary: '₹12 - 25 LPA',
    description: 'Build enterprise-grade, high-scale microservices using Java, Spring Boot, Hibernate, and Apache Kafka.',
    phases: [
      {
        id: 'java-p1',
        title: 'Phase 1: Core Java & Object-Oriented Design',
        steps: [
          {
            id: 'java-s1',
            title: 'Core Java Fundamentals & OOPs',
            skills: ['OOPs (Polymorphism, Inheritance, Encapsulation)', 'Java Collections Framework', 'Exception Handling', 'Generics & Lambdas', 'Multithreading Basics'],
            learningTips: 'Understand memory models (Heap vs Stack), immutable objects, and stream APIs.',
            projectIdea: 'Build a banking transaction console system implementing OOPs principles.'
          },
          {
            id: 'java-s2',
            title: 'Data Structures & Algorithms in Java',
            skills: ['Arrays & HashMaps', 'LinkedLists & Trees', 'Sorting & Binary Search', 'Time & Space Complexity (Big-O)'],
            learningTips: 'Practice solving standard LeetCode problems with optimal O(N) time complexity.',
            projectIdea: 'Implement a LRU Cache data structure using HashMap and Doubly LinkedList.'
          }
        ]
      },
      {
        id: 'java-p2',
        title: 'Phase 2: Spring Boot & Enterprise Persistence',
        steps: [
          {
            id: 'java-s3',
            title: 'Spring Framework & Spring Boot',
            skills: ['Dependency Injection & IoC', 'Spring MVC & REST Controllers', 'Spring Boot Auto-Configuration', 'Application Properties & Profiles'],
            learningTips: 'Learn how Spring manages Bean lifecycles and creates clean REST microservices.',
            projectIdea: 'Develop a Job Application REST microservice with CRUD endpoints in Spring Boot.'
          },
          {
            id: 'java-s4',
            title: 'Hibernate, JPA & Relational Databases',
            skills: ['Hibernate ORM', 'JPA Repositories', 'Entity Relationships (OneToMany, ManyToMany)', 'PostgreSQL / MySQL Integration'],
            learningTips: 'Avoid N+1 query problem by using JOIN FETCH and index critical lookup columns.',
            projectIdea: 'Build an E-Commerce backend with user, product, order, and payment JPA entities.'
          }
        ]
      },
      {
        id: 'java-p3',
        title: 'Phase 3: Microservices, Kafka & Docker',
        steps: [
          {
            id: 'java-s5',
            title: 'Microservices Architecture & Event Streaming',
            skills: ['API Gateway & Service Discovery', 'Apache Kafka Messaging', 'Docker Containerization', 'JUnit & Mockito Testing'],
            learningTips: 'Use Kafka topics for decoupling services and write automated unit tests with Mockito.',
            projectIdea: 'Build an asynchronous notification microservice that listens to Kafka job events.'
          }
        ]
      }
    ]
  },
  {
    id: 'data_analyst',
    title: 'Data Analyst & Business Intelligence',
    icon: '📊',
    category: 'Analytics & Business Insights',
    salary: '₹8 - 18 LPA',
    description: 'Master SQL data extraction, exploratory data analysis with Pandas, and executive dashboards with Tableau.',
    phases: [
      {
        id: 'da-p1',
        title: 'Phase 1: Advanced SQL & Data Extraction',
        steps: [
          {
            id: 'da-s1',
            title: 'Relational Database Querying & Aggregations',
            skills: ['SELECT, WHERE, GROUP BY', 'JOINs (INNER, LEFT, FULL)', 'Window Functions (ROW_NUMBER, RANK)', 'Subqueries & CTEs'],
            learningTips: 'Write fast aggregation queries and understand partition window functions.',
            projectIdea: 'Analyze a retail database to find customer lifetime value and repeat purchase rates.'
          }
        ]
      },
      {
        id: 'da-p2',
        title: 'Phase 2: Python for Data Analysis',
        steps: [
          {
            id: 'da-s2',
            title: 'Pandas, NumPy & Exploratory Data Analysis (EDA)',
            skills: ['Pandas Data Cleaning', 'Handling Outliers & Missing Values', 'Matplotlib & Seaborn Visualizations', 'Hypothesis Testing'],
            learningTips: 'Use correlation heatmaps and boxplots to spot actionable business trends.',
            projectIdea: 'Perform full exploratory analysis on job market salaries and tech stack trends.'
          }
        ]
      },
      {
        id: 'da-p3',
        title: 'Phase 3: Business Intelligence & Dashboards',
        steps: [
          {
            id: 'da-s3',
            title: 'Tableau, PowerBI & Storytelling',
            skills: ['Interactive Dashboards', 'Calculated Fields & Parameters', 'Executive KPI Cards', 'Data Storytelling & Presentations'],
            learningTips: 'Design clean visual hierarchies with high data-to-ink ratios for executives.',
            projectIdea: 'Build an interactive HR Analytics dashboard tracking hiring pipelines and dropouts.'
          }
        ]
      }
    ]
  }
];

/**
 * Calculates total skills count for a roadmap
 */
export function getRoadmapStats(roadmap) {
  if (!roadmap || !roadmap.phases) return 0;
  let totalSkills = 0;
  roadmap.phases.forEach(phase => {
    (phase.steps || []).forEach(step => {
      totalSkills += (step.skills || []).length;
    });
  });
  return totalSkills;
}

/**
 * Extracts a flat list of all skills across all phases of a roadmap
 */
export function getAllRoadmapSkills(roadmap) {
  if (!roadmap || !roadmap.phases) return [];
  const skills = [];
  roadmap.phases.forEach(phase => {
    (phase.steps || []).forEach(step => {
      (step.skills || []).forEach(s => skills.push(s));
    });
  });
  return skills;
}

/**
 * Cross-checks user's resume skills against a career roadmap
 * Returns mastered skills and next priority skills to learn
 */
export function crossCheckResumeWithRoadmap(userSkills = [], roadmap) {
  if (!roadmap) return { masteredInResume: [], toLearnNext: [], overlapPercentage: 0 };

  const allRoadmapSkills = getAllRoadmapSkills(roadmap);
  if (allRoadmapSkills.length === 0) return { masteredInResume: [], toLearnNext: [], overlapPercentage: 0 };

  // Normalize user skills for comparison
  const normalizedUserSkills = (userSkills || []).map(s => {
    return (typeof s === 'string' ? s : '').toLowerCase().replace(/[-_.\s]/g, '');
  }).filter(Boolean);

  const masteredInResume = [];
  const toLearnNext = [];

  allRoadmapSkills.forEach(roadmapSkill => {
    const norm = roadmapSkill.toLowerCase().replace(/[-_.\s]/g, '');
    const hasMatch = normalizedUserSkills.some(u => {
      return u === norm || (u.length > 2 && norm.includes(u)) || (norm.length > 2 && u.includes(norm));
    });

    if (hasMatch) {
      masteredInResume.push(roadmapSkill);
    } else {
      toLearnNext.push(roadmapSkill);
    }
  });

  const overlapPercentage = Math.round((masteredInResume.length / allRoadmapSkills.length) * 100);

  return {
    masteredInResume,
    toLearnNext,
    overlapPercentage
  };
}

/**
 * Hardcoded Checkpoint Questions per Roadmap Track
 * Used as a reliable offline/API-limit fallback when Gemini quota or rate limits are reached.
 */
export const HARDCODED_ROADMAP_QUESTIONS = {
  ml_engineer: [
    {
      id: 'hc-ml-1',
      question: 'Why does vectorization in NumPy outperform standard Python loops for matrix operations?',
      category: 'Technical',
      difficulty: 'Easy',
      phase: 'Phase 2: Scientific Data Stack',
      answer:
        'NumPy arrays store homogeneous data in contiguous memory blocks and delegate operations to compiled C loops without Python interpreter type-checking overhead per element.',
      tip: 'Mention memory locality and broadcasting when explaining performance gains.'
    },
    {
      id: 'hc-ml-2',
      question: 'How do you detect and prevent overfitting when training a machine learning model?',
      category: 'Conceptual',
      difficulty: 'Medium',
      phase: 'Phase 3: ML Algorithms & Evaluation',
      answer:
        'Monitor training vs. validation loss using k-fold cross-validation. Prevent overfitting with regularization (L1/L2, dropout), early stopping, feature selection, or gathering more diverse training data.',
      tip: 'Tie your answer to bias-variance trade-off and metrics like ROC-AUC or F1-score.'
    },
    {
      id: 'hc-ml-3',
      question: 'Your deployed ML API has high inference latency in production. How would you diagnose and optimize it?',
      category: 'Scenario-Based',
      difficulty: 'Hard',
      phase: 'Phase 4: MLOps & Deployment',
      answer:
        'Profile preprocessing vs. model forward-pass latency, batch incoming requests, export weights to ONNX/TensorRT, quantize if accuracy permits, and cache frequent feature lookups in Redis.',
      tip: 'Explain how you validate accuracy regression before shipping quantized or distilled models.'
    },
    {
      id: 'hc-ml-4',
      question: 'Describe an ML project where data quality issues forced you to rethink your feature pipeline.',
      category: 'HR',
      difficulty: 'Medium',
      phase: 'Phase 2: Feature Engineering',
      answer:
        'Explain the missing-value or data-leakage issue you uncovered during EDA, how you built deterministic validation checks in Pandas, and the measurable boost in validation stability.',
      tip: 'Emphasize reproducibility and automated schema checks.'
    }
  ],
  fullstack: [
    {
      id: 'hc-fs-1',
      question: 'When should you lift state up vs. use React Context API or local state?',
      category: 'Technical',
      difficulty: 'Easy',
      phase: 'Phase 2: React Architecture',
      answer:
        'Keep state as local as possible; lift it to the nearest common parent when sibling components need to stay in sync; use Context API for cross-cutting concerns like auth or theme to avoid deep prop drilling.',
      tip: 'Note that frequent Context updates re-render all consumers unless split or memoized.'
    },
    {
      id: 'hc-fs-2',
      question: 'How do JWT authentication and HTTP-only cookies work together to secure a REST API?',
      category: 'Conceptual',
      difficulty: 'Medium',
      phase: 'Phase 3: Backend APIs & Databases',
      answer:
        'The server signs a short-lived JWT and sets it inside an HttpOnly, Secure, SameSite cookie so JavaScript cannot read it (mitigating XSS), while CSRF protection and refresh token rotation secure ongoing sessions.',
      tip: 'Compare localStorage vs. HttpOnly cookies for token storage security.'
    },
    {
      id: 'hc-fs-3',
      question: 'A React dashboard slows down while rendering and filtering 5,000 rows from an API. How do you fix it?',
      category: 'Scenario-Based',
      difficulty: 'Hard',
      phase: 'Phase 4: Full-Stack Capstone',
      answer:
        'Move filtering/pagination to the backend API, debounce search inputs on the client, virtualize long lists if needed, and memoize expensive derived calculations with useMemo.',
      tip: 'Mention measuring before and after with React DevTools Profiler.'
    },
    {
      id: 'hc-fs-4',
      question: 'Tell me about a full-stack feature you shipped end-to-end and a trade-off you had to make.',
      category: 'HR',
      difficulty: 'Easy',
      phase: 'Phase 4: Full-Stack Capstone',
      answer:
        'Walk through requirements, API contract design, database schema, frontend UX states (loading/error/empty), and how you balanced delivery speed with test coverage.',
      tip: 'Keep the focus on ownership and user impact.'
    }
  ],
  java_backend: [
    {
      id: 'hc-java-1',
      question: 'How does Spring Boot auto-configuration work, and what is the role of Dependency Injection?',
      category: 'Technical',
      difficulty: 'Easy',
      phase: 'Phase 2: Spring Boot',
      answer:
        'Dependency Injection decouples components by letting the Spring IoC container instantiate and wire beans. @SpringBootApplication enables auto-configuration, registering sensible beans conditionally based on classpath dependencies.',
      tip: 'Prefer constructor injection for immutability and easier unit testing with JUnit/Mockito.'
    },
    {
      id: 'hc-java-2',
      question: 'What is the Hibernate N+1 query problem, and how do you solve it in JPA?',
      category: 'Conceptual',
      difficulty: 'Medium',
      phase: 'Phase 2: Hibernate & JPA',
      answer:
        'Loading N parent entities with lazy child collections triggers 1 query for parents plus N extra queries per child access. Fix it with JOIN FETCH in JPQL, @EntityGraph, or batch fetching.',
      tip: 'Mention inspecting generated SQL logs during integration tests.'
    },
    {
      id: 'hc-java-3',
      question: 'A downstream payment microservice is timing out under heavy load. How do you protect your Spring Boot service?',
      category: 'Scenario-Based',
      difficulty: 'Hard',
      phase: 'Phase 3: Microservices & Kafka',
      answer:
        'Set strict connection/read timeouts, wrap calls in a Resilience4j circuit breaker with fallback behavior, offload non-blocking notifications to Kafka topics, and add idempotency keys.',
      tip: 'Explain graceful degradation so failures do not cascade across threads.'
    },
    {
      id: 'hc-java-4',
      question: 'How do you approach writing maintainable unit and integration tests for backend services?',
      category: 'HR',
      difficulty: 'Medium',
      phase: 'Phase 3: Microservices & Kafka',
      answer:
        'Unit test business logic quickly with JUnit 5 and Mockito, verify JPA/SQL queries and REST controllers with SpringBootTest/Testcontainers, and enforce CI checks before merging.',
      tip: 'Give an example of a regression caught by automated tests.'
    }
  ],
  data_analyst: [
    {
      id: 'hc-da-1',
      question: 'What is the difference between WHERE and HAVING, and when do you use SQL Window Functions?',
      category: 'Technical',
      difficulty: 'Easy',
      phase: 'Phase 1: Advanced SQL',
      answer:
        'WHERE filters individual rows before aggregation, whereas HAVING filters grouped results after GROUP BY. Window functions (ROW_NUMBER, RANK, SUM OVER) compute metrics across partitions without collapsing rows.',
      tip: 'Provide a practical example like ranking top 3 products per category.'
    },
    {
      id: 'hc-da-2',
      question: 'How do you handle missing values and outliers during Exploratory Data Analysis in Pandas?',
      category: 'Conceptual',
      difficulty: 'Medium',
      phase: 'Phase 2: Python for Data Analysis',
      answer:
        'Investigate whether missingness is random or structural; impute numeric gaps with median/group averages or flag missing categories, and examine outliers via IQR/z-scores before capping or segmenting.',
      tip: 'Always check how transformations impact downstream business KPIs.'
    },
    {
      id: 'hc-da-3',
      question: 'Stakeholders say your dashboard KPIs disagree with finance reports. How do you investigate?',
      category: 'Scenario-Based',
      difficulty: 'Medium',
      phase: 'Phase 3: BI & Dashboards',
      answer:
        'Reconcile metric definitions, timezone boundaries, filter defaults, and SQL join cardinality (checking for fan-out duplicates), then document a single source-of-truth metric glossary.',
      tip: 'Highlight clear communication with non-technical stakeholders.'
    },
    {
      id: 'hc-da-4',
      question: 'Tell me about an insight you uncovered that directly influenced a product or business decision.',
      category: 'HR',
      difficulty: 'Easy',
      phase: 'Phase 3: BI & Dashboards',
      answer:
        'Summarize the business question, the SQL/Pandas analysis you ran, how you visualized the trend clearly, and the concrete action or revenue/efficiency improvement that followed.',
      tip: 'Lead with the outcome, then explain the methodology briefly.'
    }
  ],
  general: [
    {
      id: 'hc-gen-1',
      question: 'How do you break down an unfamiliar technical skill on your roadmap into a portfolio-ready project?',
      category: 'Conceptual',
      difficulty: 'Easy',
      phase: 'Phase 1: Foundations',
      answer:
        'Start with core documentation and a minimal working prototype, define one clear real-world problem, add automated tests and error handling, and document architecture trade-offs in the README.',
      tip: 'Small, finished projects with clean demos beat oversized unfinished repos.'
    },
    {
      id: 'hc-gen-2',
      question: 'What strategies do you use to debug a complex issue across frontend, API, and database layers?',
      category: 'Technical',
      difficulty: 'Medium',
      phase: 'Phase 2: Core Engineering',
      answer:
        'Reproduce reliably with minimal inputs, isolate the failing boundary using network traces, structured server logs, and query plans, verify assumptions step by step, and add a regression test.',
      tip: 'Explain how you narrow the search space systematically instead of guessing.'
    },
    {
      id: 'hc-gen-3',
      question: 'A project requirement changes mid-sprint while you are halfway through implementation. How do you respond?',
      category: 'Scenario-Based',
      difficulty: 'Medium',
      phase: 'Phase 3: Delivery & Architecture',
      answer:
        'Clarify the goal behind the change, assess impact on existing schema/APIs, salvage reusable modules, communicate revised timeline trade-offs transparently, and ship incrementally.',
      tip: 'Show adaptability and pragmatic scope management.'
    },
    {
      id: 'hc-gen-4',
      question: 'How do you prioritize which skills to learn next when preparing for target roles?',
      category: 'HR',
      difficulty: 'Easy',
      phase: 'Phase 4: Career Readiness',
      answer:
        'Cross-check target job descriptions against current resume strengths, focus first on high-leverage core gaps, validate understanding by building projects, and practice explaining trade-offs aloud.',
      tip: 'Connect your learning plan directly to measurable readiness milestones.'
    }
  ]
};

/**
 * Returns hardcoded checkpoint questions for a given roadmap ID or role fallback.
 */
export function getHardcodedQuestionsForRole(roleId) {
  if (roleId && HARDCODED_ROADMAP_QUESTIONS[roleId]) {
    return HARDCODED_ROADMAP_QUESTIONS[roleId];
  }
  return HARDCODED_ROADMAP_QUESTIONS.general;
}

/**
 * Selects the closest hardcoded roadmap and hardcoded checkpoint questions
 * when the Gemini API limit or rate quota is reached.
 */
export function getHardcodedRoadmapFallback(targetRole = '') {
  const query = (typeof targetRole === 'string' ? targetRole : '').toLowerCase();

  let matched = CAREER_ROADMAPS.find((r) => r.title.toLowerCase() === query.trim());

  if (!matched) {
    if (/(ml|machine learning|ai|deep learning|pytorch|data scien)/i.test(query)) {
      matched = CAREER_ROADMAPS.find((r) => r.id === 'ml_engineer');
    } else if (/(java|spring|hibernate|kafka|backend)/i.test(query)) {
      matched = CAREER_ROADMAPS.find((r) => r.id === 'java_backend');
    } else if (/(data analyst|analytics|tableau|powerbi|sql|bi\b)/i.test(query)) {
      matched = CAREER_ROADMAPS.find((r) => r.id === 'data_analyst');
    } else if (/(full\s*stack|frontend|react|node|web|javascript|software)/i.test(query)) {
      matched = CAREER_ROADMAPS.find((r) => r.id === 'fullstack');
    }
  }

  const roadmap = matched || CAREER_ROADMAPS[1] || CAREER_ROADMAPS[0];
  return {
    roadmap,
    questions: getHardcodedQuestionsForRole(roadmap.id)
  };
}

