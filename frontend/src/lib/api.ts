export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const opt: RequestInit = { method, headers: {} };
  if (body instanceof FormData) opt.body = body;
  else if (body !== undefined) { (opt.headers as Record<string, string>)["Content-Type"] = "application/json"; opt.body = JSON.stringify(body); }
  const r = await fetch("/api" + path, opt);
  let data: any = null;
  try { data = await r.json(); } catch { /* empty body */ }
  if (!r.ok) {
    const d = data?.detail;
    throw new Error(typeof d === "string" ? d : Array.isArray(d) ? d.map((x: { msg: string }) => x.msg).join("; ") : `Request failed (${r.status})`);
  }
  return data as T;
}
