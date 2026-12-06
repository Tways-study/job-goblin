import { useState, useRef } from "react";
import { Icon } from "../lib/icons";

export function TagInput({ values, onChange, placeholder, label = placeholder, id }:
  { values: string[]; onChange: (v: string[]) => void; placeholder: string; label?: string; id?: string }) {
  const [vals, setVals] = useState(values);
  const input = useRef<HTMLInputElement>(null);
  const set = (v: string[]) => { setVals(v); onChange(v); };
  const add = () => {
    const el = input.current!; const v = el.value.trim().replace(/,$/, "");
    if (v && !vals.includes(v)) set([...vals, v]);
    el.value = "";
  };
  return (
    <div className="tags">
      {vals.map((v, i) => (
        <span key={v} className="tag tag-chip">{v}
          <button type="button" aria-label={`Remove ${v}`} onClick={() => { set(vals.filter((_, j) => j !== i)); input.current?.focus(); }}><Icon name="x" /></button>
        </span>
      ))}
      <input ref={input} id={id} type="text" placeholder={placeholder} aria-label={label}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
          else if (e.key === "Backspace" && !e.currentTarget.value && vals.length) set(vals.slice(0, -1));
        }}
        onBlur={(e) => { if (e.currentTarget.value.trim()) add(); }} />
    </div>
  );
}
