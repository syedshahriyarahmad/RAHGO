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
