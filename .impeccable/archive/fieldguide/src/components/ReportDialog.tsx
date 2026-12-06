import { useStore } from "../state/store";
import { SOURCE_LABEL } from "../lib/constants";
import { Dialog } from "./Dialog";

export function ReportDialog() {
  const { report, closeReport } = useStore();
  const total = (report || []).reduce((a, r) => a + r.new, 0);
  const friendly = (e: string) => (/403/.test(e) ? "The site blocked the request (HTTP 403). It often does this to automated visitors." : e.slice(0, 220));
  return (
    <Dialog open={!!report} onClose={closeReport} className="modal" labelledBy="report-title">
      <div className="stripes" aria-hidden="true"><i /><i /><i /></div>
      <h1 id="report-title" className="modal-title">{total ? `${total} new jobs found` : "No new jobs this time"}</h1>
      <ul className="runs">
        {(report || []).map(r => (
          <li key={r.name}>
            <strong>{SOURCE_LABEL[r.name] || r.name}</strong>
            {r.error ? <span className="tag tag-alert">Failed</span> : <span className="tag tag-hot tabular">{r.new} new · {r.fetched} seen</span>}
            {r.error && <p className="run-err">{friendly(r.error)}</p>}
          </li>
        ))}
      </ul>
      <div className="modal-foot"><button type="button" className="btn btn-ink" onClick={closeReport}>Done</button></div>
    </Dialog>
  );
}
