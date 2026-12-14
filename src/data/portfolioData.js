// Everything about Keenan lives here. Edit this file to change the site's text,
// links and projects; the 3D scene and its panels read from it.

export const person = {
  name: "Keenan Jajeh",
  role: "Full-stack and data engineer",
  city: "Chicago",
  photo: "./keenan-hat.jpg",
  photoAlt: "Keenan Jajeh smiling in a black cowboy hat against a blue backdrop",
  pitch:
    "I’m a full-stack developer with a CS degree from DePaul, focused on data engineering and the systems that turn messy data into something people can actually use. I build end to end, from PostgreSQL schemas and Node, Go and Python services to React front ends, and I build AI into products too.",
  about: [
    "I’m from Chicago, and most of what I build sits across the whole stack: a database schema I’ve thought hard about, an API that does what it says, and an interface that feels natural to use. I’m just as comfortable with the networking and troubleshooting that come with shipping and running things.",
    "The project that showed me I like data work is the IFNBL league platform. Its ETL pipeline takes messy per-game box scores, cleans and normalizes them, and loads them into a schema you can query. It’s a smaller version of the problem every sports-data company solves.",
    "I use AI tools every day, and the job agent in my multi-app platform is where I’ve pushed LLMs and embeddings furthest.",
    "Outside of work I do photography and videography, build PCs, and look for anything in sports that can be counted. That last one keeps turning into projects.",
  ],
  openTo: "Open to full-stack, data engineering and software engineering roles in Chicago, remote, or with relocation.",
};

export const links = {
  booking: "https://calendly.com/kjajeh34/30min",
  resume: "./Keenan-Jajeh-Resume.pdf",
  github: "https://github.com/keenan34",
  linkedin: "https://www.linkedin.com/in/keenan-jajeh",
  email: "Kjajeh@depaul.edu",
};

export const projects = [
  {
    name: "Will It Translate",
    pitch: "A Bayesian model of how Triple-A hitting skills carry over to MLB, tested on 2025 and 2026 call-ups and applied to every 2026 Triple-A hitter. Pick a team and see its hitters' projected 2027 MLB skills.",
    links: [
      { label: "Pick your team", href: "/will-it-translate/teams/" },
      { label: "Write-up", href: "/will-it-translate/" },
      { label: "Source", href: "https://github.com/keenan34/will-it-translate" },
    ],
    points: [
      "Models 5.6 million pitches of Triple-A and MLB Statcast data in PyMC: talent shared across levels, park and league effects, and each hitter's own translation and season-to-season change.",
      "In time-ordered tests it beat a Marcel-style projection and a mixed model on all six skills, and its 80% ranges held 82% of hitters.",
      "The 2027 projections for all 565 hitters on 30 teams were published before the season, to be scored after it.",
    ],
    stack: ["Python", "PyMC", "DuckDB", "dbt", "Polars", "React"],
  },
  {
    name: "AI Job Agent",
    pitch: "A personalized job search tool that ranks openings across roughly 490 company boards and helps members apply.",
    links: [{ label: "Platform showcase", href: "https://github.com/keenan34/multi-app-platform" }],
    points: ["Retrieves listings from Greenhouse, Lever, Ashby and Workday, then ranks matches with Voyage embeddings and Claude.", "Drafts application answers and fills forms locally through Playwright or a browser extension. Members review before submitting."],
    stack: ["Go", "PostgreSQL", "Voyage", "Claude", "Playwright"],
  },
  {
    name: "BlitzWatch",
    pitch: "Predicts whether an NFL defense will blitz, using only what's known before the snap.",
    links: [{ label: "Source", href: "https://github.com/keenan34/BlitzWatch" }],
    points: [
      "A LightGBM model trained on 121,340 pass plays (2018–2023) from nflverse, graded on a held-out 2023 season: 0.685 ROC-AUC against a 0.659 baseline.",
      "Rebuilt after finding the first version leaked post-snap data into its features. The honest model scores lower and actually predicts.",
      "A Flask API serves predictions to a React and Tailwind front end, with 19 tests covering the label logic, a leakage guard and the API.",
    ],
    stack: ["Python", "LightGBM", "Pandas", "Flask", "React", "Docker"],
  },
  {
    name: "Multi-App Social Platform",
    pitch:
      "A members-only platform for my friend group that I designed, built and run myself: one login, one Go server and one PostgreSQL database behind nine apps, with 45 member accounts.",
    links: [{ label: "Source (public showcase)", href: "https://github.com/keenan34/multi-app-platform" }],
    points: [
      "Each app is its own React bundle. The Go binary embeds them all and sends each link to the app that owns it.",
      "Shared pieces across apps: sessions, roles and admin approval, profile photos, notifications, comment threads.",
      "128 versioned SQL migrations and 500+ Go tests. CI runs the tests, builds a Docker image and deploys to Cloud Run, with migrations against Cloud SQL.",
    ],
    apps: [
      { name: "Fantasy", text: "The league hub: power rankings, weekly matchups, team pages, NFL and NBA player pages, a parlay center, surveys, and a live draft room. A deal-or-no-deal game sets the draft order." },
      { name: "Game analyzer", text: "Pregame NFL breakdowns built from nflverse play-by-play (EPA, success rate, explosive plays), depth charts, injuries and National Weather Service forecasts, with every source tracked." },
      { name: "Movie Club", text: "Members take turns picking the movie: OMDb search, a nomination pool, 0–10 ratings and reviews, watch tracking, admin controls, and a self-hosted Stremio client." },
      { name: "Workouts", text: "Plans, today’s session with set tracking, history, and bodyweight charts. Mobile-first with accessible charts." },
      { name: "Games", text: "Tier lists with a shared feed, daily crosswords, a Street View geography guesser, quizbowl, Word Otaku, and a graph editor." },
      { name: "Timeline, Yearbook & Albums", text: "The group’s history from 1997 to now, with member-submitted events, photos and comment threads, a page-turning yearbook, and shared photo albums." },
    ],
    stack: ["Go", "PostgreSQL", "React", "TypeScript", "Docker", "GCP Cloud Run", "Claude API", "Voyage", "Playwright"],
  },
  {
    name: "Ripple",
    pitch: "Alternate sports history: change one moment and see how the seasons after it play out.",
    links: [{ label: "playripple.app", href: "https://playripple.app" }],
    points: [
      "A deterministic simulation engine with a structured world-state model. A seed always gives the same result, so every result has a link you can share.",
      "Creator Studio, where people build scenarios on a visual decision graph and publish them as immutable versions.",
    ],
    stack: ["Next.js", "React", "TypeScript", "Supabase", "PostgreSQL"],
  },
  {
    name: "IFNBL league platform",
    pitch: "The site for a rec basketball league: standings, schedules and player stats across three seasons.",
    links: [
      { label: "ifnbl.com", href: "https://ifnbl.com" },
      { label: "Source", href: "https://github.com/keenan34/ifn-league-platform" },
    ],
    points: [
      "A Node ETL pipeline loads per-game box-score JSON into a normalized PostgreSQL schema. It reconciles mismatched keys, fixes malformed values and logs every correction.",
      "Live updates over Socket.IO, with JWT-protected admin endpoints and CORS scoped to each environment.",
    ],
    stack: ["React", "Node.js", "Express", "PostgreSQL", "Socket.IO"],
  },

];

