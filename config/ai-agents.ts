export type AgentDefinition = {
  id: string;
  name: string;
  responsibility: string;
  output: string;
  phase: string;
};

export const rahgoAgents: AgentDefinition[] = [
  { id: "discovery", name: "Discovery Agent", responsibility: "Find new opportunity announcements from approved public sources.", output: "Candidate source and listing references", phase: "Source discovery" },
  { id: "source-discovery", name: "Source Discovery Agent", responsibility: "Find and assess potential official provider websites and collection methods.", output: "Source proposals for admin review", phase: "Source discovery" },
  { id: "extraction", name: "Extraction Agent", responsibility: "Extract opportunity facts and preserve evidence URLs.", output: "Structured private draft", phase: "Data preparation" },
  { id: "eligibility", name: "Eligibility Agent", responsibility: "Identify nationality, age, education, field, experience and language requirements.", output: "Eligibility rules plus unknowns", phase: "Data preparation" },
  { id: "verification", name: "Verification Agent", responsibility: "Check provider, source announcement, dates and application destination.", output: "Evidence-backed checks", phase: "Quality checks" },
  { id: "duplicate", name: "Duplicate Agent", responsibility: "Compare title, provider, dates, URLs and content similarity.", output: "Duplicate and related-record warnings", phase: "Quality checks" },
  { id: "quality", name: "Quality Agent", responsibility: "Flag missing, conflicting, expired or suspicious information.", output: "Quality report and blockers", phase: "Quality checks" },
  { id: "publishing", name: "Publishing Agent", responsibility: "Prepare a complete admin review package; never publish a new listing itself.", output: "Pending-review package only", phase: "Human approval" },
  { id: "deadline", name: "Deadline Agent", responsibility: "Recheck deadlines and flag upcoming closures.", output: "Deadline update proposal", phase: "Monitoring" },
  { id: "monitoring", name: "Monitoring Agent", responsibility: "Detect changes to approved sources and previously published records.", output: "Recheck and update tasks", phase: "Monitoring" },
  { id: "translation", name: "Translation Agent", responsibility: "Prepare localized drafts while preserving dates, amounts, names and eligibility.", output: "Machine-translation draft for QA", phase: "Localization" },
  { id: "recommendation", name: "Recommendation Agent", responsibility: "Match published opportunities to user preferences after profile consent.", output: "Personalized recommendations", phase: "User workspace" }
];

export const aiPipelineStages = [
  "Approved source",
  "Discover",
  "Extract",
  "Eligibility",
  "Verify",
  "Deduplicate",
  "Quality check",
  "Admin review",
  "Publish"
];


export const domainDiscoveryAgents: AgentDefinition[] = [
  { id: "scholarship-discovery", name: "Scholarship Discovery Agent", responsibility: "Discover government, university and international scholarships; preserve separate coverage, eligibility, fee and deadline evidence.", output: "Scholarship draft with field-level evidence", phase: "Scholarships" },
  { id: "university-admission", name: "University Admission Agent", responsibility: "Discover degree programmes, intakes, tuition and application fees from official university admissions pages.", output: "Programme and admission draft", phase: "University admissions" },
  { id: "university-directory", name: "University Directory Agent", responsibility: "Propose university profiles, campuses, official domains, faculties and accreditation evidence.", output: "University profile proposal", phase: "University directory" },
  { id: "pakistan-jobs", name: "Pakistan Jobs Agent", responsibility: "Discover public and private sector vacancies in Pakistan from official portals and employers.", output: "Pakistan job draft", phase: "Pakistan jobs" },
  { id: "international-jobs", name: "International Jobs Agent", responsibility: "Discover international vacancies and capture visa sponsorship only when explicitly stated by the employer.", output: "International job draft with sponsorship evidence", phase: "International jobs" },
  { id: "internship-discovery", name: "Internship Discovery Agent", responsibility: "Discover Pakistan, international and remote internships with paid status, stipend, hours and duration separated.", output: "Internship draft", phase: "Internships" },
  { id: "fellowship-discovery", name: "Fellowship Agent", responsibility: "Discover academic, research, leadership, medical and youth fellowships.", output: "Fellowship draft", phase: "Fellowships" },
  { id: "grant-discovery", name: "Grants Agent", responsibility: "Discover research, student, startup, government and community funding opportunities.", output: "Grant draft with amount and currency evidence", phase: "Grants" },
  { id: "research-discovery", name: "Research Opportunity Agent", responsibility: "Discover research assistant, associate, PhD, postdoctoral and visiting researcher roles.", output: "Research position draft", phase: "Research" },
  { id: "competition-discovery", name: "Competition Agent", responsibility: "Discover coding, hackathon, AI, cybersecurity, essay, design and startup competitions.", output: "Competition draft", phase: "Competitions" },
  { id: "conference-discovery", name: "Conference Agent", responsibility: "Discover conferences, summits and forums with event dates, travel funding and registration links.", output: "Conference/event draft", phase: "Conferences" },
  { id: "course-discovery", name: "Course Agent", responsibility: "Discover free/paid courses and certifications; distinguish price, certificate availability and provider.", output: "Course draft", phase: "Courses" },
  { id: "deadline-monitoring", name: "Deadline Monitoring Agent", responsibility: "Recheck official closing dates, opening dates and intake status, then submit changes for review.", output: "Deadline-change proposal", phase: "Monitoring" },
  { id: "duplicate-detection", name: "Duplicate Detection Agent", responsibility: "Compare title, official URL, provider, dates, country and normalized content before queueing a new record.", output: "Duplicate or related-record report", phase: "Quality checks" },
  { id: "information-verification", name: "Information Verification Agent", responsibility: "Verify individual facts with official evidence and record unknown or conflicting fields without guessing.", output: "Field-level verification matrix", phase: "Verification" }
];
