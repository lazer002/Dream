// src/pages/admin/Emails.jsx — every email the shop sent: sent / failed, why, and resend

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { AlertTriangle, CheckCircle2, Clock, Loader2, Mail, RefreshCw, RotateCw, Search, Send, X } from "lucide-react";
import { errorMessage } from "@/utils/session";
import {
  useGetAdminEmailsQuery,
  useGetEmailCampaignsQuery,
  useGetEmailTemplatesQuery,
  useResendEmailsMutation,
  useSendOrderEmailMutation,
} from "@/store/api";

const when = (v) =>
  v
    ? new Date(v).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
    : "—";

const KINDS = [
  { value: "", label: "All types" },
  { value: "order", label: "Order updates" },
  { value: "return", label: "Returns & exchanges" },
  { value: "tracking", label: "Tracking links" },
  { value: "admin_update", label: "Admin updates" },
  { value: "campaign", label: "Sent from Customers" },
  { value: "otp", label: "Sign-in codes" },
];

const kindLabel = (k) => KINDS.find((x) => x.value === k)?.label || "Other";

function StatusBadge({ log }) {
  if (log.status === "sent") return <Badge className="rounded-full bg-green-50 px-2 py-0.5 text-[10px] text-green-700">SENT</Badge>;
  if (log.status === "queued") return <Badge className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] text-amber-700">SENDING</Badge>;
  if (log.resentAt) return <Badge className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-600">FAILED, RESENT</Badge>;
  return <Badge className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] text-red-600">FAILED</Badge>;
}

