const SKILL_CASE: Record<string, string> = { aws: "AWS", sql: "SQL", nosql: "NoSQL", "ci/cd": "CI/CD", graphql: "GraphQL", postgresql: "PostgreSQL", mysql: "MySQL", mongodb: "MongoDB",
  "node.js": "Node.js", typescript: "TypeScript", javascript: "JavaScript", "rest apis": "REST APIs", api: "API", apis: "APIs", php: "PHP", html: "HTML", css: "CSS",
  gcp: "GCP", ".net": ".NET", "c#": "C#", "c++": "C++", "vue.js": "Vue.js", "next.js": "Next.js", ios: "iOS", ui: "UI", ux: "UX", devops: "DevOps", llm: "LLMs", ai: "AI", ml: "ML" };

// Scraped links are untrusted: only http(s) may become an href.
export const safeUrl = (u?: string | null) => (/^https?:\/\//i.test(u || "") ? (u as string) : undefined);
export const skillName = (s: string) => SKILL_CASE[s.toLowerCase()] || (s ? s[0].toUpperCase() + s.slice(1) : s);
export const plural = (n: number, a: string, b: string) => (n === 1 ? a : b);

export function ago(iso?: string | null) {
  if (!iso) return "";
  const d = (Date.now() - new Date(iso).getTime()) / 864e5;
  if (d < 1) return "today";
  if (d < 2) return "yesterday";
  if (d < 30) return `${Math.floor(d)}d ago`;
  return `${Math.floor(d / 30)}mo ago`;
}
export const fmtDay = (d?: string | null) => (d ? new Date(d + "T00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "");

export function initial(name: string) { return (name || "?").trim()[0]?.toUpperCase() || "?"; }
