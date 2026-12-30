// src/pages/admin/Customers.jsx — everyone we have an email for, and sending them an email

import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Loader2, Mail, RefreshCw, Search, Upload, Users as UsersIcon, X, UserCheck, ShoppingBag, BellOff, ClipboardPaste } from "lucide-react";
import { errorMessage } from "@/utils/session";
import { extractEmails, readEmailFile } from "@/utils/readEmailList";
import { useGetAdminCustomersQuery, useLazyGetCustomerEmailsQuery } from "@/store/api";
import CampaignPanel from "./CampaignPanel";

const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const day = (v) => (v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");

const SEGMENTS = [
  { value: "all", label: "Everyone" },
  { value: "registered", label: "Has an account" },
  { value: "guest", label: "Guest buyers" },
  { value: "buyers", label: "Has ordered" },
  { value: "never-bought", label: "Never ordered" },
  { value: "subscribed", label: "Newsletter subscribers" },
  { value: "unsubscribed", label: "Unsubscribed" },
];

const columns = "md:grid-cols-[32px_minmax(220px,1.5fr)_110px_90px_110px_120px_150px]";

// Upload an Excel / CSV file, or paste addresses.
function ListPanel({ onClose, onContinue }) {
  const [emails, setEmails] = useState([]);
  const [paste, setPaste] = useState("");
  const [fileName, setFileName] = useState("");
  const [reading, setReading] = useState(false);
  const input = useRef(null);

  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      setReading(true);
      const found = await readEmailFile(file);
      setFileName(file.name);
      setEmails(found);
      setPaste("");
      if (!found.length) toast.error("No email addresses found in that file.");
    } catch (err) {
      toast.error(err?.message || "Could not read that file");
    } finally {
      setReading(false);
    }
  }

  const fromPaste = useMemo(() => extractEmails(paste), [paste]);
  const list = emails.length ? emails : fromPaste;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-gray-100 px-6 py-5">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Email your own list</h2>
            <p className="mt-0.5 text-sm text-gray-500">Upload an Excel or CSV file, or paste addresses.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-black">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6" data-lenis-prevent>
          <input ref={input} type="file" accept=".xlsx,.csv,.txt,text/csv,text/plain" className="hidden" onChange={onFile} />

          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={reading}
            className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-gray-200 px-4 py-8 text-center transition hover:border-black"
          >
            {reading ? <Loader2 className="h-6 w-6 animate-spin text-gray-400" /> : <Upload className="h-6 w-6 text-gray-500" />}
            <span className="text-sm font-semibold text-gray-900">{fileName || "Choose an Excel (.xlsx) or CSV file"}</span>
            <span className="text-xs text-gray-500">Any column, with or without a header. Every email address in the file is used.</span>
          </button>

          <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-gray-400">
            <span className="h-px flex-1 bg-gray-100" /> or <span className="h-px flex-1 bg-gray-100" />
          </div>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <ClipboardPaste size={13} /> Paste addresses
            </span>
            <textarea
              value={paste}
              onChange={(e) => {
                setPaste(e.target.value);
                setEmails([]);
                setFileName("");
              }}
              rows={6}
              placeholder="asha@example.com, ravi@example.com ..."
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none transition focus:border-black"
            />
          </label>

          {list.length > 0 && (
            <div className="rounded-xl bg-gray-50 p-4 text-sm">
              <p className="font-semibold text-gray-900">{list.length} email {list.length === 1 ? "address" : "addresses"} found</p>
              <p className="mt-1 break-words text-xs text-gray-500">
                {list.slice(0, 5).join(", ")}
                {list.length > 5 ? ` and ${list.length - 5} more` : ""}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose} className="h-10 rounded-full border-gray-200 px-5">
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!list.length}
            onClick={() => onContinue(list, fileName || "Pasted list")}
            className="h-10 rounded-full bg-black px-5 text-white hover:bg-gray-800"
          >
            <Mail className="mr-2 h-4 w-4" />
            Write the email
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function Customers() {
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [segment, setSegment] = useState("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(() => new Set());
  const [panel, setPanel] = useState(null); // null | { type: "list" } | { type: "email", recipients }

  // wait for typing to stop before asking the server
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isFetching, refetch } = useGetAdminCustomersQuery({ q, segment, page, limit: 25 });
  const [loadEmails, { isFetching: loadingEmails }] = useLazyGetCustomerEmailsQuery();

  const items = data?.items || [];
  const summary = data?.summary || {};

  const toggle = (email) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });

  const allOnPage = items.length > 0 && items.every((c) => selected.has(c.email));
  const togglePage = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      items.forEach((c) => (allOnPage ? next.delete(c.email) : next.add(c.email)));
      return next;
    });

  async function emailMatching() {
    try {
      const r = await loadEmails({ q, segment }).unwrap();
      if (!r.count) return toast.error("Nobody matches this filter.");
      setPanel({
        type: "email",
        recipients: {
          filter: { q, segment },
          count: r.count,
          label: `Everyone matching “${SEGMENTS.find((s) => s.value === segment)?.label}”${q ? ` and “${q}”` : ""}`,
        },
      });
    } catch (err) {
      toast.error(errorMessage(err, "Could not load the list"));
    }
  }

  const statCards = [
    { label: "All contacts", value: summary.total ?? "–", icon: UsersIcon },
    { label: "With an account", value: summary.registered ?? "–", icon: UserCheck },
    { label: "Have ordered", value: summary.buyers ?? "–", icon: ShoppingBag },
    { label: "Subscribed", value: summary.subscribed ?? "–", icon: Mail, dark: true },
    { label: "Unsubscribed", value: summary.unsubscribed ?? "–", icon: BellOff },
  ];

  return (
    <div className="mx-auto w-full p-6 sm:p-8">
      <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-black text-white">
              <UsersIcon size={18} />
            </div>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Marketing</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Customers</h1>
          <p className="mt-1 text-sm text-gray-500">Accounts, guests who ordered and newsletter subscribers in one list. Pick people and email them.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching} className="h-10 rounded-full border-gray-200 px-4">
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button variant="outline" onClick={() => setPanel({ type: "list" })} className="h-10 rounded-full border-gray-200 px-4">
            <Upload className="mr-2 h-4 w-4" />
            Upload a list
          </Button>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-5">
        {statCards.map(({ label, value, icon: Icon, dark }) => (
          <Card key={label} className="rounded-2xl border-gray-100 shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p>
                  <p className="mt-2 text-3xl font-bold text-gray-900">{value}</p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${dark ? "bg-black text-white" : "bg-gray-100 text-gray-700"}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={segment}
            onChange={(e) => {
              setSegment(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-black"
          >
            {SEGMENTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <Button variant="outline" onClick={emailMatching} disabled={loadingEmails || !data?.total} className="h-10 rounded-full border-gray-200 px-4">
            {loadingEmails ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
            Email all {data?.total ?? 0} shown
          </Button>
        </div>

        <div className="flex w-full items-center rounded-xl border border-gray-200 bg-white px-3 transition focus-within:border-black lg:w-80">
          <Search className="mr-2 h-4 w-4 shrink-0 text-gray-400" />
          <Input
            type="text"
            placeholder="Search name, email or phone..."
            className="h-10 border-none bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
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
            <Button
              onClick={() =>
                setPanel({ type: "email", recipients: { emails: [...selected], label: `${selected.size} selected customer${selected.size === 1 ? "" : "s"}` } })
              }
              className="h-9 rounded-full bg-white px-4 text-black hover:bg-gray-200"
            >
              <Mail className="mr-2 h-4 w-4" />
              Email selected
            </Button>
          </div>
        </div>
      )}

      <Card className="overflow-hidden rounded-2xl border-gray-100 bg-white shadow-sm" data-lenis-prevent>
        <CardContent className="p-0">
          <div className={`hidden items-center border-b bg-gray-50/80 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-400 md:grid ${columns} md:gap-3`}>
            <input type="checkbox" checked={allOnPage} onChange={togglePage} aria-label="Select this page" className="h-4 w-4 accent-black" />
            <span>Customer</span>
            <span>Type</span>
            <span>Orders</span>
            <span>Spent</span>
            <span>Last order</span>
            <span>Email list</span>
          </div>

          {isLoading ? (
            <div className="flex min-h-[300px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center px-6 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                <UsersIcon className="h-5 w-5 text-gray-400" />
              </div>
              <p className="font-semibold text-gray-900">No customers match</p>
              <p className="mt-1 text-sm text-gray-500">Try a different search or group.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {items.map((c) => (
                <div key={c.email} className={`flex flex-col gap-2 px-5 py-4 text-sm transition-colors hover:bg-gray-50/70 md:grid md:items-center md:gap-3 ${columns}`}>
                  <input type="checkbox" checked={selected.has(c.email)} onChange={() => toggle(c.email)} aria-label={`Select ${c.email}`} className="h-4 w-4 accent-black" />

                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-900">{c.name || c.email}</p>
                    <p className="truncate text-xs text-gray-500">
                      {c.name ? `${c.email}` : ""}
                      {c.phone ? `${c.name ? " · " : ""}${c.phone}` : ""}
                      {c.city ? ` · ${c.city}` : ""}
                    </p>
                  </div>

                  <div>
                    <Badge className={`rounded-full px-2 py-0.5 text-[10px] ${c.registered ? "bg-black text-white" : "bg-gray-100 text-gray-700"}`}>
                      {c.registered ? (c.role === "admin" ? "ADMIN" : "ACCOUNT") : c.orders > 0 ? "GUEST" : "SUBSCRIBER"}
                    </Badge>
                    {c.blocked && <Badge className="ml-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] text-red-600">BLOCKED</Badge>}
                  </div>

                  <div className="text-gray-900">
                    <span className="mr-1 text-xs text-gray-400 md:hidden">Orders:</span>
                    {c.orders}
                  </div>
                  <div className="font-medium text-gray-900">
                    <span className="mr-1 text-xs text-gray-400 md:hidden">Spent:</span>
                    {c.orders ? inr(c.spent) : "—"}
                  </div>
                  <div className="text-xs text-gray-600">
                    <span className="mr-1 text-gray-400 md:hidden">Last order:</span>
                    {day(c.lastOrderAt)}
                  </div>
                  <div>
                    {c.optedOut ? (
                      <Badge className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] text-red-600">UNSUBSCRIBED</Badge>
                    ) : c.subscribed ? (
                      <Badge className="rounded-full bg-green-50 px-2 py-0.5 text-[10px] text-green-700">SUBSCRIBED</Badge>
                    ) : (
                      <span className="text-xs text-gray-400">Not on the list</span>
                    )}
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
            Page {data.page} of {data.pages} · {data.total} contacts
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

      {panel?.type === "list" && (
        <ListPanel
          onClose={() => setPanel(null)}
          onContinue={(emails, name) => setPanel({ type: "email", recipients: { emails, label: `From ${name}` } })}
        />
      )}
      {panel?.type === "email" && <CampaignPanel recipients={panel.recipients} onClose={() => setPanel(null)} />}
    </div>
  );
}
