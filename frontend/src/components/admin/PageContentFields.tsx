import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { PageObject, PageValue } from "../../pageContent";

export const pageInputClass = "w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100";

export function fieldLabel(key: string) {
  const words = key
    .replace(/([a-z0-9])([A-Z])(?=[a-z])/g, (_, before, capital) => `${before} ${capital.toLowerCase()}`)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function PageTextField({ label, value, onChange, multiline, required = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  required?: boolean;
}) {
  return (
    <label className="block space-y-1.5 text-sm font-semibold text-slate-300">
      <span>{label}</span>
      {multiline ? (
        <textarea rows={3} value={value} required={required} onChange={event => onChange(event.target.value)} className={pageInputClass} />
      ) : (
        <input type="text" value={value} required={required} onChange={event => onChange(event.target.value)} className={pageInputClass} />
      )}
    </label>
  );
}

const fieldTypes: Record<string, PageValue> = {
  Text: "",
  Number: 0,
  Toggle: false,
  Section: {},
  List: [],
  Empty: null
};

const secondaryButton = "inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50";

export function PageContentFields({ value, onChange, reservedKeys = [] }: {
  value: PageObject | PageValue[];
  onChange: (value: PageObject | PageValue[]) => void;
  reservedKeys?: string[];
}) {
  const [fieldName, setFieldName] = useState("");
  const [fieldType, setFieldType] = useState("Text");
  const isList = Array.isArray(value);
  const key = fieldName.trim();
  const canAdd = isList || (key && !Object.hasOwn(value, key) && !reservedKeys.includes(key));

  return (
    <div className="space-y-3">
      {Object.entries(value).map(([name, entry], index) => {
        const label = isList ? `Item ${index + 1}` : fieldLabel(name);
        const update = (next: PageValue) => onChange(
          isList ? value.map((item, i) => i === index ? next : item) : { ...value, [name]: next }
        );
        const remove = () => onChange(
          isList ? value.filter((_, i) => i !== index) : Object.fromEntries(Object.entries(value).filter(([field]) => field !== name))
        );
        return (
          <div key={name} className="flex items-start gap-2 rounded-lg border border-slate-800 p-3">
            <div className="min-w-0 flex-1">
              {entry !== null && typeof entry === "object" ? (
                <details>
                  <summary className="cursor-pointer text-sm font-semibold text-slate-200">{label}</summary>
                  <div className="mt-3"><PageContentFields value={entry} onChange={update} /></div>
                </details>
              ) : typeof entry === "boolean" ? (
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input type="checkbox" checked={entry} onChange={event => update(event.target.checked)} />
                  {label}
                </label>
              ) : typeof entry === "number" ? (
                <label className="block space-y-1.5 text-sm font-semibold text-slate-300">
                  <span>{label}</span>
                  <input type="number" step="any" value={entry} onChange={event => update(event.target.valueAsNumber || 0)} className={pageInputClass} />
                </label>
              ) : (
                <PageTextField label={label} value={typeof entry === "string" ? entry : ""} multiline={typeof entry === "string" && entry.length > 120} onChange={update} />
              )}
            </div>
            <button type="button" onClick={remove} aria-label={`Remove ${label}`} className="rounded-lg p-2 text-rose-400 hover:bg-rose-500/10">
              <Trash2 className="size-4" />
            </button>
          </div>
        );
      })}
      <div className="flex flex-wrap items-end gap-2">
        {!isList && (
          <label className="min-w-28 flex-1 space-y-1.5 text-xs text-slate-300">
            <span>Field name</span>
            <input value={fieldName} onChange={event => setFieldName(event.target.value)} className={pageInputClass} />
          </label>
        )}
        <label className="space-y-1.5 text-xs text-slate-300">
          <span>{isList ? "Item type" : "Field type"}</span>
          <select value={fieldType} onChange={event => setFieldType(event.target.value)} className={pageInputClass}>
            {Object.keys(fieldTypes).map(type => <option key={type}>{type}</option>)}
          </select>
        </label>
        <button
          type="button"
          disabled={!canAdd}
          onClick={() => {
            if (!canAdd) return;
            const entry = fieldTypes[fieldType];
            onChange(isList ? [...value, entry] : { ...value, [key]: entry });
            setFieldName("");
          }}
          className={secondaryButton}
        >
          <Plus className="size-4" /> {isList ? "Add item" : "Add field"}
        </button>
      </div>
    </div>
  );
}
