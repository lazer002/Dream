// Profile > Orders & Returns. Data loading, search / filter / sort, cancel and reorder logic are the same
// as before; only the markup changed (editorial look).

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  CreditCard,
  Mail,
  Package,
  RefreshCcw,
  RotateCcw,
  Search,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import { useCart } from "@/state/CartContext";
import { useOrdersQuery, useCancelOrderMutation } from "@/store/api";
import { errorMessage } from "@/utils/session";

import {
  AddressDisplay,
  EASE,
  EmptyState,
  InfoCard,
  Modal,
  SelectBox,
  StatusBadge,
  SummaryRow,
  TabHeader,
  closeBtnClass,
  formatCurrency,
  formatDate,
  getBundleId,
  getOrderNumber,
  getOrderStatus,
  getProductImage,
  getProductPublicId,
} from "./shared";

export default function OrdersTab() {
  const { add, addBundleToCart } = useCart();

  const {
    data: ordersData,
    isLoading: ordersLoading,
    error: ordersError,
    refetch: refetchOrders,
  } = useOrdersQuery();

  const [cancelOrderMutation, { isLoading: cancelling }] = useCancelOrderMutation();

  const orders = useMemo(() => {
    const rawOrders = Array.isArray(ordersData?.orders) ? ordersData.orders : [];

    return rawOrders.map((order) => ({
      ...order,
      total: order.total ?? order.totalPrice ?? order.amount ?? 0,
      createdAt: order.createdAt || order.created_at,
      itemCount: Array.isArray(order.items) ? order.items.length : order.itemCount || 0,
    }));
  }, [ordersData]);

  const loading = ordersLoading;

  const error = ordersError?.data?.error || ordersError?.data?.message || ordersError?.error || "";

  const [query, setQuery] = useState("");

  const [statusFilter, setStatusFilter] = useState("all");

  const [sortDir, setSortDir] = useState("desc");

  const [refreshing, setRefreshing] = useState(false);

  const [modalOrder, setModalOrder] = useState(null);

  const [cancelOrder, setCancelOrder] = useState(null);

  const filteredOrders = useMemo(() => {
    let list = [...orders];

    const search = query.trim().toLowerCase();

    if (search) {
      list = list.filter((order) => {
        const number = String(order.orderNumber || order._id || order.id || "").toLowerCase();

        const email = String(order.email || "").toLowerCase();

        const items =
          Array.isArray(order.items) &&
          order.items.some((item) =>
            String(item.title || item.productName || "")
              .toLowerCase()
              .includes(search)
          );

        return number.includes(search) || email.includes(search) || items;
      });
    }

    if (statusFilter !== "all") {
      list = list.filter((order) => getOrderStatus(order) === statusFilter);
    }

    list.sort((a, b) => {
      const first = new Date(a.createdAt).getTime() || 0;

      const second = new Date(b.createdAt).getTime() || 0;

      return sortDir === "desc" ? second - first : first - second;
    });

    return list;
  }, [orders, query, statusFilter, sortDir]);

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      await refetchOrders();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelOrder) return;

    try {
      const result = await cancelOrderMutation(cancelOrder._id || cancelOrder.id).unwrap();

      toast.success(result?.message || "Order cancelled successfully");

      setCancelOrder(null);
      setModalOrder(null);
      await refetchOrders();
    } catch (err) {
      toast.error(errorMessage(err, "Unable to cancel order"));
    }
  };

  const handleReorder = async (order) => {
    try {
      if (!Array.isArray(order?.items)) {
        return;
      }

      let added = 0;

      for (const item of order.items) {
        const publicId = getProductPublicId(item);

        const bundleId = getBundleId(item);

        if (bundleId && item.bundle) {
          const ok = await addBundleToCart(item.bundle, item.selectedSizes || item.sizes || {});

          if (ok !== false) added += 1;
        } else if (publicId) {
          const ok = await add(publicId, item.variant ?? item.size);

          if (ok) added += 1;
        }
      }

      // Order lines only keep internal ids, so some items can't be re-added.
      if (added > 0) {
        toast.success("Items added to cart");
      } else {
        toast.error("These items can't be re-added automatically. Please add them from the shop.");
      }
    } catch (err) {
      toast.error(errorMessage(err, "Unable to reorder"));
    }
  };

  const canCancel = (order) => ["pending", "confirmed"].includes(getOrderStatus(order));

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((item) => (
          <div key={item} className="ed-panel-line animate-pulse p-5">
            <div className="flex gap-5">
              <div className="h-28 w-24 bg-[var(--ed-sand)]" />

              <div className="flex-1 space-y-4">
                <div className="h-5 w-1/3 bg-[var(--ed-sand)]" />
                <div className="h-4 w-1/4 bg-[var(--ed-sand)]" />
                <div className="h-4 w-1/2 bg-[var(--ed-sand)]" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div>
      <TabHeader eyebrow="Account" title="Orders & Returns" description="Track your purchases and manage your orders.">
        <span className="ed-panel flex h-11 items-center px-5 text-[12px] font-bold uppercase">
          {orders.length} {orders.length === 1 ? "order" : "orders"}
        </span>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="ed-btn-line h-11 gap-2 px-5"
        >
          <RefreshCcw size={15} className={refreshing ? "animate-spin" : ""} />
          Refresh
        </button>
      </TabHeader>

      {/* CONTROLS */}

      <div className="mb-6 grid gap-3 lg:grid-cols-[1fr_auto_auto]">
        {/* The storefront resets input borders globally, so the box is drawn by the wrapper. */}
        <div className="ed-field flex h-12 items-center pl-4">
          <Search size={17} className="ed-muted shrink-0" />

          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search orders, products..."
            aria-label="Search orders"
            className="h-full w-full min-w-0"
          />
        </div>

        <SelectBox value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} label="Filter by status">
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="processing">Processing</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="fulfilled">Fulfilled</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </SelectBox>

        <SelectBox value={sortDir} onChange={(event) => setSortDir(event.target.value)} label="Sort orders">
          <option value="desc">Newest first</option>
          <option value="asc">Oldest first</option>
        </SelectBox>
      </div>

      {error && (
        <div role="alert" className="mb-6 flex items-center gap-3 border border-[#C42A1F]/40 p-4 text-[12px] font-bold text-[#C42A1F]">
          <AlertTriangle size={17} />
          {error}
        </div>
      )}

      {!filteredOrders.length ? (
        <EmptyState
          icon={<Package size={25} />}
          title={query || statusFilter !== "all" ? "No matching orders" : "No orders yet"}
          description={
            query || statusFilter !== "all"
              ? "Try changing your search or filter."
              : "Your completed purchases will appear here."
          }
        />
      ) : (
        <div className="space-y-4">
          <AnimatePresence initial={false}>
            {filteredOrders.map((order, index) => {
              const firstItem = order.items?.[0];

              const image = getProductImage(firstItem);

              const publicId = getProductPublicId(firstItem);

              const bundleId = getBundleId(firstItem);

              const productUrl = publicId ? `/product/${publicId}` : bundleId ? `/bundle/${bundleId}` : null;

              const thumb = image ? (
                <img
                  src={image}
                  alt={firstItem?.title || "Product"}
                  loading="lazy"
                  className="ed-tint h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105"
                />
              ) : (
                <div className="ed-muted flex h-full items-center justify-center text-[11px]">No image</div>
              );

              return (
                <motion.article
                  layout
                  key={order._id || order.id}
                  initial={{ opacity: 0, y: 32 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.7, ease: EASE, delay: Math.min(index, 5) * 0.05 }}
                  className="group ed-panel-line overflow-hidden transition-colors hover:border-[var(--ed-brown)]"
                >
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-col gap-6 xl:flex-row xl:items-center">
                      {/* IMAGE + INFO */}

                      <div className="flex min-w-0 flex-1 gap-4 sm:gap-5">
                        {productUrl ? (
                          <Link
                            to={productUrl}
                            className="ed-cut-tr block h-28 w-24 shrink-0 overflow-hidden bg-[var(--ed-tan)] sm:h-32 sm:w-28"
                          >
                            {thumb}
                          </Link>
                        ) : (
                          <div className="ed-cut-tr h-28 w-24 shrink-0 overflow-hidden bg-[var(--ed-tan)] sm:h-32 sm:w-28">
                            {thumb}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                            <button
                              type="button"
                              onClick={() => setModalOrder(order)}
                              className="ed-display text-xl text-[var(--ed-brown)] transition-colors hover:text-[var(--ed-orange)]"
                            >
                              #{String(getOrderNumber(order)).slice(-14)}
                            </button>

                            <StatusBadge status={getOrderStatus(order)} />
                          </div>

                          <p className="ed-muted mt-2 flex items-center gap-2 text-[11px] font-bold uppercase">
                            <CalendarDays size={14} />
                            {formatDate(order.createdAt)}
                          </p>

                          {firstItem?.title && (
                            <p className="mt-3 line-clamp-2 text-[13px] font-bold text-[var(--ed-brown)]">{firstItem.title}</p>
                          )}

                          <div className="mt-3 flex flex-wrap gap-2">
                            <span className="ed-panel px-3 py-1 text-[11px] font-bold">
                              {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                            </span>

                            <span className="ed-panel px-3 py-1 text-[11px] font-bold">
                              Payment: {order.paymentStatus || "Paid"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* TOTAL */}

                      <div className="flex items-end justify-between gap-4 ed-hair border-t pt-5 xl:w-[270px] xl:flex-col xl:items-end xl:border-0 xl:pt-0">
                        <div className="xl:text-right">
                          <p className="ed-eyebrow ed-muted">Total</p>

                          <p className="ed-display mt-1 text-[28px] text-[var(--ed-brown)]">
                            {formatCurrency(order.total)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setModalOrder(order)}
                          className="ed-btn h-11 gap-2 px-6"
                        >
                          View
                          <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* ORDER MODAL */}

      {modalOrder && (
        <OrderModal
          order={modalOrder}
          onClose={() => setModalOrder(null)}
          onReorder={() => handleReorder(modalOrder)}
          onCancel={() => setCancelOrder(modalOrder)}
          canCancel={canCancel(modalOrder)}
        />
      )}

      {/* CANCEL MODAL */}

      {cancelOrder && (
        <Modal onClose={() => !cancelling && setCancelOrder(null)} className="max-w-md">
          <div className="p-7 sm:p-8">
            <div className="flex h-12 w-12 items-center justify-center border border-[#C42A1F]/40 text-[#C42A1F]">
              <AlertTriangle size={22} />
            </div>

            <h3 className="ed-display mt-5 text-[clamp(32px,4vw,44px)]">Cancel order?</h3>

            <p className="ed-muted mt-3 text-[12px] leading-[1.7]">
              Are you sure you want to cancel order #{getOrderNumber(cancelOrder)}? This action cannot be undone.
            </p>

            <div className="mt-7 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setCancelOrder(null)}
                className="ed-btn-line px-4"
              >
                Keep order
              </button>

              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancel}
                className="ed-btn-dark px-4"
              >
                {cancelling ? "Cancelling..." : "Cancel order"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* =====================================================
   ORDER MODAL
===================================================== */

function OrderModal({ order, onClose, onReorder, onCancel, canCancel }) {
  const status = getOrderStatus(order);

  return (
    <Modal onClose={onClose} className="max-w-6xl">
      <div className="ed-hair sticky top-0 z-10 flex items-center justify-between gap-4 border-b bg-[color-mix(in_srgb,var(--ed-cream)_95%,transparent)] px-5 py-5 backdrop-blur sm:px-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 className="ed-display truncate text-2xl sm:text-3xl">
              Order #{getOrderNumber(order)}
            </h3>

            <StatusBadge status={status} />
          </div>

          <p className="ed-muted mt-2 text-[11px]">{formatDate(order.createdAt)}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={closeBtnClass}
        >
          <X size={17} />
        </button>
      </div>

      <div className="grid gap-6 p-5 sm:p-8 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* SIDEBAR */}

        <div className="space-y-4">
          <InfoCard icon={<CreditCard size={17} />} title="Payment">
            <p className="text-[13px] font-bold text-[var(--ed-brown)]">
              {order.paymentMethod ? String(order.paymentMethod).toUpperCase() : "—"}
            </p>

            <p className="ed-muted mt-1 text-[11px]">Status: {order.paymentStatus || "Paid"}</p>
          </InfoCard>

          <InfoCard icon={<Truck size={17} />} title="Delivery address">
            <AddressDisplay address={order.shippingAddress} />
          </InfoCard>

          <InfoCard icon={<ShoppingBag size={17} />} title="Order summary">
            <div className="space-y-3 text-[12px]">
              <SummaryRow label="Subtotal" value={formatCurrency(order.subtotal ?? order.total ?? order.amount)} />

              <SummaryRow label="Shipping" value={order.shippingFee ? formatCurrency(order.shippingFee) : "Free"} />

              {Number(order.discountAmount ?? order.couponDiscount) > 0 && (
                <SummaryRow
                  label="Discount"
                  value={`-${formatCurrency(order.discountAmount ?? order.couponDiscount)}`}
                />
              )}

              <div className="ed-hair border-t pt-3">
                <SummaryRow label="Total" value={formatCurrency(order.total)} strong />
              </div>
            </div>
          </InfoCard>
        </div>

        {/* MAIN */}

        <div className="min-w-0 space-y-6">
          {/* PROGRESS */}

          <InfoCard icon={<Truck size={17} />} title="Order progress">
            {Array.isArray(order.statusHistory) && order.statusHistory.length ? (
              <div className="space-y-5">
                {order.statusHistory.map((item, index) => (
                  <div key={item._id || item.id || index} className="flex gap-4">
                    <div className="relative flex flex-col items-center">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--ed-orange)] text-white">
                        <Check size={13} />
                      </div>

                      {index < order.statusHistory.length - 1 && (
                        <div className="absolute top-7 h-8 w-px bg-[color-mix(in_srgb,var(--ed-brown)_30%,transparent)]" />
                      )}
                    </div>

                    <div className="min-w-0 pb-2">
                      <p className="text-[13px] font-bold capitalize text-[var(--ed-brown)]">{item.status}</p>

                      <p className="ed-muted mt-1 text-[11px]">{formatDate(item.updatedAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="ed-panel ed-muted p-4 text-[12px]">No status history available.</div>
            )}
          </InfoCard>

          {/* ITEMS */}

          <InfoCard icon={<Package size={17} />} title={`Items (${order.itemCount ?? order.items?.length ?? 0})`}>
            <div className="space-y-3">
              {Array.isArray(order.items) && order.items.length ? (
                order.items.map((item, index) => {
                  const image = getProductImage(item);

                  return (
                    <div
                      key={item._id || item.id || `${getProductPublicId(item)}-${index}`}
                      className="ed-hair flex gap-4 border p-4"
                    >
                      <div className="ed-cut-tr h-24 w-20 shrink-0 overflow-hidden bg-[var(--ed-tan)]">
                        {image ? (
                          <img src={image} alt={item.title || "Product"} className="ed-tint h-full w-full object-cover" />
                        ) : (
                          <div className="ed-muted flex h-full items-center justify-center text-[11px]">
                            No image
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                          <p className="text-[13px] font-bold text-[var(--ed-brown)]">{item.title || "Item"}</p>

                          <p className="ed-display text-lg text-[var(--ed-brown)]">{formatCurrency(item.price)}</p>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {(item.variant ?? item.size) && (
                            <span className="ed-panel px-3 py-1 text-[11px] font-bold">
                              Variant: {item.variant ?? item.size}
                            </span>
                          )}

                          <span className="ed-panel px-3 py-1 text-[11px] font-bold">
                            Qty: {item.quantity || 1}
                          </span>

                          {item.sku && (
                            <span className="ed-panel px-3 py-1 text-[11px] font-bold">
                              SKU: {item.sku}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="ed-muted text-[12px]">No items found.</p>
              )}
            </div>
          </InfoCard>

          {/* ACTIONS */}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onReorder}
              className="ed-btn gap-2 px-7"
            >
              <RotateCcw size={16} />
              Reorder
            </button>

            {canCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="ed-btn-line gap-2 !border-[#C42A1F]/50 px-7 !text-[#C42A1F] hover:!bg-[#C42A1F] hover:!text-white"
              >
                <X size={16} />
                Cancel order
              </button>
            )}

            <a
              href={`mailto:support@yourdomain.com?subject=${encodeURIComponent(`Order ${getOrderNumber(order)}`)}`}
              className="ed-btn-line gap-2 px-7"
            >
              <Mail size={16} />
              Contact support
            </a>
          </div>
        </div>
      </div>
    </Modal>
  );
}
