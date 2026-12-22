export type SourceCandidate = {
  id: string;
  name: string;
  url: string;
  category: string;
  sourceType: string;
  access: "public" | "partial" | "temporarily-unavailable";
  status: "pilot-tested" | "fetched" | "needs-endpoint-check" | "paused";
  method: string;
  notes: string;
  testedOn: string;
  approval: "pending-admin-approval" | "paused";
};

export const sourceCandidates: SourceCandidate[] = [
  {
    id: "euraxess-jobs",
    name: "EURAXESS Jobs, Funding and Hosting",
    url: "https://euraxess.ec.europa.eu/jobs/search",
    category: "Research jobs, fellowships and funding",
    sourceType: "Official international research portal",
    access: "public",
    status: "pilot-tested",
    method: "TinyFish Agent · read-only browser pilot",
    notes: "The search page was publicly readable without sign-in. The pilot returned five sample job records with exact listing URLs and displayed deadlines. This validates page access only; no records were imported and no permission for recurring collection has been assumed.",
    testedOn: "2026-12-22",
    approval: "pending-admin-approval"
  },
  {
    id: "eu-study-scholarships",
    name: "European Commission — Scholarships and Funding",
    url: "https://education.ec.europa.eu/study-in-europe/planning-your-studies/scholarships-and-funding",
    category: "Scholarships and study funding",
    sourceType: "Official public information and referral directory",
    access: "public",
    status: "fetched",
    method: "TinyFish Fetch · public-page check",
    notes: "Public page fetched. It explains Erasmus Mundus and Erasmus+ routes and links to country, university and EURAXESS funding information. Treat it as a directory/referral source, not a canonical feed of individual scholarships.",
    testedOn: "2026-12-22",
    approval: "pending-admin-approval"
  },
  {
    id: "chevening",
    name: "Chevening Scholarships",
    url: "https://www.chevening.org/scholarships/",
    category: "Scholarships and fellowships",
    sourceType: "Official programme provider",
    access: "public",
    status: "fetched",
    method: "TinyFish Fetch · public-page check",
    notes: "Official programme information page is publicly readable. Individual country eligibility and application windows must be checked on the appropriate official pages before creating any opportunity record.",
    testedOn: "2026-12-22",
    approval: "pending-admin-approval"
  },
  {
    id: "un-careers",
    name: "United Nations Careers",
    url: "https://careers.un.org/",
    category: "Jobs and internships",
    sourceType: "Official organization careers portal",
    access: "public",
    status: "needs-endpoint-check",
    method: "TinyFish Fetch · public landing-page check",
    notes: "Public careers page loaded and exposed links for internships, job openings and a job feed. The direct /internship path redirected to the homepage in the test. Validate the exact public listing endpoint and its use conditions before collection.",
    testedOn: "2026-12-22",
    approval: "pending-admin-approval"
  },
  {
    id: "un-volunteers",
    name: "United Nations Volunteers",
    url: "https://www.unv.org/become-online-volunteer",
    category: "Volunteering",
    sourceType: "Official organization programme page",
    access: "public",
    status: "fetched",
    method: "TinyFish Fetch · public-page check",
    notes: "Public information page is readable. It directs applicants to the Unified Volunteering Platform for live assignments. The public information page is not itself a complete listing feed; assess the application portal separately and never bypass sign-in.",
    testedOn: "2026-12-22",
    approval: "pending-admin-approval"
  },
  {
    id: "daad-scholarships",
    name: "DAAD Scholarship Database",
    url: "https://www.daad.de/en/studying-in-germany/scholarships/",
    category: "Scholarships and research funding",
    sourceType: "Official scholarship provider",
    access: "temporarily-unavailable",
    status: "paused",
    method: "TinyFish Fetch · public-page check",
    notes: "The URL redirected to DAAD's official incident notice. On 21 December 2026, DAAD reported that systems had been taken offline following a cyber incident and that applications through affected systems were unavailable. Do not ingest or link application actions until DAAD confirms restoration and the page is rechecked.",
    testedOn: "2026-12-22",
    approval: "paused"
  }
];
