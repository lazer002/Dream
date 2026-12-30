// src/pages/admin/Coupons.jsx — discount codes (web + app use the same codes)

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { errorMessage } from "@/utils/session";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Search,
  Trash2,
  Loader2,
  RefreshCw,
  Plus,
  Pencil,
  X,
  TicketPercent,
  CheckCircle2,
  IndianRupee,
} from "lucide-react";
import {
  useGetAdminCouponsQuery,
  useCreateAdminCouponMutation,
  useUpdateAdminCouponMutation,
  useDeleteAdminCouponMutation,
} from "@/store/api";

const inr = (n) =>
  `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

// ISO -> value for <input type="datetime-local"> (local time)
const toLocalInput = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

const toISO = (value) => (value ? new Date(value).toISOString() : null);

const discountSummary = (c) => {
  if (c.type === "percent") {
    return `${c.value}% off${c.maxDiscount > 0 ? ` (max ${inr(c.maxDiscount)})` : ""}`;
  }
  return `${inr(c.value)} off`;
};

const couponStatus = (c) => {
  const now = Date.now();
  if (!c.active) return { label: "Inactive", className: "bg-gray-100 text-gray-500" };
  if (c.expiresAt && new Date(c.expiresAt).getTime() < now)
    return { label: "Expired", className: "bg-red-50 text-red-600" };
  if (c.startsAt && new Date(c.startsAt).getTime() > now)
    return { label: "Scheduled", className: "bg-amber-50 text-amber-700" };
  if (c.usageLimit > 0 && c.used >= c.usageLimit)
    return { label: "Used up", className: "bg-red-50 text-red-600" };
  return { label: "Active", className: "bg-black text-white" };
};

const EMPTY_FORM = {
  code: "",
  description: "",
  type: "percent",
  value: "",
  maxDiscount: "",
  minOrderValue: "",
  startsAt: "",
  expiresAt: "",
  usageLimit: "",
  perUserLimit: "1",
  firstOrderOnly: false,
  isPublic: false,
  active: true,
};

const formFromCoupon = (c) => ({
  code: c.code || "",
  description: c.description || "",
  type: c.type || "percent",
  value: String(c.value ?? ""),
  maxDiscount: c.maxDiscount ? String(c.maxDiscount) : "",
  minOrderValue: c.minOrderValue ? String(c.minOrderValue) : "",
  startsAt: toLocalInput(c.startsAt),
  expiresAt: toLocalInput(c.expiresAt),
  usageLimit: c.usageLimit ? String(c.usageLimit) : "",
  perUserLimit: String(c.perUserLimit ?? 0),
  firstOrderOnly: Boolean(c.firstOrderOnly),
  isPublic: Boolean(c.isPublic),
  active: c.active !== false,
});

const numOr0 = (v) => (v === "" || v === null || v === undefined ? 0 : Number(v));

const bodyFromForm = (f) => ({
  code: f.code.trim().toUpperCase(),
  description: f.description.trim(),
  type: f.type,
  value: Number(f.value),
  maxDiscount: f.type === "percent" ? numOr0(f.maxDiscount) : 0,
  minOrderValue: numOr0(f.minOrderValue),
  startsAt: toISO(f.startsAt),
  expiresAt: toISO(f.expiresAt),
  usageLimit: numOr0(f.usageLimit),
  perUserLimit: numOr0(f.perUserLimit),
  firstOrderOnly: f.firstOrderOnly,
  isPublic: f.isPublic,
  active: f.active,
});

// Same rules as the server, so the admin sees problems before saving.
const validateForm = (f) => {
  if (!/^[A-Z0-9_-]{3,30}$/.test(f.code.trim().toUpperCase()))
    return "Code must be 3-30 letters, numbers, - or _";
  const value = Number(f.value);
  if (!(value >= 1)) return "Value must be at least 1";
  if (f.type === "percent" && value > 90) return "A percentage discount can be at most 90%";
  if (f.startsAt && f.expiresAt && new Date(f.expiresAt) <= new Date(f.startsAt))
    return "Expiry must be after the start date";
  return "";
};

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-400">{hint}</span>}
    </label>
  );
}

function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-gray-100 bg-gray-50/70 px-4 py-3">
      <span>
        <span className="block text-sm font-medium text-gray-900">{label}</span>
        {hint && <span className="block text-xs text-gray-400">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? "bg-black" : "bg-gray-300"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-[22px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </label>
  );
}

const inputClass =
  "h-10 rounded-xl border-gray-200 text-sm focus-visible:ring-1 focus-visible:ring-black";

function CouponForm({ initial, editing, saving, onCancel, onSubmit }) {
  const [form, setForm] = useState(initial);

  useEffect(() => setForm(initial), [initial]);

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }));

  const submit = (e) => {
    e.preventDefault();
    const error = validateForm(form);
    if (error) {
      toast.error(error);
      return;
    }
    onSubmit(bodyFromForm(form));
  };

  return (
    <form onSubmit={submit} className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            {editing ? "Edit discount code" : "New discount code"}
          </h2>
          <p className="text-xs text-gray-400">Works on the website and the app.</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-black"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5" data-lenis-prevent>
        <Field label="Code" hint="3-30 characters: A-Z, 0-9, - or _">
          <Input
            value={form.code}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                code: e.target.value.toUpperCase().replace(/\s+/g, ""),
              }))
            }
            placeholder="WELCOME10"
            maxLength={30}
            className={`${inputClass} font-mono uppercase`}
            autoFocus
          />
        </Field>

        <Field label="Description" hint="Optional, shown to customers in the app">
          <Input
            value={form.description}
            onChange={set("description")}
            placeholder="10% off your first order"
            maxLength={200}
            className={inputClass}
          />
        </Field>

        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
            Discount type
          </span>
          <div className="inline-flex rounded-full bg-gray-100 p-1">
            {[
              { value: "percent", label: "Percentage" },
              { value: "fixed", label: "Fixed amount" },
            ].map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setForm((f) => ({ ...f, type: t.value }))}
                className={`rounded-full px-5 py-1.5 text-sm font-medium transition ${
                  form.type === t.value ? "bg-black text-white shadow-sm" : "text-gray-600"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field
            label={form.type === "percent" ? "Percent off" : "Amount off (₹)"}
            hint={form.type === "percent" ? "1-90" : null}
          >
            <Input
              type="number"
              min={1}
              max={form.type === "percent" ? 90 : undefined}
              value={form.value}
              onChange={set("value")}
              className={inputClass}
            />
          </Field>

          {form.type === "percent" && (
            <Field label="Max discount (₹)" hint="Empty = no cap">
              <Input
                type="number"
                min={0}
                value={form.maxDiscount}
                onChange={set("maxDiscount")}
                className={inputClass}
              />
            </Field>
          )}
        </div>

        <Field label="Minimum order (₹)" hint="Empty = no minimum">
          <Input
            type="number"
            min={0}
            value={form.minOrderValue}
            onChange={set("minOrderValue")}
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Starts" hint="Empty = now">
            <Input
              type="datetime-local"
              value={form.startsAt}
              onChange={set("startsAt")}
              className={inputClass}
            />
          </Field>
          <Field label="Expires" hint="Empty = never">
            <Input
              type="datetime-local"
              value={form.expiresAt}
              onChange={set("expiresAt")}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Total uses" hint="Empty or 0 = unlimited">
            <Input
              type="number"
              min={0}
              value={form.usageLimit}
              onChange={set("usageLimit")}
              className={inputClass}
            />
          </Field>
          <Field label="Uses per customer" hint="0 = unlimited">
            <Input
              type="number"
              min={0}
              value={form.perUserLimit}
              onChange={set("perUserLimit")}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="space-y-2">
          <Toggle
            checked={form.active}
            onChange={(v) => setForm((f) => ({ ...f, active: v }))}
            label="Active"
            hint="Inactive codes can't be used"
          />
          <Toggle
            checked={form.isPublic}
            onChange={(v) => setForm((f) => ({ ...f, isPublic: v }))}
            label="Public"
            hint="Listed in the app's available coupons"
          />
          <Toggle
            checked={form.firstOrderOnly}
            onChange={(v) => setForm((f) => ({ ...f, firstOrderOnly: v }))}
            label="First order only"
            hint="Only for customers without a previous order"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-gray-100 px-6 py-4">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="h-10 rounded-full border-gray-200 px-5"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={saving}
          className="h-10 rounded-full bg-black px-5 text-white hover:bg-gray-800"
        >
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {editing ? "Save changes" : "Create code"}
        </Button>
      </div>
    </form>
  );
}

