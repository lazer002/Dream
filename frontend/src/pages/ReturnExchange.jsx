import React, { useState, useEffect, useMemo, useRef } from "react";
import api from "@/utils/config"; // axios instance
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import toast from "react-hot-toast";
import { AnimatePresence, motion } from "framer-motion";
import { Upload, ArrowRight, Check, Trash2, Copy, Info } from "lucide-react";
import { useAuth } from "../state/AuthContext.jsx";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { errorMessage } from "@/utils/session";
import { SplitHeading } from "@/components/home/Reveal";
import { Rise } from "@/components/home/editorial/shared";

import BrandLoader from "@/components/BrandLoader";
// Simple return/exchange page — per-item photos only + validation
const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL"];

// Same limits as POST /api/upload/image.
const MAX_PHOTO_BYTES = 1 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const EASE = [0.16, 1, 0.3, 1];

const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});

const BTN_DARK = "ed-btn h-14 px-8";
const BTN_LINE = "ed-btn-line h-14 px-8";
const LABEL = "ed-mono mb-2 block text-[11px] font-bold uppercase tracking-[0.04em] ed-muted";
const SELECT_TRIGGER =
  "ed-mono h-12 w-full rounded-none border border-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)] bg-[var(--ed-cream)] px-4 text-[12px] text-[var(--ed-brown)] shadow-none focus:border-[var(--ed-orange)] focus:ring-0";
const SELECT_CONTENT =
  "ed-mono rounded-none border border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] bg-[var(--ed-cream)] text-[var(--ed-brown)]";
const SELECT_ITEM = "ed-mono rounded-none text-[12px] focus:bg-[var(--ed-sand)] focus:text-[var(--ed-brown)]";

// The storefront resets input borders globally, so every text box is drawn by this wrapper.
function InputBox({ children }) {
  return (
    <div className="ed-field flex h-12 items-center px-2">
      {children}
    </div>
  );
}

const INPUT_CLASS = "h-full w-full rounded-none border-0 bg-transparent px-3 shadow-none focus-visible:ring-0";

