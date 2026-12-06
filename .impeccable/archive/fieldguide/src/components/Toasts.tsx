import { useStore } from "../state/store";
import { GoblinLoader } from "./Loaders";
import { Icon } from "../lib/icons";

export function Toasts() {
  const { toasts, busy } = useStore();
  return (
    <>
      <div className="ticket" role="status" aria-live="polite">
        {busy && <span className="ticket-in"><GoblinLoader size="sm" label={busy} />{busy}</span>}
      </div>
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map(t => <div key={t.id} className={`toast ${t.bad ? "toast-bad" : ""}`}>{t.bad ? null : <Icon name="check" />}{t.msg}</div>)}
      </div>
    </>
  );
}
