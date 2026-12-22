export type User = {
  id: string;
  full_name: string;
  email: string;
  country_code?: string | null;
  preferred_language: string;
};

export type Opportunity = {
  id: string;
  title: string;
  slug: string;
  provider_name?: string | null;
  kind: string;
  subcategory?: string | null;
  country_code?: string | null;
  city?: string | null;
  description?: string | null;
  degree_level?: string | null;
  funding_type?: string | null;
  tuition_coverage?: string | null;
  application_fee_status?: string;
  application_fee_amount?: number | string | null;
  application_fee_currency?: string | null;
  compensation_status?: string;
  salary_amount?: number | string | null;
  salary_currency?: string | null;
  stipend_amount?: number | string | null;
  stipend_currency?: string | null;
  deadline?: string | null;
  opening_date?: string | null;
  duration_text?: string | null;
  official_url: string;
  application_url?: string | null;
  verification_status: string;
};

export type SavedItem = { saved_at: string; opportunity: Opportunity };
export type Application = {
  id: string; opportunity_id: string; status: string;
  personal_deadline?: string | null; notes?: string | null;
  opportunity: Opportunity;
};
export type DocumentRecord = {
  id: string; filename: string; mime_type: string; size_bytes: number;
  document_type: string; upload_status: string; scan_status: string;
  download_available: boolean;
};
export type NotificationRecord = {
  id: string; type: string; title: string; body: string;
  read_at?: string | null; created_at: string;
};
