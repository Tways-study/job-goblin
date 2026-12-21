import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import type { AppStatus, Filters, Job, Outreach, RunRow, Status, Task } from "../lib/types";
import type { RouteKey } from "../lib/constants";
import { ROUTES, STATUS_LABEL } from "../lib/constants";

export interface ToastItem { id: number; msg: string; bad: boolean }
export type DrawerState = { kind: "job"; id: number; nonce: number } | { kind: "outreach"; id: number; nonce: number } | null;

interface Store {
  status: AppStatus | null; jobs: Job[]; outreach: Outreach[]; route: RouteKey;
  filters: Filters; setFilters: (f: Partial<Filters>) => void;
  insightRegion: "all" | "ph" | "remote"; setInsightRegion: (r: "all" | "ph" | "remote") => void;
  ai: string; tracked: number;
  bootError: string | null; ready: boolean;
  toasts: ToastItem[]; toast: (msg: string, bad?: boolean) => void;
  busy: string | null;
  runTask: <T>(label: string, start: () => Promise<Task<T>>, onDone?: (r: T) => Promise<void> | void) => Promise<void>;
  loadStatus: () => Promise<void>; loadJobs: () => Promise<void>; loadOutreach: () => Promise<void>; refreshAll: () => Promise<void>;
  setOutreach: (fn: (o: Outreach[]) => Outreach[]) => void;
  doScrape: () => void; doScore: () => void;
  setStatus: (id: number, status: Status | "") => Promise<void>;
  report: RunRow[] | null; closeReport: () => void;
  drawer: DrawerState; openJob: (id: number) => void; openOutreach: (id: number) => void; closeDrawer: () => void;
  newOutreach: { company?: string; job_id?: number } | null; openNewOutreach: (pre?: { company?: string; job_id?: number }) => void; closeNewOutreach: () => void;
  landed: number | null;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
};

function readRoute(): RouteKey {
  const r = (location.hash.match(/^#\/(\w+)/) || [, "today"])[1] as RouteKey;
  return r in ROUTES ? r : "today";
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [status, setStatusData] = useState<AppStatus | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [outreach, setOutreachState] = useState<Outreach[]>([]);
  const [route, setRoute] = useState<RouteKey>(readRoute);
  const [filters, setFiltersState] = useState<Filters>({ q: "", region: "all", intern: false, min: 0, source: "all", sort: "match", tier: "all", hideFlagged: false });
  const [insightRegion, setInsightRegion] = useState<"all" | "ph" | "remote">("all");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const busyRef = useRef(false);
  const [report, setReport] = useState<RunRow[] | null>(null);
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [newOutreach, setNewOutreach] = useState<{ company?: string; job_id?: number } | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [landed, setLanded] = useState<number | null>(null);
  const toastId = useRef(0);

  useEffect(() => {
    const on = () => { setRoute(readRoute()); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  const toast = useCallback((msg: string, bad = false) => {
    const id = ++toastId.current;
    setToasts(t => [...t, { id, msg, bad }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), bad ? 7000 : 4200);
  }, []);

  const loadStatus = useCallback(async () => { setStatusData(await api<AppStatus>("GET", "/status")); }, []);
  const loadJobs = useCallback(async () => { setJobs(await api<Job[]>("GET", "/jobs")); }, []);
  const loadOutreach = useCallback(async () => { setOutreachState(await api<Outreach[]>("GET", "/outreach")); }, []);
  const refreshAll = useCallback(async () => { await Promise.all([loadStatus(), loadJobs()]); }, [loadStatus, loadJobs]);

  useEffect(() => {
    Promise.all([loadStatus(), loadJobs(), loadOutreach()]).then(() => setReady(true)).catch((e: Error) => setBootError(e.message));
  }, [loadStatus, loadJobs, loadOutreach]);

  const runTask = useCallback(async <T,>(label: string, start: () => Promise<Task<T>>, onDone?: (r: T) => Promise<void> | void) => {
    if (busyRef.current) { toast("Something is already running."); return; }
    busyRef.current = true; setBusy(label);
    try {
      let t = await start();
      while (t.status === "running") {
        await new Promise(r => setTimeout(r, 1200));
        t = await api<Task<T>>("GET", `/tasks/${t.id}`);
      }
      if (t.status === "error") throw new Error(t.error || "Task failed");
      await onDone?.(t.result);
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      busyRef.current = false; setBusy(null);
    }
  }, [toast]);

  const ai = status?.provider_label || "AI";

  const doScrape = useCallback(() => {
    runTask<RunRow[]>("Finding jobs…", () => api("POST", "/scrape", { limit: 20 }), async (rows) => { await refreshAll(); setReport(rows); });
  }, [runTask, refreshAll]);

  const doScore = useCallback(() => {
    if (!status?.has_key) { toast(`Add your ${ai} API key first.`); location.hash = "#/profile"; return; }
    if (!status.has_profile) { toast("Upload your resume first so jobs can be scored against it.", true); location.hash = "#/profile"; return; }
    runTask<{ scored: number }>("Scoring matches…", () => api("POST", "/score"), async (r) => {
      await refreshAll(); toast(r.scored ? `Scored ${r.scored} jobs.` : "Nothing new to score.");
    });
  }, [status, ai, runTask, refreshAll, toast]);

  const setStatus = useCallback(async (id: number, st: Status | "") => {
    try {
      if (st === "") await api("DELETE", `/jobs/${id}/application`);
      else await api("PATCH", `/jobs/${id}/application`, { status: st });
      setJobs(js => js.map(j => (j.id === id ? { ...j, status: st || null } : j)));
      setLanded(id); setTimeout(() => setLanded(l => (l === id ? null : l)), 1300);
      await loadStatus();
    } catch (e) { toast((e as Error).message, true); }
  }, [loadStatus, toast]);

  const tracked = status ? Object.entries(status.applications).filter(([k]) => k !== "rejected").reduce((a, [, v]) => a + v, 0) : 0;

  const value = useMemo<Store>(() => ({
    status, jobs, outreach, route, filters, setFilters: (f) => setFiltersState(s => ({ ...s, ...f })),
    insightRegion, setInsightRegion, ai, tracked, bootError, ready,
    toasts, toast, busy, runTask, loadStatus, loadJobs, loadOutreach, refreshAll,
    setOutreach: (fn) => setOutreachState(fn),
    doScrape, doScore, setStatus,
    report, closeReport: () => setReport(null),
    drawer,
    openJob: (id) => setDrawer({ kind: "job", id, nonce: Date.now() }),
    openOutreach: (id) => setDrawer({ kind: "outreach", id, nonce: Date.now() }),
    closeDrawer: () => setDrawer(null),
    newOutreach, openNewOutreach: (pre = {}) => setNewOutreach(pre), closeNewOutreach: () => setNewOutreach(null),
    landed,
  }), [status, jobs, outreach, route, filters, insightRegion, ai, tracked, bootError, ready, toasts, toast, busy, runTask, loadStatus, loadJobs,
    loadOutreach, refreshAll, doScrape, doScore, setStatus, report, drawer, newOutreach, landed]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export { STATUS_LABEL };
