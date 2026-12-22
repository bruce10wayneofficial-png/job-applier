export const stages = [
  "Draft",
  "In review",
  "Applied",
  "Interview",
  "Offer",
  "Rejected",
];
export const fields = {
  name: "Full name",
  contact: "Contact details",
  education: "Education",
  projects: "Projects",
  skills: "Skills (comma separated)",
  experience: "Experience",
  languages: "Languages",
  motivation: "Interests & motivation",
  availability: "Availability",
  locations: "Preferred locations",
  roles: "Target roles",
  source: "Evidence source",
  eligibility: "Work eligibility",
};
export type Profile = Record<keyof typeof fields, string>;
export type Job = {
  id: string;
  title: string;
  company: string;
  city: string;
  type: string;
  text: string;
  url: string;
  required: string;
  preferred: string;
  fact: string;
  date: string;
  de: boolean;
  saved?: boolean;
  stage?: string;
  notes?: string;
  cv?: string;
  letter?: string;
  submitted?: string;
  checks?: boolean;
};
export type Data = { profile: Profile; jobs: Job[]; watch: string[] };
export const empty = (): Data => ({
  profile: {
    name: "",
    contact: "",
    education: "",
    projects: "",
    skills: "",
    experience: "",
    languages: "",
    motivation: "",
    availability: "",
    locations: "Linz, Leonding, Hagenberg, Traun, Pasching, Wels",
    roles: "Internship, Working student",
    source: "",
    eligibility: "Unknown",
  },
  jobs: [],
  watch: [],
});
export const split = (s: string) =>
  s
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
export function has(text: string, word: string) {
  return new RegExp(
    "(^|[^a-z0-9])" +
      word.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
      "($|[^a-z0-9])",
  ).test(text.toLowerCase());
}
export const skills =
  "Python,SQL,Java,JavaScript,TypeScript,React,Node.js,C++,C#,Docker,Git,Excel,Power BI,Machine Learning,PostgreSQL,AWS,Azure,Kubernetes,Linux,TensorFlow,PyTorch,English,German,Deutsch,Englisch,SAP,Rust,Angular,Go,Spark,Pandas,HTML,CSS".split(
    ",",
  );