export default function Coupons() {
  const [search, setSearch] = useState("");
  const [panel, setPanel] = useState(null); // null | { coupon?: object }
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const { data: coupons = [], isLoading, isFetching, refetch } = useGetAdminCouponsQuery();
  const [createCoupon, { isLoading: creating }] = useCreateAdminCouponMutation();
  const [updateCoupon, { isLoading: updating }] = useUpdateAdminCouponMutation();
  const [deleteCoupon] = useDeleteAdminCouponMutation();

  const editing = panel?.coupon || null;
  const initialForm = useMemo(
    () => (editing ? formFromCoupon(editing) : EMPTY_FORM),
    [editing]
  );

  useEffect(() => {
    if (!panel) return undefined;
    const onKey = (e) => e.key === "Escape" && setPanel(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel]);

  const stats = useMemo(() => {
    const live = coupons.filter((c) => couponStatus(c).label === "Active").length;
    const uses = coupons.reduce((sum, c) => sum + (Number(c.used) || 0), 0);
    const given = coupons.reduce((sum, c) => sum + (Number(c.discountGiven) || 0), 0);
    return { total: coupons.length, live, uses, given };
  }, [coupons]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return coupons;
    return coupons.filter(
      (c) =>
        c.code?.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q)
    );
  }, [coupons, search]);

  async function save(body) {
    try {
      if (editing) {
        await updateCoupon({ id: editing._id, ...body }).unwrap();
        toast.success("Discount code updated");
      } else {
        await createCoupon(body).unwrap();
        toast.success("Discount code created");
      }
      setPanel(null);
    } catch (err) {
      toast.error(errorMessage(err, "Could not save the discount code"));
    }
  }

  async function toggleActive(c) {
    try {
      setTogglingId(c._id);
      await updateCoupon({ id: c._id, active: !c.active }).unwrap();
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the discount code"));
    } finally {
      setTogglingId(null);
    }
  }

  async function remove(c) {
    if (!confirm(`Delete the discount code "${c.code}"? This can't be undone.`)) return;
    try {
      setDeletingId(c._id);
      await deleteCoupon(c._id).unwrap();
      toast.success("Discount code deleted");
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the discount code"));
    } finally {
      setDeletingId(null);
    }
  }

  const statCards = [
    { label: "Total Codes", value: stats.total, icon: TicketPercent },
    { label: "Live Now", value: stats.live, icon: CheckCircle2 },
    { label: "Times Used", value: stats.uses, icon: RefreshCw },
    { label: "Discount Given", value: inr(stats.given), icon: IndianRupee, dark: true },
  ];

  const columns = "md:grid-cols-[minmax(180px,1.2fr)_minmax(150px,1fr)_110px_150px_100px_110px_120px]";

  return (
    <div className="mx-auto w-full p-6 sm:p-8">
      {/* Header */}
      <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-black text-white">
              <TicketPercent size={18} />
            </div>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">
              Marketing
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Discount Codes</h1>
          <p className="mt-1 text-sm text-gray-500">
            Create and manage codes for the website and the app.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-10 rounded-full border-gray-200 px-4"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={() => setPanel({})}
            className="h-10 rounded-full bg-black px-4 text-white hover:bg-gray-800"
          >
            <Plus className="mr-2 h-4 w-4" />
            New code
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map(({ label, value, icon: Icon, dark }) => (
          <Card key={label} className="rounded-2xl border-gray-100 shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                    {label}
                  </p>
                  <p className="mt-2 text-3xl font-bold text-gray-900">{value}</p>
                </div>
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                    dark ? "bg-black text-white" : "bg-gray-100 text-gray-700"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search */}
      <div className="mb-6 flex justify-end">
        <div className="flex w-full items-center rounded-xl border border-gray-200 bg-white px-3 transition focus-within:border-black lg:w-80">
          <Search className="mr-2 h-4 w-4 shrink-0 text-gray-400" />
          <Input
            type="text"
            placeholder="Search codes..."
            className="h-10 border-none bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="text-xs font-medium text-gray-400 hover:text-black"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <Card className="overflow-hidden rounded-2xl border-gray-100 bg-white shadow-sm" data-lenis-prevent>
        <CardContent className="p-0">
          <div
            className={`hidden border-b bg-gray-50/80 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-400 md:grid ${columns} md:gap-3`}
          >
            <span>Code</span>
            <span>Discount</span>
            <span>Min order</span>
            <span>Validity</span>
            <span>Uses</span>
            <span>Given</span>
            <span className="text-right">Actions</span>
          </div>

          {isLoading ? (
            <div className="flex min-h-[300px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center px-6 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                <TicketPercent className="h-5 w-5 text-gray-400" />
              </div>
              <p className="font-semibold text-gray-900">
                {coupons.length ? "No codes match your search" : "No discount codes yet"}
              </p>
              <p className="mt-1 text-sm text-gray-500">
                {coupons.length
                  ? "Try a different search."
                  : "Create your first code to offer customers a discount."}
              </p>
              {coupons.length ? (
                <Button variant="outline" className="mt-4 rounded-full" onClick={() => setSearch("")}>
                  Clear search
                </Button>
              ) : (
                <Button
                  className="mt-4 rounded-full bg-black text-white hover:bg-gray-800"
                  onClick={() => setPanel({})}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  New code
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filtered.map((c) => {
                const status = couponStatus(c);
                const starts = formatDate(c.startsAt);
                const expires = formatDate(c.expiresAt);
                const isToggling = togglingId === c._id;
                const isDeleting = deletingId === c._id;

                return (
                  <div
                    key={c._id}
                    className={`flex flex-col gap-3 px-5 py-4 text-sm transition-colors hover:bg-gray-50/70 md:grid md:items-center md:gap-3 ${columns}`}
                  >
                    {/* Code */}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-semibold text-gray-900">{c.code}</span>
                        <Badge className={`rounded-full px-2 py-0.5 text-[10px] ${status.className}`}>
                          {status.label.toUpperCase()}
                        </Badge>
                        {c.isPublic && (
                          <Badge className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-700">
                            PUBLIC
                          </Badge>
                        )}
                        {c.firstOrderOnly && (
                          <Badge className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-700">
                            1ST ORDER
                          </Badge>
                        )}
                      </div>
                      {c.description && (
                        <p className="mt-1 truncate text-xs text-gray-500">{c.description}</p>
                      )}
                    </div>

                    {/* Discount */}
                    <div className="font-medium text-gray-900">
                      <span className="mr-1 text-xs text-gray-400 md:hidden">Discount:</span>
                      {discountSummary(c)}
                    </div>

                    {/* Min order */}
                    <div className="text-gray-600">
                      <span className="mr-1 text-xs text-gray-400 md:hidden">Min order:</span>
                      {c.minOrderValue > 0 ? inr(c.minOrderValue) : "—"}
                    </div>

                    {/* Validity */}
                    <div className="text-xs text-gray-600">
                      <span className="mr-1 text-gray-400 md:hidden">Valid:</span>
                      {!starts && !expires ? (
                        "Always"
                      ) : (
                        <>
                          <span className="md:block">{starts ? `From ${starts}` : "From now"}</span>{" "}
                          <span className="md:block">{expires ? `Until ${expires}` : "No expiry"}</span>
                        </>
                      )}
                    </div>

                    {/* Uses */}
                    <div className="text-gray-600">
                      <span className="mr-1 text-xs text-gray-400 md:hidden">Uses:</span>
                      <span className="font-medium text-gray-900">{c.used || 0}</span>
                      {" / "}
                      {c.usageLimit > 0 ? c.usageLimit : "∞"}
                      {c.perUserLimit > 0 && (
                        <span className="block text-[11px] text-gray-400">
                          {c.perUserLimit} per customer
                        </span>
                      )}
                    </div>

                    {/* Discount given */}
                    <div className="font-medium text-gray-900">
                      <span className="mr-1 text-xs text-gray-400 md:hidden">Given:</span>
                      {inr(c.discountGiven)}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 md:justify-end">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={c.active}
                        title={c.active ? "Deactivate" : "Activate"}
                        disabled={isToggling || isDeleting}
                        onClick={() => toggleActive(c)}
                        className={`relative mr-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
                          c.active ? "bg-black" : "bg-gray-300"
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            c.active ? "translate-x-[22px]" : "translate-x-0.5"
                          }`}
                        />
                      </button>

                      <Button
                        variant="ghost"
                        size="icon"
                        title="Edit"
                        disabled={isDeleting}
                        onClick={() => setPanel({ coupon: c })}
                        className="h-9 w-9 rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-black"
                      >
                        <Pencil size={16} />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        title="Delete"
                        disabled={isDeleting || isToggling}
                        onClick={() => remove(c)}
                        className="h-9 w-9 rounded-full text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                      >
                        {isDeleting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 size={16} />
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {!isLoading && coupons.length > 0 && (
        <div className="mt-4 flex items-center justify-between text-xs text-gray-400">
          <span>
            Showing {filtered.length} of {coupons.length} codes
          </span>
          {isFetching && (
            <span className="flex items-center gap-1.5">
              <Loader2 className="h-3 w-3 animate-spin" />
              Updating...
            </span>
          )}
        </div>
      )}

      {/* Create / edit side panel */}
      {panel && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={() => setPanel(null)} />
          <div className="relative h-full w-full max-w-md bg-white shadow-2xl">
            <CouponForm
              key={editing?._id || "new"}
              initial={initialForm}
              editing={Boolean(editing)}
              saving={creating || updating}
              onCancel={() => setPanel(null)}
              onSubmit={save}
            />
          </div>
        </div>
      )}
    </div>
  );
}