// <select> of every email type, grouped.
function TemplateSelect({ templates, value, onChange, placeholder, className = "" }) {
  const groups = useMemo(() => {
    const map = new Map();
    templates.forEach((t) => map.set(t.group, [...(map.get(t.group) || []), t]));
    return [...map.entries()];
  }, [templates]);

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-9 rounded-xl border border-gray-200 bg-white px-2 text-xs outline-none focus:border-black ${className}`}
    >
      <option value="">{placeholder}</option>
      {groups.map(([group, items]) => (
        <optgroup key={group} label={group}>
          {items.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

// "Send an order email": pick an order and which email, no earlier email needed.
function SendOrderEmailPanel({ templates, onClose }) {
  const [orderNumber, setOrderNumber] = useState("");
  const [template, setTemplate] = useState("");
  const [send, { isLoading }] = useSendOrderEmailMutation();

  async function submit(e) {
    e.preventDefault();
    if (!orderNumber.trim()) return toast.error("Enter an order number.");
    if (!template) return toast.error("Pick which email to send.");

    try {
      const r = await send({ orderNumber: orderNumber.trim(), template }).unwrap();
      toast.success(`Sent to ${r.to}`);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, "Could not send"));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <form onSubmit={submit} className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-gray-100 px-6 py-5">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Send an order email</h2>
            <p className="mt-0.5 text-sm text-gray-500">Send any status email for an order, for example the Shipped or Delivered one.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-black">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-5 px-6 py-6">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">Order number</span>
            <Input value={orderNumber} onChange={(e) => setOrderNumber(e.target.value.toUpperCase())} placeholder="DD-2026-0034" className="h-10 rounded-xl border-gray-200 font-mono" />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">Which email</span>
            <TemplateSelect templates={templates} value={template} onChange={setTemplate} placeholder="Choose..." className="h-10 w-full text-sm" />
            <span className="mt-1 block text-xs text-gray-400">It goes to the email address on the order and uses the order's current details. Sending "Delivered" does not change the order itself.</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose} className="h-10 rounded-full border-gray-200 px-5">
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading} className="h-10 rounded-full bg-black px-5 text-white hover:bg-gray-800">
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Send
          </Button>
        </div>
      </form>
    </div>
  );
}

const columns = "md:grid-cols-[32px_minmax(180px,1.2fr)_minmax(200px,1.5fr)_110px_150px_minmax(220px,1fr)]";

function LogTab() {
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(() => new Set());
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const params = { page, limit: 25, ...(status && { status }), ...(kind && { kind }), ...(q && { q }) };

  const { data, isLoading, isFetching, refetch } = useGetAdminEmailsQuery(params);
  const { data: templates = [] } = useGetEmailTemplatesQuery();
  const [resend] = useResendEmailsMutation();

  const items = data?.items || [];
  const stats = data?.stats;
  const sending = (stats?.queued || 0) > 0;

  // refresh by itself while emails are going out
  useEffect(() => {
    if (!sending) return undefined;
    const t = setInterval(() => refetch(), 4000);
    return () => clearInterval(t);
  }, [sending, refetch]);

  async function doResend(ids, template, key) {
    try {
      setBusy(key);
      const r = await resend({ ids, ...(template && { template }) }).unwrap();
      if (r.failed) toast.error(`${r.sent} sent, ${r.failed} failed again`);
      else toast.success(ids.length === 1 ? `Sent to ${r.results[0].to}` : `${r.sent} emails sent`);
      setSelected(new Set());
    } catch (err) {
      toast.error(errorMessage(err, "Could not resend"));
    } finally {
      setBusy(null);
    }
  }

  const resendable = (log) => log.kind !== "otp";
  const failedOnPage = items.filter((l) => l.status === "failed" && !l.resentAt && resendable(l));

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const statCards = [
    { label: "Sent", value: stats?.sent ?? "–", icon: CheckCircle2 },
    { label: "Failed", value: stats?.failed ?? "–", icon: AlertTriangle, alert: (stats?.failed || 0) > 0 },
    { label: "Sending now", value: stats?.queued ?? "–", icon: Clock },
    { label: "Last 24 hours", value: stats ? `${stats.last24h.sent} sent${stats.last24h.failed ? ` · ${stats.last24h.failed} failed` : ""}` : "–", icon: Mail, dark: true, small: true },
  ];

  return (
    <>
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map(({ label, value, icon: Icon, dark, alert, small }) => (
          <Card key={label} className={`rounded-2xl shadow-sm ${alert ? "border-red-200" : "border-gray-100"}`}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p>
                  <p className={`mt-2 font-bold ${alert ? "text-red-600" : "text-gray-900"} ${small ? "text-lg leading-9" : "text-3xl"}`}>{value}</p>
                </div>
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${dark ? "bg-black text-white" : alert ? "bg-red-50 text-red-600" : "bg-gray-100 text-gray-700"}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-black">
            <option value="">All results</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
            <option value="queued">Sending</option>
          </select>
          <select value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }} className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-black">
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
          {failedOnPage.length > 0 && (
            <Button
              variant="outline"
              disabled={busy === "failed"}
              onClick={() => doResend(failedOnPage.map((l) => l._id), "", "failed")}
              className="h-10 rounded-full border-red-200 px-4 text-red-600 hover:bg-red-50"
            >
              {busy === "failed" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCw className="mr-2 h-4 w-4" />}
              Resend {failedOnPage.length} failed
            </Button>
          )}
        </div>

        <div className="flex w-full items-center rounded-xl border border-gray-200 bg-white px-3 transition focus-within:border-black lg:w-80">
          <Search className="mr-2 h-4 w-4 shrink-0 text-gray-400" />
          <Input type="text" placeholder="Search email, order or subject..." className="h-10 border-none bg-transparent px-0 text-sm shadow-none focus-visible:ring-0" value={search} onChange={(e) => setSearch(e.target.value)} />
          {search && (
            <button type="button" onClick={() => setSearch("")} className="text-xs font-medium text-gray-400 hover:text-black">
              Clear
            </button>
          )}
        </div>
      </div>

      {selected.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-black px-5 py-3 text-white">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setSelected(new Set())} className="text-sm text-gray-300 hover:text-white">
              Clear
            </button>
            <Button onClick={() => doResend([...selected], "", "selected")} disabled={busy === "selected"} className="h-9 rounded-full bg-white px-4 text-black hover:bg-gray-200">
              {busy === "selected" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCw className="mr-2 h-4 w-4" />}
              Resend selected
            </Button>
          </div>
        </div>
      )}

      <Card className="overflow-hidden rounded-2xl border-gray-100 bg-white shadow-sm" data-lenis-prevent>
        <CardContent className="p-0">
          <div className={`hidden items-center border-b bg-gray-50/80 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-400 md:grid ${columns} md:gap-3`}>
            <span />
            <span>To</span>
            <span>Email</span>
            <span>Result</span>
            <span>When</span>
            <span className="text-right">Resend</span>
          </div>

          {isLoading ? (
            <div className="flex min-h-[300px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center px-6 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                <Mail className="h-5 w-5 text-gray-400" />
              </div>
              <p className="font-semibold text-gray-900">No emails here</p>
              <p className="mt-1 text-sm text-gray-500">Emails the shop sends from now on will show up here.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {items.map((log) => (
                <div key={log._id} className={`flex flex-col gap-2 px-5 py-4 text-sm transition-colors hover:bg-gray-50/70 md:grid md:items-start md:gap-3 ${columns}`}>
                  <input type="checkbox" disabled={!resendable(log)} checked={selected.has(log._id)} onChange={() => toggle(log._id)} aria-label="Select" className="mt-1 h-4 w-4 accent-black disabled:opacity-30" />

                  <div className="min-w-0">
                    <p className="truncate font-medium text-gray-900">{log.to}</p>
                    {log.orderNumber && <p className="font-mono text-xs text-gray-500">{log.orderNumber}</p>}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-gray-900">{log.subject || "—"}</p>
                    <p className="text-xs text-gray-500">
                      {kindLabel(log.kind)}
                      {log.template && log.kind !== "campaign" && log.kind !== "otp" ? ` · ${log.template}` : ""}
                    </p>
                  </div>

                  <div>
                    <StatusBadge log={log} />
                    {log.attempts > 1 && <p className="mt-1 text-[11px] text-gray-400">{log.attempts} tries</p>}
                  </div>

                  <div className="text-xs text-gray-600">{when(log.sentAt || log.createdAt)}</div>

                  <div className="flex flex-col gap-1.5 md:items-end">
                    {resendable(log) ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          disabled={busy === log._id}
                          onClick={() => doResend([log._id], "", log._id)}
                          className="h-9 rounded-full border-gray-200 px-3 text-xs"
                        >
                          {busy === log._id ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RotateCw className="mr-1.5 h-3.5 w-3.5" />}
                          Resend
                        </Button>
                        {log.order && (
                          <TemplateSelect
                            templates={templates}
                            value=""
                            onChange={(t) => t && doResend([log._id], t, log._id)}
                            placeholder="Resend as..."
                            className="w-32"
                          />
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">Codes can't be resent</span>
                    )}
                    {log.status === "failed" && !log.resentAt && log.error && <p className="max-w-[260px] break-words text-[11px] leading-4 text-red-600 md:text-right">{log.error}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
          <span>
            Page {data.page} of {data.pages} · {data.total} emails
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="h-8 rounded-full border-gray-200 px-4 text-xs">
              Previous
            </Button>
            <Button variant="outline" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} className="h-8 rounded-full border-gray-200 px-4 text-xs">
              Next
            </Button>
          </div>
        </div>
      )}

      {isFetching && !isLoading && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-gray-400">
          <Loader2 className="h-3 w-3 animate-spin" />
          Updating...
        </p>
      )}

    </>
  );
}

function CampaignsTab() {
  const { data: campaigns = [], isLoading, refetch } = useGetEmailCampaignsQuery();
  const sending = campaigns.some((c) => c.queued > 0);

  useEffect(() => {
    if (!sending) return undefined;
    const t = setInterval(() => refetch(), 4000);
    return () => clearInterval(t);
  }, [sending, refetch]);

  if (isLoading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!campaigns.length) {
    return (
      <Card className="rounded-2xl border-gray-100 shadow-sm">
        <CardContent className="flex min-h-[300px] flex-col items-center justify-center px-6 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
            <Send className="h-5 w-5 text-gray-400" />
          </div>
          <p className="font-semibold text-gray-900">No emails sent to customers yet</p>
          <p className="mt-1 text-sm text-gray-500">Go to Customers, pick people (or upload a list) and write one.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {campaigns.map((c) => {
        const done = c.sent + c.failed;
        const pct = c.total ? Math.round((done / c.total) * 100) : 100;
        const skipped = (c.skippedInvalid || 0) + (c.skippedDuplicate || 0) + (c.skippedOptedOut || 0);

        return (
          <Card key={c._id} className="rounded-2xl border-gray-100 shadow-sm">
            <CardContent className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-gray-900">{c.subject}</p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {when(c.createdAt)} · {c.type === "service" ? "Service notice" : "Promotion"} · by {c.createdByEmail || "admin"}
                  </p>
                </div>
                <Badge className={`rounded-full px-2 py-0.5 text-[10px] ${c.queued > 0 ? "bg-amber-50 text-amber-700" : "bg-green-50 text-green-700"}`}>
                  {c.queued > 0 ? "SENDING" : "DONE"}
                </Badge>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full bg-black transition-all" style={{ width: `${pct}%` }} />
              </div>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <span className="text-gray-900">
                  <b>{c.sent}</b> sent
                </span>
                {c.failed > 0 && (
                  <span className="text-red-600">
                    <b>{c.failed}</b> failed
                  </span>
                )}
                {c.queued > 0 && (
                  <span className="text-amber-700">
                    <b>{c.queued}</b> waiting
                  </span>
                )}
                <span className="text-gray-500">of {c.total}</span>
                {skipped > 0 && (
                  <span className="text-xs text-gray-400">
                    skipped {skipped}
                    {c.skippedOptedOut ? ` (${c.skippedOptedOut} unsubscribed)` : ""}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export default function Emails() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "campaigns" ? "campaigns" : "log";
  const [orderPanel, setOrderPanel] = useState(false);
  const { data: templates = [] } = useGetEmailTemplatesQuery();

  const setTab = (next) => setParams(next === "log" ? {} : { tab: next }, { replace: true });

  return (
    <div className="mx-auto w-full p-6 sm:p-8">
      <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-black text-white">
              <Mail size={18} />
            </div>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Marketing</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Emails</h1>
          <p className="mt-1 text-sm text-gray-500">See every email the shop sent, what failed and why, and send any of them again.</p>
        </div>

        <Button onClick={() => setOrderPanel(true)} className="h-10 rounded-full bg-black px-4 text-white hover:bg-gray-800">
          <Send className="mr-2 h-4 w-4" />
          Send an order email
        </Button>
      </div>

      <div className="mb-6 inline-flex rounded-full bg-gray-100 p-1">
        {[
          ["log", "Email log"],
          ["campaigns", "Sent to customers"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${tab === key ? "bg-black text-white" : "text-gray-600 hover:text-black"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "log" ? <LogTab /> : <CampaignsTab />}

      {orderPanel && <SendOrderEmailPanel templates={templates} onClose={() => setOrderPanel(false)} />}
    </div>
  );
}