export function extract(s: string) {
  return skills.filter((x) => has(s, x)).join(", ");
}
export function match(j: Job, p: Profile) {
  const req = split(j.required),
    pref = split(j.preferred),
    all = [...req, ...pref];
  const found = (x: string) => has(p.skills + " " + p.languages, x);
  const missing = req.filter((x) => !found(x)),
    nice = pref.filter((x) => !found(x));
  const ratio = (n: number, d: number) => (d ? n / d : 0);
  const factors = [
    Math.round(
      25 *
        ratio(
          2 * (req.length - missing.length) + pref.length - nice.length,
          2 * req.length + pref.length,
        ),
    ),
    Math.round(
      20 *
        ratio(
          all.filter((x) => has(p.projects + " " + p.experience, x)).length,
          all.length,
        ),
    ),
    /computer science|informatik|artificial intelligence|software|data science/i.test(
      p.education,
    )
      ? 15
      : p.education
        ? 7
        : 0,
    split(p.roles).some((x) => has(j.title + " " + j.type, x)) ? 10 : 0,
    has(p.languages, j.de ? "German" : "English") ||
    has(p.languages, j.de ? "Deutsch" : "Englisch")
      ? 10
      : 0,
    split(p.locations).some((x) => has(j.city, x)) ? 10 : 0,
    p.availability ? 5 : 0,
    p.motivation
      .split(/\s+/)
      .some((x) => x.length > 3 && has(j.text + " " + j.title, x))
      ? 5
      : 0,
  ];
  const flags = [
    ...missing.map((x) => "Check requirement · " + x),
    ...(!factors[4] ? ["Verify language level"] : []),
    ...(p.eligibility !== "Confirmed" ? ["Check work eligibility"] : []),
    ...(!p.availability ? ["Confirm availability"] : []),
    ...(!req.length ? ["Review required skills"] : []),
  ];
  return {
    score: factors.reduce((a, b) => a + b),
    flags,
    nice,
    factors,
    matched: all.filter(found),
  };
}
export function docs(j: Job, p: Profile, template = "Student") {
  const de = j.de;
  const relevant = match(j, p).matched;
  const sorted = split(p.skills).sort(
    (a, b) =>
      Number(relevant.some((x) => has(b, x))) -
      Number(relevant.some((x) => has(a, x))),
  );
  const sections = [
    [de ? "Ausbildung" : "Education", p.education],
    [de ? "Projekte" : "Projects", p.projects],
    [de ? "Kenntnisse" : "Skills", sorted.join(", ")],
    [de ? "Berufserfahrung" : "Experience", p.experience],
    [de ? "Sprachen" : "Languages", p.languages],
    [de ? "Verfügbarkeit" : "Availability", p.availability],
  ];
  const order =
    template === "Student"
      ? [0, 1, 2, 3, 4, 5]
      : template === "Technical"
        ? [2, 1, 3, 0, 4, 5]
        : [3, 2, 0, 1, 4, 5];
  const cv = [
    p.name,
    p.contact,
    j.title + " · " + j.company,
    ...order
      .map((i) => sections[i])
      .filter((s) => s[1])
      .map(([a, b]) => "\n" + a.toUpperCase() + "\n" + b),
  ].join("\n");
  const example = p.projects || p.experience || p.education;
  const letter = de
    ? `Sehr geehrtes Recruiting-Team,

ich bewerbe mich für die Position „${j.title}“ bei ${j.company} in ${j.city}. ${j.fact} ${p.motivation}

${example}

${relevant.length ? "Für die ausgeschriebene Stelle bringe ich Kenntnisse in folgenden Bereichen mit: " + relevant.join(", ") + ". " : ""}Gerne würde ich in einem persönlichen Gespräch mehr über die Aufgaben Ihres Teams erfahren. ${p.availability}

Mit freundlichen Grüßen
${p.name}`
    : `Dear Hiring Team,

I am applying for the ${j.title} position at ${j.company} in ${j.city}. ${j.fact} ${p.motivation}

${example}

${relevant.length ? "Your focus on " + relevant.join(", ") + " connects directly with the skills I would like to put to work on your team. " : ""}I would welcome a conversation about the problems you are working on and where I could contribute. ${p.availability}

Kind regards,
${p.name}`;
  return { cv, letter };
}
export function demo(): Data {
  const profile = {
    ...empty().profile,
    name: "Raju Mahato",
    contact: "raju@example.com · Linz, Austria",
    education: "BSc Artificial Intelligence, JKU Linz",
    projects:
      "I built a Python and SQL tool to explore public transport data, used Git to track changes and tested machine learning models with Pandas.",
    skills:
      "Python, SQL, Git, Machine Learning, Pandas, Java, React, TypeScript",
    languages: "English C1, German B1",
    availability: "I am available from July through August.",
    motivation:
      "I want to work on software that turns data into useful decisions.",
    source: "Illustrative student profile",
    eligibility: "Unknown",
  };
  const rows = [
    [
      "Dynatrace",
      "Software Engineering Intern",
      "Linz",
      "Python, Git, SQL",
      "Java",
      "The team builds tools to understand software performance.",
    ],
    [
      "Tractive",
      "Machine Learning Intern",
      "Pasching",
      "Python, Machine Learning, Pandas",
      "Docker",
      "The team studies activity data from pet trackers.",
    ],
    [
      "Fabasoft",
      "Working Student – Data Science",
      "Linz",
      "Python, SQL, Git",
      "React, Docker",
      "The team works on data analysis for digital documents.",
    ],
    [
      "Bosch",
      "Data Analytics Intern",
      "Linz",
      "Python, SQL",
      "Excel",
      "The team analyzes manufacturing data.",
    ],
    [
      "KEBA",
      "Embedded Software Intern",
      "Linz",
      "Java, Git",
      "C++",
      "The team develops industrial control software.",
    ],
    [
      "Siemens",
      "AI Research Intern",
      "Vienna",
      "Python, PyTorch",
      "Git",
      "The team investigates data quality in industrial systems.",
    ],
    [
      "MIC",
      "IT-Praktikum",
      "Linz",
      "Java, SQL",
      "Linux",
      "Das Team entwickelt Software für den internationalen Handel.",
    ],
    [
      "Cloudflight",
      "Full Stack Intern",
      "Hagenberg",
      "React, TypeScript",
      "Angular",
      "The team builds web applications.",
    ],
    [
      "voestalpine",
      "Data Engineering Intern",
      "Linz",
      "Python, SQL",
      "Spark",
      "The team develops data pipelines.",
    ],
    [
      "RISC Software",
      "Research Assistant",
      "Hagenberg",
      "Python, Git",
      "Linux",
      "The team develops simulation software.",
    ],
    [
      "TGW",
      "Robotics Intern",
      "Wels",
      "C++, Git",
      "Python",
      "The team develops warehouse software.",
    ],
    [
      "COUNT IT",
      "Junior Developer",
      "Linz",
      "Java, SQL",
      "Docker",
      "The team develops enterprise software.",
    ],
  ];
  const jobs = Array.from({ length: 36 }, (_, i) => {
    const [company, title, city, required, preferred, fact] = rows[i % 12];
    const j: Job = {
      company,
      title: i < 12 ? title : title + (i < 24 ? " · Summer" : " · Part-time"),
      city,
      required,
      preferred,
      fact,
      text:
        fact +
        " " +
        (title === "IT-Praktikum" ? "Kenntnisse in " : "Work with ") +
        required +
        ".",
      url: "",
      id: String(i),
      type: title.includes("Student") ? "Working student" : "Internship",
      date: new Date(Date.now() - (i + 1) * 3600000 * 5).toISOString(),
      de: title === "IT-Praktikum",
      saved: [1, 6, 9].includes(i),
      stage:
        i < 12
          ? ""
          : i < 18
            ? "Draft"
            : i < 22
              ? "In review"
              : i < 32
                ? "Applied"
                : i < 35
                  ? "Interview"
                  : "Offer",
    };
    return j.stage ? { ...j, ...docs(j, profile) } : j;
  });
  return {
    profile,
    jobs,
    watch: ["Dynatrace", "Tractive", "Fabasoft", "KEBA"],
  };
}