export const experience = [
  {
    org: "Stars Tech Group",
    title: "Software Engineer",
    when: "Jan 2025 – present",
    points: [
      "Build and ship custom websites and web apps for clients, from requirements through deployment.",
      "Built and ran the registration and payment platform for a national convention of 40,000+ attendees, covering online and on-site sign-up.",
      "Kept the AWS-hosted checkout up through a three-day, high-traffic event.",
      "Built REST APIs and third-party integrations on PostgreSQL schemas designed for high-volume attendee and transaction data, and integrated PCI-DSS-compliant payment gateways.",
    ],
  },
];

export const education = {
  org: "DePaul University",
  title: "B.S. Computer Science",
  when: "2021 – 2024",
  note: "Dean’s List, Jarvis College of Computing and Digital Media. Coursework in distributed systems, AI, data analysis and software engineering.",
};

export const skills = [
  { group: "Languages", items: "TypeScript, JavaScript, Python, Go, Java, SQL, C/C++, Bash" },
  { group: "Front end", items: "React, Next.js, Tailwind, Three.js, D3.js, HTML/CSS" },
  { group: "Back end", items: "Node.js, Express, Go, REST APIs, JWT auth, Socket.IO" },
  { group: "Data", items: "PostgreSQL, MySQL, MongoDB, Supabase, DuckDB, dbt, Pandas, NumPy, Polars" },
  { group: "Modeling", items: "Bayesian hierarchical models (PyMC), LightGBM, time-ordered validation, simulation studies" },
  { group: "Cloud", items: "AWS (EC2, S3, RDS), GCP (Cloud Run, Cloud SQL, Cloud Scheduler), Docker, CI/CD, Linux" },
  { group: "AI", items: "LLM integration (Claude API), embeddings and semantic search, AI agents and browser automation (Playwright), in-browser models (WebLLM)" },
];
