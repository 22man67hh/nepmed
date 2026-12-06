import { Plus, Trash2 } from "lucide-react";
import { landingLists, landingOptionKeys, landingTextGroups, readLandingContent } from "../../landingContent";
import type { PageObject } from "../../pageContent";
import { fieldLabel, pageInputClass, PageTextField } from "./PageContentFields";

interface LandingPageFieldsProps {
  value: PageObject;
  onChange: (value: PageObject) => void;
}

const addButton = "inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700";
const featureIcons = ["Clock", "BrainCircuit", "BookOpen", "Zap", "BarChart3", "Users"];

export function LandingPageFields({ value, onChange }: LandingPageFieldsProps) {
  const content = readLandingContent(value);
  const update = (settings: PageObject) => onChange({ ...value, ...settings });
  const updateReview = (index: number, patch: PageObject) => {
    update({ testimonials: content.testimonials.map((review, i) => i === index ? { ...review, ...patch } : review) });
  };
  const updateFaq = (index: number, patch: PageObject) => {
    update({ faqs: content.faqs.map((faq, i) => i === index ? { ...faq, ...patch } : faq) });
  };

  return (
    <div className="space-y-3">
      {Object.entries(landingTextGroups).map(([section, fields]) => (
        <details key={section} open={section === "Hero"} className="rounded-xl border border-slate-800 p-4">
          <summary className="cursor-pointer font-semibold text-slate-100">{section}</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {fields.filter(key => !key.startsWith("nav")).map(key => (
              <PageTextField
                key={key}
                label={fieldLabel(key)}
                value={content[key]}
                multiline={/(Description|Subtitle|Body|Rules|Invite|Question|Explanation)$/.test(key)}
                onChange={text => update({ [key]: text })}
              />
            ))}
            {section === "Exam simulator" && (
              <label className="space-y-1.5 text-sm font-semibold text-slate-300">
                <span>Correct option</span>
                <select value={content.demoCorrectOption} onChange={event => update({ demoCorrectOption: Number(event.target.value) })} className={pageInputClass}>
                  {landingOptionKeys.map((option, index) => (
                    <option key={option} value={index}>{String.fromCharCode(65 + index)}. {content[option]}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </details>
      ))}

      {Object.entries(landingLists).map(([key, { label, itemLabel, fields }]) => {
        const rows = content[key as keyof typeof landingLists];
        const updateRows = (next: PageObject[]) => update({ [key]: next });

        return (
          <details key={key} className="rounded-xl border border-slate-800 p-4">
            <summary className="cursor-pointer font-semibold text-slate-100">{label} ({rows.length})</summary>
            <div className="mt-4 space-y-4">
              {rows.map((row, index) => {
                const item: PageObject = row;
                const updateField = (field: string, next: string) =>
                  updateRows(rows.map((entry, i) => i === index ? { ...entry, [field]: next } : entry));

                return (
                  <fieldset key={row.id} className="space-y-3 rounded-lg border border-slate-800 p-4">
                    <legend className="px-1 text-sm font-semibold text-slate-200">{itemLabel} {index + 1}</legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {fields.map(field => field === "iconName" ? (
                        <label key={field} className="space-y-1.5 text-sm font-semibold text-slate-300">
                          <span>Icon</span>
                          <select className={pageInputClass} value={String(item.iconName)} onChange={event => updateField(field, event.target.value)}>
                            <option value="">Book</option>
                            {featureIcons.map(icon => <option key={icon}>{icon}</option>)}
                            {item.iconName && !featureIcons.includes(String(item.iconName)) && (
                              <option>{String(item.iconName)}</option>
                            )}
                          </select>
                        </label>
                      ) : (
                        <PageTextField key={field} label={field === "desc" ? "Description" : fieldLabel(field)} value={String(item[field])} multiline={field === "desc"} onChange={next => updateField(field, next)} />
                      ))}
                    </div>
                    <div className="flex justify-end">
                      <button type="button" onClick={() => updateRows(rows.filter((_, i) => i !== index))} aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`} className="rounded-lg p-2 text-rose-400 hover:bg-rose-500/10">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </fieldset>
                );
              })}
              <button type="button" className={addButton} onClick={() => updateRows([...rows, { id: newEntryId(key) }])}>
                <Plus className="size-4" /> Add {itemLabel.toLowerCase()}
              </button>
            </div>
          </details>
        );
      })}

      <details className="rounded-xl border border-slate-800 p-4">
        <summary className="cursor-pointer font-semibold text-slate-100">Testimonials ({content.testimonials.length})</summary>
        <div className="mt-4 space-y-4">
          {content.testimonials.map((review, index) => (
            <fieldset key={review.id} className="space-y-3 rounded-lg border border-slate-800 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-200">Testimonial {index + 1}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <PageTextField label="Name" value={review.name} onChange={name => updateReview(index, { name })} />
                <PageTextField label="Role or exam" value={review.roleOrExam} onChange={roleOrExam => updateReview(index, { roleOrExam })} />
              </div>
              <PageTextField label="Review" value={review.review} multiline onChange={review => updateReview(index, { review })} />
              <div className="flex items-end justify-between gap-3">
                <label className="space-y-1.5 text-sm font-semibold text-slate-300">
                  <span>Rating</span>
                  <select value={review.rating} onChange={event => updateReview(index, { rating: Number(event.target.value) })} className={pageInputClass}>
                    {[1, 2, 3, 4, 5].map(rating => <option key={rating} value={rating}>{rating} / 5</option>)}
                  </select>
                </label>
                <button type="button" onClick={() => update({ testimonials: content.testimonials.filter((_, i) => i !== index) })} aria-label={`Remove testimonial ${index + 1}`} className="rounded-lg p-2 text-rose-400 hover:bg-rose-500/10">
                  <Trash2 className="size-4" />
                </button>
              </div>
            </fieldset>
          ))}
          <button type="button" className={addButton} onClick={() => update({
            testimonials: [...content.testimonials, { id: newEntryId("review"), name: "", roleOrExam: "", review: "", rating: 5 }]
          })}>
            <Plus className="size-4" /> Add testimonial
          </button>
        </div>
      </details>

      <details className="rounded-xl border border-slate-800 p-4">
        <summary className="cursor-pointer font-semibold text-slate-100">FAQs ({content.faqs.length})</summary>
        <div className="mt-4 space-y-4">
          {content.faqs.map((faq, index) => (
            <fieldset key={faq.id} className="space-y-3 rounded-lg border border-slate-800 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-200">FAQ {index + 1}</legend>
              <PageTextField label="Question" value={faq.question} onChange={question => updateFaq(index, { question })} />
              <PageTextField label="Answer" value={faq.answer} multiline onChange={answer => updateFaq(index, { answer })} />
              <div className="flex justify-end">
                <button type="button" onClick={() => update({ faqs: content.faqs.filter((_, i) => i !== index) })} aria-label={`Remove FAQ ${index + 1}`} className="rounded-lg p-2 text-rose-400 hover:bg-rose-500/10">
                  <Trash2 className="size-4" />
                </button>
              </div>
            </fieldset>
          ))}
          <button type="button" className={addButton} onClick={() => update({
            faqs: [...content.faqs, { id: newEntryId("faq"), question: "", answer: "" }]
          })}>
            <Plus className="size-4" /> Add FAQ
          </button>
        </div>
      </details>
    </div>
  );
}

function newEntryId(prefix: string) {
  return `${prefix}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
}
