export type Status = "saved" | "prepared" | "submitted" | "interview" | "offer" | "rejected";

export interface Job {
  id: number; title: string; company: string; location: string; remote: boolean; region: string;
  source: string; url: string; score: number | null; internship: boolean; salary: string;
  posted_at: string | null; first_seen: string | null; skills: string[]; status: Status | null;
  trust_tier: "verified" | "listed" | "unverified" | ""; flags: Flag[];
}

export interface Flag { code: string; severity: "hard" | "soft"; reason: string }

export interface FitPart { key: string; title: string; rating?: string; label: string; note: string }

export interface JobDetail extends Job {
  description: string; reasons: string[]; missing: string[]; match: FitPart[];
  all_skills: string[]; ats: string | null;
  application: { status: Status; cover_letter: string; answers: Record<string, string>; notes: string; updated_at: string | null } | null;
}

export interface Profile { name: string; headline: string; skills: string[]; years: number | null; location: string; education: string[] }

export interface AppStatus {
  has_key: boolean; provider_label: string; model: string; has_resume: boolean; has_profile: boolean;
  min_score: number; profile: Profile | null;
  jobs: { total: number; scored: number; good: number };
  applications: Record<Status, number>;
  usage: { calls: number; cost_usd: number };
  outreach: { total: number; due: number; planned: number };
}

export type OStatus = "planned" | "contacted" | "replied" | "meeting" | "closed";
export type Channel = "call" | "email" | "linkedin";

export interface Outreach {
  id: number; job_id: number | null; job_title: string; company: string; contact_name: string;
  contact_role: string; contact_email: string; contact_phone: string; channel: Channel; status: OStatus;
  attempts: number; last_contacted_at: string | null; follow_up_on: string | null; due: boolean; notes: string;
  call_script: string; voicemail: string; email_subject: string; email_body: string; linkedin_note: string;
  follow_up_text: string; updated_at: string | null;
}

export interface Task<T = unknown> { id: string; status: "running" | "done" | "error"; result: T; error: string }
export interface RunRow { name: string; new: number; fetched: number; error?: string }

export interface Filters { q: string; region: "all" | "ph" | "remote"; intern: boolean; min: number; source: string; sort: "match" | "new" | "co"; tier: "all" | "verified" | "listed" | "unverified"; hideFlagged: boolean }
