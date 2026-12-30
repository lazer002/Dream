// Side panel: write an email and send it to the customers chosen on the Customers page.
// `recipients` is either { emails: [...], label } or { filter: { q, segment }, count, label }.

import { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { Loader2, Send, X, Mail } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/utils/session";
import { useSendCampaignMutation, useSendCampaignTestMutation } from "@/store/api";

const inputClass = "h-10 rounded-xl border-gray-200 bg-white text-sm focus-visible:ring-1";

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-400">{hint}</span>}
    </label>
  );
}

const TYPES = [
  { value: "marketing", title: "Promotion / news", hint: "Skips people who unsubscribed. Adds an unsubscribe link." },
  { value: "service", title: "Service notice", hint: "About their account or orders. Goes to everyone on the list." },
];

export default function CampaignPanel({ recipients, onClose }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ subject: "", heading: "", message: "", ctaLabel: "", ctaUrl: "", type: "marketing" });
  const [sendCampaign, { isLoading: sending }] = useSendCampaignMutation();
  const [sendTest, { isLoading: testing }] = useSendCampaignTestMutation();

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const count = recipients.emails ? recipients.emails.length : recipients.count;

  const body = () => ({
    subject: form.subject.trim(),
    heading: form.heading.trim(),
    message: form.message.trim(),
    ctaLabel: form.ctaLabel.trim(),
    ctaUrl: form.ctaUrl.trim(),
    type: form.type,
  });

  const problem = () => {
    if (!form.subject.trim()) return "Write a subject.";
    if (!form.message.trim()) return "Write the message.";
    if ((form.ctaLabel.trim() || form.ctaUrl.trim()) && !(form.ctaLabel.trim() && /^https?:\/\//i.test(form.ctaUrl.trim()))) {
      return "For a button, add both its text and a link starting with https://";
    }
    return "";
  };

  async function test() {
    const p = problem();
    if (p) return toast.error(p);

    try {
      const r = await sendTest(body()).unwrap();
      toast.success(`Test sent to ${r.to}`);
    } catch (err) {
      toast.error(errorMessage(err, "Could not send the test"));
    }
  }

  async function send() {
    const p = problem();
    if (p) return toast.error(p);

    if (!confirm(`Send this email to ${count} ${count === 1 ? "person" : "people"}? You can't take it back.`)) return;

    try {
      const r = await sendCampaign({
        ...body(),
        ...(recipients.emails ? { emails: recipients.emails } : { filter: recipients.filter }),
      }).unwrap();

      const skipped = r.skipped.invalid + r.skipped.duplicate + r.skipped.optedOut;
      toast.success(`Sending to ${r.queued} ${r.queued === 1 ? "person" : "people"}${skipped ? ` (${skipped} skipped)` : ""}`);
      onClose();
      navigate("/admin/emails?tab=campaigns");
    } catch (err) {
      toast.error(errorMessage(err, "Could not send"));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />

      <div className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-gray-100 px-6 py-5">
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-gray-400">
              <Mail size={14} /> New email
            </div>
            <h2 className="text-xl font-bold text-gray-900">Email {count} {count === 1 ? "person" : "people"}</h2>
            <p className="mt-0.5 text-sm text-gray-500">{recipients.label}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-black">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6" data-lenis-prevent>
          <div className="grid gap-2 sm:grid-cols-2">
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setForm((f) => ({ ...f, type: t.value }))}
                className={`rounded-xl border p-3 text-left transition ${form.type === t.value ? "border-black bg-gray-50" : "border-gray-200 hover:border-gray-300"}`}
              >
                <span className="block text-sm font-semibold text-gray-900">{t.title}</span>
                <span className="mt-0.5 block text-xs text-gray-500">{t.hint}</span>
              </button>
            ))}
          </div>

          <Field label="Subject">
            <Input value={form.subject} onChange={set("subject")} maxLength={150} placeholder="The winter drop is here" className={inputClass} />
          </Field>

          <Field label="Headline (optional)" hint="Big text at the top of the email. Leave empty to use the subject.">
            <Input value={form.heading} onChange={set("heading")} maxLength={120} placeholder="Winter drop, live now" className={inputClass} />
          </Field>

          <Field label="Message" hint="Leave a blank line between paragraphs. Write {{firstName}} to greet each person by name.">
            <textarea
              value={form.message}
              onChange={set("message")}
              rows={9}
              maxLength={5000}
              placeholder={"Hi {{firstName}},\n\nOur winter collection is live. ..."}
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm leading-6 outline-none transition focus:border-black"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Button text (optional)">
              <Input value={form.ctaLabel} onChange={set("ctaLabel")} maxLength={40} placeholder="Shop now" className={inputClass} />
            </Field>
            <Field label="Button link">
              <Input value={form.ctaUrl} onChange={set("ctaUrl")} maxLength={500} placeholder="https://garrib.com/products" className={inputClass} />
            </Field>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-6 py-4">
          <Button type="button" variant="outline" onClick={test} disabled={testing || sending} className="h-10 rounded-full border-gray-200 px-5">
            {testing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Send me a test
          </Button>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="h-10 rounded-full border-gray-200 px-5">
              Cancel
            </Button>
            <Button type="button" onClick={send} disabled={sending || testing} className="h-10 rounded-full bg-black px-5 text-white hover:bg-gray-800">
              {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Send to {count}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
