import type { Channel, OStatus, Status } from "./types";

export const STATUSES: [Status, string][] = [
  ["saved", "Saved"], ["prepared", "Prepared"], ["submitted", "Applied"],
  ["interview", "Interview"], ["offer", "Offer"], ["rejected", "Rejected"],
];
export const STATUS_LABEL = Object.fromEntries(STATUSES) as Record<Status, string>;

// A new source needs a label here (see CLAUDE.md).
export const SOURCE_LABEL: Record<string, string> = {
  ats: "Company boards", remoteok: "RemoteOK", jobspy: "Indeed & Glassdoor", kalibrr: "Kalibrr", jobstreet: "JobStreet",
  greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", indeed: "Indeed", glassdoor: "Glassdoor", workable: "Workable",
};

export const TIER_LABEL: Record<string, string> = { verified: "Verified source", listed: "Listed source", unverified: "Unverified source" };

export const O_STATUS: [OStatus, string][] = [["planned", "To contact"], ["contacted", "Contacted"], ["replied", "Replied"], ["meeting", "Meeting set"], ["closed", "Closed"]];
export const O_LABEL = Object.fromEntries(O_STATUS) as Record<OStatus, string>;
export const CHANNEL: Record<Channel, string> = { call: "Call", email: "Email", linkedin: "LinkedIn" };

export type RouteKey = "today" | "jobs" | "pipeline" | "outreach" | "insights" | "profile" | "about";
export const ROUTES: Record<RouteKey, { title: string; nav: string; sub: string; icon: string; inNav: boolean }> = {
  today: { title: "Today", nav: "Today", icon: "home", sub: "What's new, what fits you, and what to do next.", inNav: true },
  jobs: { title: "Jobs", nav: "Jobs", icon: "jobs", sub: "Every role found, ranked by how well it fits your resume.", inNav: true },
  pipeline: { title: "Pipeline", nav: "Pipeline", icon: "board", sub: "Drag applications between stages as they move.", inNav: true },
  outreach: { title: "Outreach", nav: "Outreach", icon: "phone", sub: "Cold calls, emails and messages: planned, drafted and followed up.", inNav: true },
  insights: { title: "Market insights", nav: "Insights", icon: "chart", sub: "What employers are asking for, compared with what you have.", inNav: true },
  profile: { title: "Profile & settings", nav: "Profile", icon: "user", sub: "Your resume, your search, and your API key.", inNav: true },
  about: { title: "Why this exists", nav: "About", icon: "spark", sub: "A student's search, told as a problem, a fix, and a funnel of real numbers.", inNav: false },
};