function Stepper({ step }) {
  const steps = ["Order", "Items", "Confirm"];
  return (
    <ol className="ed-mono flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.04em]">
      {steps.map((s, i) => {
        const done = step > i + 1;
        const active = step === i + 1;
        return (
          <React.Fragment key={s}>
            {i > 0 && <li aria-hidden="true" className="h-px w-5 bg-[color-mix(in_srgb,var(--ed-brown)_30%,transparent)] sm:w-8" />}
            <li
              aria-current={active ? "step" : undefined}
              className={`relative flex items-center gap-2 px-3.5 py-2.5 transition-colors ${
                active ? "text-white" : done ? "text-[var(--ed-orange)]" : "ed-muted"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="return-step"
                  className="absolute inset-0 bg-[var(--ed-orange)]"
                  transition={{ duration: 0.45, ease: EASE }}
                />
              )}
              <span className="relative flex items-center gap-2">
                {done ? <Check className="h-3.5 w-3.5" /> : <span>{i + 1}</span>}
                <span className="hidden sm:inline">{s}</span>
              </span>
            </li>
          </React.Fragment>
        );
      })}
    </ol>
  );
}

function OrderCard({ order }) {
  if (!order) return null;
  const items = order.items || [];
  return (
    <div className="ed-panel p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="ed-eyebrow ed-muted">[ Order ]</p>
          <p className="ed-display mt-2 text-[clamp(22px,2vw,28px)]">
            #{order.orderNumber || order.id || order._id}
          </p>
          <p className="ed-mono ed-muted mt-2 text-[11px]">
            Placed: {new Date(order.createdAt || order.date).toLocaleDateString()}
          </p>
        </div>
        {order.orderStatus && (
          <span className="ed-mono bg-[var(--ed-brown)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.04em] text-[var(--ed-cream)]">
            {order.orderStatus}
          </span>
        )}
      </div>

      <div className="mt-4 space-y-2.5">
        {items.slice(0, 3).map((it) => (
          <div key={it._id || it.id || it.sku} className="flex items-center gap-3">
            <span className="ed-cut-tr h-14 w-11 shrink-0 bg-[var(--ed-tan)]">
              <img
                src={it.mainImage || it.image || (it.images && it.images[0]) || "/images/placeholder.png"}
                alt=""
                className="ed-tint h-full w-full object-cover"
              />
            </span>
            <p className="ed-mono line-clamp-2 text-[12px] font-bold leading-[1.5]">{it.title || it.name}</p>
          </div>
        ))}
        {items.length > 3 && <p className="ed-mono ed-muted text-[11px] font-bold">+ {items.length - 3} more</p>}
      </div>
    </div>
  );
}

function FileUploader({ previews = [], onFiles, label = "Attach photos", limit = 5, onRemove }) {
  return (
    <div>
      <label className="ed-btn-line h-12 px-5">
        <Upload className="h-4 w-4" />
        <span>{label}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => onFiles(Array.from(e.target.files || []).slice(0, limit))}
          className="hidden"
        />
      </label>

      <div className="mt-3 flex flex-wrap gap-2">
        {previews.map((u, i) => (
          <div key={i} className="ed-cut-tr relative h-20 w-16 overflow-hidden bg-[var(--ed-tan)]">
            <img src={u} alt={`preview-${i}`} className="h-full w-full object-cover" />
            {onRemove && (
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => onRemove(i)}
                className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center bg-[var(--ed-cream)] text-[var(--ed-brown)] transition hover:bg-[var(--ed-orange)] hover:text-white"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function getReasonsForAction(action) {
  if (action === "refund") {
    return [
      { value: "wrong_item", label: "Wrong Item Delivered" },
      { value: "changed_mind", label: "Changed my mind" },
      { value: "size_issue", label: "Size / Fit Issue" },
      { value: "other", label: "Other" },
    ];
  } else if (action === "exchange") {
    return [
      { value: "size_issue", label: "Size / Fit Issue" },
      { value: "wrong_item", label: "Wrong Item Delivered" },
      { value: "damaged", label: "Damaged / Defective" },
      { value: "other", label: "Other" },
    ];
  } else if (action === "repair") {
    return [
      { value: "damaged", label: "Damaged / Defective" },
      { value: "manufacturing", label: "Manufacturing defect" },
      { value: "other", label: "Other" },
    ];
  }
  return [];
}

export default function ReturnExchangePage() {
  const { user } = useAuth();
  const [step, setStep] = useState(1);

  // Each step starts at the top (the user clicked Continue far down the previous one, which left the
  // title and the stepper half hidden under the sticky header).
  const firstStepRender = useRef(true);
  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    if (window.lenis) window.lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);
  }, [step]);
const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlOrderNumber = (searchParams.get("orderNumber") || "").trim().toUpperCase();

  const [orderId, setOrderId] = useState(urlOrderNumber);
  const [myOrders, setMyOrders] = useState([]);
  const [pickupAddress, setPickupAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // selection + per-item states
  const [itemsSelected, setItemsSelected] = useState({}); // { itemId: qty }
  const [perItemAction, setPerItemAction] = useState({}); // { itemId: 'refund'|'exchange'|'repair' }
  const [perItemReason, setPerItemReason] = useState({});
  const [perItemExchangeSize, setPerItemExchangeSize] = useState({});
  const [perItemDetails, setPerItemDetails] = useState({});
  const [perItemFiles, setPerItemFiles] = useState({}); // File objects per item
  const [perItemPreviews, setPerItemPreviews] = useState({}); // preview URLs per item

  // validation errors: { [itemId]: { reason: string|null, exchangeSize: string|null, qty: string|null } }
  const [errors, setErrors] = useState({});

  // global simple fields
  const [actionType, setActionType] = useState("refund");
  const [reason, setReason] = useState("");
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [notes, setNotes] = useState("");
  const [rma, setRma] = useState(null);

  useEffect(() => {
    if (user) loadMyOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    return () => {
      // cleanup previews
      Object.values(perItemPreviews).flat().forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) {} });
    };
  }, [perItemPreviews]);

  async function loadMyOrders() {
    setLoading(true);
    try {
      const { data } = await api.get("/orders/mine");
      const list = Array.isArray(data?.orders) ? data.orders : [];
      setMyOrders(list);

      // The order from the URL first, else the most recent DELIVERED order.
      const byDate = (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      const fromUrl = urlOrderNumber
        ? list.find((o) => String(o.orderNumber || "").toUpperCase() === urlOrderNumber)
        : null;
      const delivered = list.filter((o) => o.orderStatus === "delivered").sort(byDate)[0];

      selectOrder(fromUrl || delivered || null);
    } catch (err) {
      console.error("Failed to load orders:", err);
      toast.error(errorMessage(err, "Failed to load your orders"));
    } finally {
      setLoading(false);
    }
  }

  // Switch to another order: drop selections made for the previous one.
  function selectOrder(next) {
    setOrder(next);
    setItemsSelected({});
    setPerItemAction({});
    setPerItemReason({});
    setPerItemExchangeSize({});
    setPerItemDetails({});
    setPerItemFiles({});
    setPerItemPreviews({});
    setErrors({});
    if (next?.shippingAddress) {
      const a = next.shippingAddress;
      setPickupAddress((prev) => prev || [a.address || a.line1, a.apartment || a.line2, a.city, a.state, a.pincode || a.zip].filter(Boolean).join(", "));
      setPhone((prev) => prev || a.phone || next.phone || "");
    }
  }

  function toggleItemSelection(itemId, qty = 1) {
    setItemsSelected((p) => {
      const next = { ...p };
      if (next[itemId]) {
        delete next[itemId];
        // clear per-item fields
        setPerItemAction((s) => { const c = { ...s }; delete c[itemId]; return c; });
        setPerItemReason((s) => { const c = { ...s }; delete c[itemId]; return c; });
        setPerItemExchangeSize((s) => { const c = { ...s }; delete c[itemId]; return c; });
        setPerItemDetails((s) => { const c = { ...s }; delete c[itemId]; return c; });
        (perItemPreviews[itemId] || []).forEach((u) => { try { URL.revokeObjectURL(u); } catch {} });
        setPerItemFiles((s) => { const c = { ...s }; delete c[itemId]; return c; });
        setPerItemPreviews((s) => { const c = { ...s }; delete c[itemId]; return c; });
        setErrors((s) => { const c = { ...s }; delete c[itemId]; return c; });
      } else {
        next[itemId] = qty;
        setPerItemAction((s) => ({ ...s, [itemId]: s[itemId] || actionType || "refund" }));
      }
      return next;
    });
  }

  function handlePerItemFiles(itemId, files) {
    const picked = Array.from(files || []);
    const bad = picked.find((f) => !PHOTO_TYPES.includes(f.type));
    if (bad) { toast.error("Photos must be JPG, PNG or WEBP"); return; }
    const big = picked.find((f) => f.size > MAX_PHOTO_BYTES);
    if (big) { toast.error("Each photo must be 1MB or smaller"); return; }
    const arr = picked.slice(0, 5);
    setPerItemFiles((prev) => ({ ...prev, [itemId]: arr }));
    const previews = arr.map((f) => URL.createObjectURL(f));
    (perItemPreviews[itemId] || []).forEach((u) => { try { URL.revokeObjectURL(u); } catch {} });
    setPerItemPreviews((p) => ({ ...p, [itemId]: previews }));
  }

  function removePerItemPreview(itemId, index) {
    const previews = (perItemPreviews[itemId] || []).slice();
    const files = (perItemFiles[itemId] || []).slice();
    if (previews[index]) {
      try { URL.revokeObjectURL(previews[index]); } catch {}
      previews.splice(index, 1);
      files.splice(index, 1);
      setPerItemPreviews((p) => ({ ...p, [itemId]: previews }));
      setPerItemFiles((p) => ({ ...p, [itemId]: files }));
    }
  }

  async function lookupOrderGuest() {
    if (!orderId || !email) { toast.error("Order ID and email are required"); return; }
    setLoading(true); setError(""); setOrder(null);
    try {
      const res = await api.get("/orders/track", { params: { email: email.trim(), orderNumber: orderId.trim().toUpperCase() } });
      if (res.data?.order) { selectOrder(res.data.order); setStep(2); toast.success("Order found!"); }
      else { setError(res.data?.message || "Order not found"); toast.error(res.data?.message || "Order not found"); }
    } catch (err) {
      console.error(err);
      const msg = errorMessage(err, "Lookup failed");
      setError(msg);
      toast.error(msg);
    } finally { setLoading(false); }
  }

  const hasDeliverableItems = useMemo(() => order && order.orderStatus === "delivered" && (order.items || []).length > 0, [order]);

  // Validation function returns boolean; sets `errors` state and shows toast for top-level issues
  function validateSubmission() {
    if (!order && !orderId) {
      toast.error("Select an order first");
      return false;
    }
    if (!hasDeliverableItems) {
      toast.error("Only delivered orders are eligible for returns / exchanges.");
      return false;
    }
    const itemIds = Object.keys(itemsSelected);
    if (!itemIds.length) {
      toast.error("Select item(s) to return or exchange");
      return false;
    }

    if (!pickupAddress.trim()) {
      toast.error("Enter a pickup address");
      return false;
    }
    if (!/^[0-9+\-\s]{7,20}$/.test(phone.trim())) {
      toast.error("Enter a valid phone number");
      return false;
    }

    const newErrors = {};
    let ok = true;

    for (const id of itemIds) {
      const selectedQty = itemsSelected[id] || 0;
      const it = (order?.items || []).find((o) => (o._id || o.id || o.sku) === id) || {};
      const orderedQty = Number(it.quantity || it.orderedQty || 1);

      if (!selectedQty || selectedQty <= 0) {
        newErrors[id] = { ...(newErrors[id] || {}), qty: "Select at least 1 quantity" };
        ok = false;
      } else if (selectedQty > orderedQty) {
        newErrors[id] = { ...(newErrors[id] || {}), qty: `Max ${orderedQty} allowed` };
        ok = false;
      }

      const act = perItemAction[id] || actionType;
      const itemReason = perItemReason[id] || reason;
      if (!itemReason) {
        newErrors[id] = { ...(newErrors[id] || {}), reason: "Please choose a reason" };
        ok = false;
      }

      if (act === "exchange") {
        const ex = perItemExchangeSize[id];
        if (!ex) {
          newErrors[id] = { ...(newErrors[id] || {}), exchangeSize: "Choose exchange size" };
          ok = false;
        } else {
          const orig = (it?.variant || it?.size || "").toString();
          if (orig && ex.toString() === orig.toString()) {
            newErrors[id] = { ...(newErrors[id] || {}), exchangeSize: "Select a different size than ordered" };
            ok = false;
          }
        }
      }
    }

    setErrors(newErrors);
    if (!ok) {
      toast.error("Please fix the errors in selected items");
    }
    return ok;
  }

  // submit: upload per-item photos and post items with photos array
  async function submitReturnRequest() {
    if (!validateSubmission()) return;
    setLoading(true);
    try {
      const perItemUploaded = {}; // itemId -> [urls]
      const itemIds = Object.keys(itemsSelected || {});

      for (const itemId of itemIds) {
        perItemUploaded[itemId] = [];
        const files = perItemFiles[itemId] || [];
        for (const f of files) {
          if (!PHOTO_TYPES.includes(f.type) || f.size > MAX_PHOTO_BYTES) continue;
          const fd = new FormData();
          fd.append("file", f);
          const res = await api.post("/upload/image", fd, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          // The backend only keeps https photo urls.
          const url = res?.data?.url;
          if (typeof url === "string" && url.startsWith("https://")) perItemUploaded[itemId].push(url);
        }
      }

      const payloadItems = itemIds.map((itemId) => {
        const it = (order?.items || []).find((o) => (o._id || o.id || o.sku) === itemId) || {};
        return {
          orderItemId: String(it?._id || itemId),
          productId: it?.productId || it?.product_id || null,
          qty: Math.max(1, Math.floor(Number(itemsSelected[itemId]) || 1)),
          action: perItemAction[itemId] || actionType || "refund",
          reason: perItemReason[itemId] || reason || "",
          exchangeSize: perItemExchangeSize[itemId] || null,
          details: perItemDetails[itemId] || "",
          photos: perItemUploaded[itemId] || [],
          title: it?.title || it?.name || "",
          variant: it?.variant || it?.size || "",
          price: Number(it?.price || it?.unitPrice || 0),
        };
      });

      const payload = {
        orderId: order?._id?.toString ? order._id.toString() : order?.id || order?.orderNumber || orderId,
        orderNumber: order?.orderNumber || order?.id || null,
        ...(!user ? { email: (email || order?.email || "").trim() } : {}),
        pickupAddress: pickupAddress.trim(),
        phone: phone.trim(),
        items: payloadItems,
        details: additionalDetails || "",
        notes: notes || "",
      };

      const { data } = await api.post("/returns", payload, { headers: { "Content-Type": "application/json" } });
      if (data && data.success) {
      const saved = data.rma || data.return || data;
      const targetOrderNumber = payload.orderNumber || saved?.orderNumber || saved?.orderId || order?.orderNumber;
      setRma(saved);
      if (targetOrderNumber) {
        const guestEmail = !user ? (email || order?.email || "").trim() : "";
        navigate(`/return/${encodeURIComponent(targetOrderNumber)}${guestEmail ? `?email=${encodeURIComponent(guestEmail)}` : ""}`);
        return; // we redirect; skip setStep(3) UI here
      } else {
        setStep(3);
        toast.success("Return request created");
      }
    } else {
        console.error("Returns API responded (not success):", data);
        toast.error(data?.message || "Failed to create return");
      }
    } catch (err) {
      console.error("submitReturnRequest error:", err);
      toast.error(errorMessage(err, "Error creating return"));
    } finally {
      setLoading(false);
    }
  }

  // helper to show inline error for itemId/field
  function itemError(itemId, field) {
    return errors[itemId] && errors[itemId][field] ? errors[itemId][field] : null;
  }

  return (
    <main className="min-h-screen bg-[var(--ed-cream)] text-[var(--ed-brown)]">
      <div className="mx-auto max-w-[1500px] px-5 pb-24 pt-8 md:px-10 md:pt-12">
        <header className="ed-hair mb-10 flex flex-col justify-between gap-6 border-b pb-8 md:mb-12 lg:flex-row lg:items-end">
          <div>
            <Rise>
              <p className="ed-eyebrow ed-muted mb-4">[ Help ]</p>
            </Rise>
            <SplitHeading
              as="h1"
              lines={["Returns &", "exchanges"]}
              className="ed-display text-[clamp(44px,8vw,128px)] leading-[0.9] text-[var(--ed-brown)]"
            />
            <motion.p {...rise(3)} className="ed-mono ed-muted mt-5 max-w-lg text-[13px] leading-[1.7]">
              Pick items, attach per-item photos, and submit.
            </motion.p>
          </div>

          <motion.div {...rise(4)}>
            <Stepper step={step} />
          </motion.div>
        </header>

        <section>
          {/* STEP 1 */}
          {step === 1 && (
            <motion.div {...rise(0)} className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-12">
              <div className="ed-panel-line p-5 sm:p-8">
                {!user ? (
                  <div className="space-y-4">
                    <p className="ed-display text-[clamp(26px,2.6vw,36px)]">Find your order</p>

                    <div>
                      <Label className={LABEL}>Order ID</Label>
                      <InputBox>
                        <Input className={INPUT_CLASS} placeholder="e.g. ENP-20481" value={orderId} onChange={(e) => setOrderId(e.target.value)} />
                      </InputBox>
                    </div>

                    <div>
                      <Label className={LABEL}>Email used on order</Label>
                      <InputBox>
                        <Input className={INPUT_CLASS} placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                      </InputBox>
                    </div>

                    <div className="flex flex-wrap gap-3 pt-2">
                      <button type="button" onClick={lookupOrderGuest} className={BTN_DARK} disabled={loading}>
                        {loading ? "Searching..." : "Find order"}
                      </button>
                      <button type="button" className={BTN_LINE} onClick={() => { setOrderId(""); setEmail(""); }}>
                        Clear
                      </button>
                    </div>

                    {error && <p role="alert" className="ed-mono text-[12px] font-bold text-[#C42A1F]">{error}</p>}

                    <p className="ed-mono ed-muted text-[12px] leading-[1.7]">
                      Lookup by Order ID & Email. Only delivered orders can be returned or exchanged.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="ed-display text-[clamp(26px,2.6vw,36px)]">Your recent order</p>

                    {myOrders.length > 0 && (
                      <Select
                        value={order?._id ? String(order._id) : ""}
                        onValueChange={(v) => selectOrder(myOrders.find((o) => String(o._id) === v) || null)}
                      >
                        <SelectTrigger className={SELECT_TRIGGER}><SelectValue placeholder="Choose an order" /></SelectTrigger>
                        <SelectContent className={SELECT_CONTENT}>
                          {myOrders.map((o) => (
                            <SelectItem key={String(o._id)} value={String(o._id)} className={SELECT_ITEM}>
                              {o.orderNumber || o._id} • {o.orderStatus}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}

                    {loading ? (
                      <BrandLoader label="Loading order" className="min-h-[120px]" />
                    ) : order ? (
                      <OrderCard order={order} />
                    ) : (
                      <p className="ed-mono ed-muted text-[12px] leading-[1.7]">
                        {myOrders.length ? "No delivered order found. Choose an order above." : "No orders found."}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-3 pt-2">
                      <button type="button" onClick={() => setStep(2)} className={BTN_DARK} disabled={!order}>
                        Use this order
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button type="button" className={BTN_LINE} onClick={() => selectOrder(null)}>
                        Choose another
                      </button>
                    </div>

                    <p className="ed-mono ed-muted text-[11px] leading-[1.7]">Only delivered orders can be returned or exchanged.</p>
                  </div>
                )}
              </div>

              <div>
                <p className="ed-eyebrow ed-muted mb-4">[ Order preview ]</p>
                {order ? (
                  <OrderCard order={order} />
                ) : (
                  <div className="ed-mono ed-muted border border-dashed border-[color-mix(in_srgb,var(--ed-brown)_35%,transparent)] p-8 text-center text-[12px]">
                    No order selected yet.
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <motion.div {...rise(0)}>
              <h2 className="ed-display mb-6 text-[clamp(28px,3.6vw,52px)]">
                Select items to return or exchange
              </h2>

              <div className="space-y-4">
                {(order?.items || []).map((it, idx) => {
                  const id = it._id || it.id || it.sku;
                  const img = it.mainImage || it.image || (it.images && it.images[0]) || "/images/placeholder.png";
                  const orderedQty = Number(it.quantity || it.orderedQty || 1);
                  const selectedQty = itemsSelected[id] || 0;
                  const action = perItemAction[id] || actionType;
                  const reasonOptions = getReasonsForAction(action);
                  const selected = selectedQty > 0;

                  return (
                    <motion.div
                      key={id}
                      {...rise(Math.min(idx, 5))}
                      className={`group border p-4 transition-colors sm:p-5 ${
                        selected
                          ? "border-[var(--ed-orange)] bg-[var(--ed-sand)]"
                          : "border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] bg-[var(--ed-cream)]"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <span className="ed-cut-tr h-28 w-24 shrink-0 overflow-hidden bg-[var(--ed-tan)] sm:h-32 sm:w-28">
                          <img
                            src={img}
                            alt=""
                            className="ed-tint h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                          />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <p className="ed-display text-[clamp(18px,1.6vw,22px)] leading-[1.05]">{it.title || it.name}</p>
                              <div className="mt-2 flex flex-wrap gap-2">
                                <span className="ed-mono bg-[var(--ed-sand)] px-3 py-1 text-[11px] font-bold uppercase">
                                  Variant {it.variant || it.size || "-"}
                                </span>
                                <span className="ed-mono bg-[var(--ed-sand)] px-3 py-1 text-[11px] font-bold uppercase">
                                  Ordered {orderedQty}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-3">
                              <p className="ed-display text-[clamp(20px,1.8vw,26px)]">
                                ₹ {Number(it.price || it.unitPrice || 0).toLocaleString()}
                              </p>
                              <label className="ed-mono flex cursor-pointer items-center gap-2 text-[11px] font-bold uppercase tracking-[0.04em]">
                                {selected ? "Selected" : "Select"}
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => toggleItemSelection(id)}
                                  className="h-6 w-6 cursor-pointer rounded-none accent-[var(--ed-orange)]"
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {selected && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.4, ease: EASE }}
                            className="overflow-hidden"
                          >
                            <div className="ed-hair mt-5 grid grid-cols-1 gap-4 border-t pt-5 md:grid-cols-3">
                              <div>
                                <Label className={LABEL}>Action</Label>
                                <Select value={action} onValueChange={(v) => { setPerItemAction((s) => ({ ...s, [id]: v })); setPerItemReason((r) => ({ ...r, [id]: "" })); setErrors((s) => ({ ...s, [id]: { ...(s[id] || {}), exchangeSize: null } })); }}>
                                  <SelectTrigger className={SELECT_TRIGGER}><SelectValue placeholder="Select action" /></SelectTrigger>
                                  <SelectContent className={SELECT_CONTENT}>
                                    <SelectItem className={SELECT_ITEM} value="refund">Refund</SelectItem>
                                    <SelectItem className={SELECT_ITEM} value="exchange">Exchange</SelectItem>
                                    <SelectItem className={SELECT_ITEM} value="repair">Repair</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div>
                                <Label className={LABEL}>Reason</Label>
                                <Select value={perItemReason[id] || ""} onValueChange={(v) => setPerItemReason((s) => ({ ...s, [id]: v }))}>
                                  <SelectTrigger className={SELECT_TRIGGER}><SelectValue placeholder="Select reason" /></SelectTrigger>
                                  <SelectContent className={SELECT_CONTENT}>
                                    {(reasonOptions || []).map((r) => <SelectItem className={SELECT_ITEM} key={r.value} value={r.value}>{r.label}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                                {itemError(id, "reason") && <p role="alert" className="ed-mono mt-1.5 text-[11px] font-bold text-[#C42A1F]">{itemError(id, "reason")}</p>}
                              </div>

                              <div>
                                <Label className={LABEL}>Qty</Label>
                                <div className="ed-field ed-mono flex h-12 items-center justify-between px-5 text-[13px] font-bold">
                                  <span>{itemsSelected[id] || 1}</span>
                                  {itemError(id, "qty") && <span className="ml-2 text-[11px] text-[#C42A1F]">{itemError(id, "qty")}</span>}
                                </div>
                              </div>

                              {(perItemAction[id] || actionType) === 'exchange' && (
                                <div className="md:col-span-3">
                                  <div className="flex items-center justify-between">
                                    <Label className={LABEL}>Exchange size</Label>
                                    <p className="ed-mono ed-muted mb-2 text-[11px]">Current size: <span className="font-bold text-[var(--ed-brown)]">{(it?.variant || it?.size || "—")}</span></p>
                                  </div>

                                  <div className="flex flex-wrap gap-2">
                                    {SIZE_OPTIONS.map((s) => {
                                      const orig = (it?.variant || it?.size || "").toString();
                                      const disabled = orig && orig.toString() === s.toString(); // disable original size
                                      return (
                                        <button
                                          key={s}
                                          type="button"
                                          onClick={() => setPerItemExchangeSize((p) => ({ ...p, [id]: s }))}
                                          className={`ed-mono h-12 min-w-14 border px-5 text-[13px] font-bold transition ${perItemExchangeSize[id] === s ? 'border-[var(--ed-orange)] bg-[var(--ed-orange)] text-white' : 'border-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)] hover:border-[var(--ed-orange)]'} ${disabled ? 'cursor-not-allowed opacity-40 hover:border-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)]' : ''}`}
                                          disabled={disabled}
                                          title={disabled ? "Current size — cannot select" : ""}
                                          aria-disabled={disabled}
                                        >
                                          {s}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  {itemError(id, "exchangeSize") && <p role="alert" className="ed-mono mt-1.5 text-[11px] font-bold text-[#C42A1F]">{itemError(id, "exchangeSize")}</p>}
                                </div>
                              )}

                              <div className="md:col-span-2">
                                <Label className={LABEL}>Description (optional)</Label>
                                <InputBox>
                                  <Input className={INPUT_CLASS} placeholder="Describe the issue..." value={perItemDetails[id] || ""} onChange={(e) => setPerItemDetails((s) => ({ ...s, [id]: e.target.value }))} />
                                </InputBox>
                              </div>

                              <div>
                                <Label className={LABEL}>Photos</Label>
                                <FileUploader
                                  previews={perItemPreviews[id] || []}
                                  onFiles={(files) => handlePerItemFiles(id, files)}
                                  onRemove={(index) => removePerItemPreview(id, index)}
                                  label="Attach photos"
                                />
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </div>

              <div className="ed-panel mt-8 p-5 sm:p-7">
                <p className="ed-mono flex items-center gap-2 text-[12px] leading-[1.7]">
                  <Info className="h-4 w-4 shrink-0 text-[var(--ed-orange)]" />
                  <span><strong>Return window:</strong> 7 days from delivery.</span>
                </p>
                <p className="ed-mono ed-muted mt-1 pl-6 text-[11px] leading-[1.7]">Items must be unused, with tags. Some categories are non-returnable.</p>
                <p className="ed-mono mt-3 pl-6 text-[12px] leading-[1.7]"><strong>Refunds:</strong> Processed to original payment method within 5-7 business days after we receive the item.</p>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  className={BTN_DARK}
                  onClick={() => { if (!hasDeliverableItems) { toast.error("No delivered items available for return/exchange."); return; } setStep(3); }}
                  disabled={!hasDeliverableItems || Object.keys(itemsSelected).length === 0}
                >
                  Continue <ArrowRight className="h-4 w-4" />
                </button>
                <button type="button" className={BTN_LINE} onClick={() => setStep(1)}>Back</button>
              </div>
            </motion.div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <motion.div {...rise(0)} className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-12">
              <div className="ed-cut-p-tr bg-[var(--ed-brown)] p-6 text-[var(--ed-cream)] sm:p-8 lg:self-start">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="ed-eyebrow text-[var(--ed-orange)]">[ Order ]</p>
                    <p className="ed-display mt-2 text-[clamp(26px,2.4vw,34px)]">#{order?.orderNumber || order?.id}</p>
                    <p className="ed-mono mt-2 text-[11px] text-[color-mix(in_srgb,var(--ed-cream)_65%,transparent)]">Placed: {order?.createdAt || order?.date ? new Date(order?.createdAt || order?.date).toLocaleDateString() : "—"}</p>
                  </div>
                  <span className="ed-mono bg-[color-mix(in_srgb,var(--ed-cream)_15%,transparent)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.04em]">{order?.orderStatus || "—"}</span>
                </div>

                <div className="mt-6">
                  <p className="ed-eyebrow text-[color-mix(in_srgb,var(--ed-cream)_65%,transparent)]">[ Items in return ]</p>
                  <div className="mt-3 space-y-3">
                    {Object.keys(itemsSelected).map((id) => {
                      const it = (order.items || []).find((o) => (o._id || o.id || o.sku) === id) || {};
                      const img = it.mainImage || it.image || (it.images && it.images[0]) || "/images/placeholder.png";
                      return (
                        <div key={id} className="flex items-center gap-3">
                          <span className="ed-cut-tr h-16 w-12 shrink-0 bg-[var(--ed-tan)]">
                            <img src={img} alt={it.title || it.name || "item"} className="ed-tint h-full w-full object-cover" />
                          </span>
                          <div className="ed-mono min-w-0 flex-1 text-[12px]">
                            <p className="truncate font-bold">{it.title || it.name}</p>
                            <p className="text-[11px] capitalize text-[color-mix(in_srgb,var(--ed-cream)_65%,transparent)]">Qty {itemsSelected[id] || 1} · {perItemAction[id] || actionType}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6">
                  <p className="ed-eyebrow text-[color-mix(in_srgb,var(--ed-cream)_65%,transparent)]">[ Attached photos (per-item) ]</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Object.values(perItemPreviews).flat().map((u, i) => (
                      <div key={i} className="ed-cut-tr h-16 w-14 overflow-hidden bg-[var(--ed-tan)]">
                        <img src={u} alt={`preview-${i}`} className="h-full w-full object-cover" />
                      </div>
                    ))}
                    {Object.values(perItemPreviews).flat().length === 0 && (
                      <p className="ed-mono text-[11px] text-[color-mix(in_srgb,var(--ed-cream)_65%,transparent)]">No photos attached</p>
                    )}
                  </div>
                </div>

                <div className="mt-6 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-5">
                  <p className="ed-mono text-[12px] text-[color-mix(in_srgb,var(--ed-cream)_75%,transparent)]"><strong className="text-[var(--ed-cream)]">Need to change selections?</strong></p>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="ed-btn-line mt-3 h-12 border-[color-mix(in_srgb,var(--ed-cream)_40%,transparent)] px-6 text-[var(--ed-cream)] hover:!bg-[var(--ed-cream)] hover:!text-[var(--ed-brown)]"
                  >
                    Edit items
                  </button>
                </div>
              </div>

              <div className="ed-panel-line p-5 sm:p-8">
                <h3 className="ed-display text-[clamp(28px,3vw,42px)]">Confirm your return</h3>

                <div className="mt-6 grid gap-5">
                  {Object.keys(itemsSelected).map((id) => {
                    const it = (order.items || []).find((o) => (o._id || o.id || o.sku) === id) || {};
                    const img = it.mainImage || it.image || (it.images && it.images[0]) || "/images/placeholder.png";
                    return (
                      <div key={id} className="ed-panel flex items-start gap-4 p-4">
                        <span className="ed-cut-tr h-24 w-20 shrink-0 bg-[var(--ed-tan)]">
                          <img src={img} alt={it.title || it.name || "item"} className="ed-tint h-full w-full object-cover" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="ed-display text-[clamp(17px,1.5vw,20px)] leading-[1.05]">{it.title || it.name}</p>
                              <p className="ed-mono ed-muted mt-1 text-[11px]">{it.variant || it.size || "-"}</p>
                            </div>
                            <p className="ed-mono shrink-0 text-[12px] font-bold uppercase">Qty {itemsSelected[id] || 1}</p>
                          </div>

                          <div className="ed-mono ed-muted mt-2 space-y-1 text-[12px] leading-[1.7]">
                            <p>Action: <strong className="capitalize text-[var(--ed-brown)]">{perItemAction[id] || actionType}</strong></p>
                            <p>Reason: <strong className="text-[var(--ed-brown)]">{perItemReason[id] || "—"}</strong></p>
                            {(perItemAction[id] || actionType) === "exchange" && perItemExchangeSize[id] && (
                              <p>Exchange size: <strong className="text-[var(--ed-brown)]">{perItemExchangeSize[id]}</strong></p>
                            )}
                            {perItemDetails[id] && (
                              <p>Notes: <span>{perItemDetails[id]}</span></p>
                            )}
                          </div>

                          <button type="button" onClick={() => setStep(2)} className="ed-mono mt-3 text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ed-orange)] underline underline-offset-4">
                            Edit
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="ed-hair mt-7 grid grid-cols-1 gap-4 border-t pt-7 md:grid-cols-2">
                  <div>
                    <Label className={LABEL}>Pickup address</Label>
                    <InputBox>
                      <Input className={INPUT_CLASS} placeholder="House no, street, city, pincode" value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} maxLength={500} />
                    </InputBox>
                  </div>
                  <div>
                    <Label className={LABEL}>Phone</Label>
                    <InputBox>
                      <Input className={INPUT_CLASS} type="tel" placeholder="Phone for pickup" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} />
                    </InputBox>
                  </div>
                </div>

                <div className="ed-panel mt-6 flex items-center justify-between px-5 py-4">
                  <p className="ed-mono text-[12px] font-bold uppercase">Total items</p>
                  <p className="ed-display text-[clamp(26px,2.4vw,34px)] text-[var(--ed-orange)]">{Object.keys(itemsSelected).reduce((acc, k) => acc + (itemsSelected[k] || 0), 0)}</p>
                </div>

                <p className="ed-mono ed-muted mt-5 text-[12px] leading-[1.7]">By submitting, you agree to our return policy above. We will email you a shipping label if eligible.</p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button type="button" className={BTN_DARK} onClick={() => submitReturnRequest()} disabled={loading}>
                    <Check className="h-4 w-4" /> Confirm &amp; Submit
                  </button>

                  <button type="button" className={BTN_LINE} onClick={() => setStep(2)}>Back &amp; edit</button>

                  <button
                    type="button"
                    className="ed-mono ed-muted inline-flex h-14 items-center gap-2 px-4 text-[12px] font-bold uppercase tracking-[0.02em] transition hover:text-[var(--ed-orange)]"
                    onClick={() => { navigator.clipboard.writeText(order?.orderNumber || order?.id || ""); toast.success("Order copied"); }}
                  >
                    <Copy className="h-4 w-4" /> Copy order
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {rma && (
            <div className="ed-cut-p-tr mt-8 bg-[var(--ed-brown)] p-6 text-[var(--ed-cream)] sm:p-8">
              <h4 className="ed-display text-[clamp(28px,3vw,42px)]">Return created</h4>
              <p className="ed-mono mt-3 text-[12px] text-[color-mix(in_srgb,var(--ed-cream)_75%,transparent)]">Your RMA: <strong className="text-[var(--ed-cream)]">{rma.rmaNumber || rma.id || rma._id}</strong></p>
              <p className="ed-mono text-[12px] text-[color-mix(in_srgb,var(--ed-cream)_75%,transparent)]">Status: <strong className="text-[var(--ed-cream)]">{rma.status}</strong></p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="ed-btn h-12 px-6"
                  onClick={() => { navigator.clipboard.writeText(rma.rmaNumber || rma.id || rma._id || ""); toast.success("RMA copied"); }}
                >
                  Copy RMA
                </button>
                {(rma.orderNumber || order?.orderNumber) && (
                  <Link to={`/return/${encodeURIComponent(rma.orderNumber || order?.orderNumber)}${!user && (email || order?.email) ? `?email=${encodeURIComponent(email || order?.email)}` : ""}`} className="ed-mono text-[12px] font-bold uppercase underline underline-offset-4 hover:text-[var(--ed-orange)]">View status</Link>
                )}
              </div>
            </div>
          )}

          {order && !hasDeliverableItems && (
            <div role="status" className="ed-panel ed-mono mt-6 p-5 text-[12px] leading-[1.7]">
              This order has status <strong>{order.orderStatus}</strong>. Returns & exchanges are allowed only after delivery.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
