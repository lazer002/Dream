// Profile > Saved Addresses (+ the add / edit dialog). Same logic and validation as before; editorial markup.

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, MapPin, MapPinned, Pencil, Phone, Plus, RefreshCcw, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";

import {
  useAddressesQuery,
  useAddAddressMutation,
  useUpdateAddressMutation,
  useDeleteAddressMutation,
} from "@/store/api";
import { errorMessage } from "@/utils/session";

import { EASE, EmptyState, Input, Modal, PHONE_PATTERN, TabHeader, TextArea, closeBtnClass } from "./shared";

export default function AddressesTab() {
  const {
    data: addressData,
    isLoading: addressesLoading,
    isFetching: addressesFetching,
  } = useAddressesQuery();

  const addresses = Array.isArray(addressData?.addresses) ? addressData.addresses : [];

  const [addAddress, { isLoading: isAddingAddress }] = useAddAddressMutation();

  const [updateAddress, { isLoading: isUpdatingAddress }] = useUpdateAddressMutation();

  const [deleteAddress, { isLoading: isDeletingAddress }] = useDeleteAddressMutation();

  const loading = addressesLoading || addressesFetching;

  const [defaultingId, setDefaultingId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);

  const [editing, setEditing] = useState(null);

  const saving = isAddingAddress || isUpdatingAddress;

  const [deletingIdState, setDeletingIdState] = useState(null);
  const deletingId = isDeletingAddress ? deletingIdState : null;

  const handleSave = async (payload) => {
    // Errors are shown inside the modal (AddressModal catches them).
    if (editing?._id) {
      await updateAddress({
        id: editing._id,
        ...payload,
      }).unwrap();
    } else {
      await addAddress(payload).unwrap();
    }

    setModalOpen(false);
    setEditing(null);

    toast.success(editing ? "Address updated" : "Address added");
  };

  const handleDelete = async (address) => {
    if (address.isDefault) {
      toast.error("Default address cannot be deleted");
      return;
    }

    try {
      setDeletingIdState(address._id);
      await deleteAddress(address._id).unwrap();

      toast.success("Address deleted");
    } catch (err) {
      toast.error(errorMessage(err, "Failed to delete address"));
    } finally {
      setDeletingIdState(null);
    }
  };

  const handleDefault = async (address) => {
    try {
      setDefaultingId(address._id);

      await updateAddress({
        id: address._id,
        isDefault: true,
      }).unwrap();

      toast.success("Default address updated");
    } catch (err) {
      toast.error(errorMessage(err, "Failed to update default address"));
    } finally {
      setDefaultingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2].map((item) => (
          <div key={item} className="h-40 animate-pulse bg-[var(--ed-sand)]" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <TabHeader eyebrow="Delivery" title="Saved Addresses" description="Manage your delivery addresses.">
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="ed-btn h-11 gap-2 px-6"
        >
          <Plus size={16} />
          Add address
        </button>
      </TabHeader>

      {!addresses.length ? (
        <EmptyState
          icon={<MapPinned size={26} />}
          title="No saved addresses"
          description="Add an address to make checkout faster."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="ed-btn px-8"
            >
              Add address
            </button>
          }
        />
      ) : (
        <div className="grid gap-4">
          <AnimatePresence initial={false}>
            {addresses.map((address, index) => (
              <motion.article
                layout
                key={address._id}
                initial={{ opacity: 0, y: 32 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -40 }}
                transition={{ duration: 0.7, ease: EASE, delay: Math.min(index, 5) * 0.05 }}
                className={`ed-cut-tr relative p-5 transition-colors sm:p-6 ${
                  address.isDefault
                    ? "ed-panel border border-[var(--ed-brown)]"
                    : "ed-panel-line hover:border-[var(--ed-brown)]"
                }`}
              >
                <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                  <div className="flex min-w-0 gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-brown)] text-[var(--ed-cream)]">
                      <MapPin size={18} />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="ed-display text-xl text-[var(--ed-brown)]">
                          {address.name || "Address"}
                        </h3>

                        {address.isDefault && (
                          <span className="inline-flex items-center gap-1 bg-[var(--ed-orange)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.04em] text-white">
                            <Check size={11} />
                            Default
                          </span>
                        )}
                      </div>

                      <div className="ed-mono ed-muted mt-3 space-y-1 text-[12px] leading-[1.7]">
                        <p>{address.address}</p>

                        <p>
                          {address.city}, {address.state} — {address.zip}
                        </p>

                        {address.phone && (
                          <p className="flex items-center gap-2">
                            <Phone size={13} />
                            {address.phone}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 lg:justify-end">
                    {!address.isDefault && (
                      <button
                        type="button"
                        disabled={defaultingId === address._id}
                        onClick={() => handleDefault(address)}
                        className="ed-btn-line h-10 gap-2 px-4 text-[11px]"
                      >
                        {defaultingId === address._id ? (
                          <RefreshCcw size={13} className="animate-spin" />
                        ) : (
                          <Check size={13} />
                        )}
                        Set default
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditing(address);
                        setModalOpen(true);
                      }}
                      className="ed-btn-line h-10 gap-2 px-4 text-[11px]"
                    >
                      <Pencil size={13} />
                      Edit
                    </button>

                    {!address.isDefault && (
                      <button
                        type="button"
                        disabled={deletingId === address._id}
                        onClick={() => handleDelete(address)}
                        className="ed-btn-line h-10 gap-2 !border-[#C42A1F]/50 px-4 text-[11px] !text-[#C42A1F] hover:!bg-[#C42A1F] hover:!text-white"
                      >
                        {deletingId === address._id ? (
                          <RefreshCcw size={13} className="animate-spin" />
                        ) : (
                          <Trash2 size={13} />
                        )}
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      )}

      {modalOpen && (
        <AddressModal
          initial={editing}
          saving={saving}
          onClose={() => {
            if (saving) return;

            setModalOpen(false);
            setEditing(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

/* =====================================================
   ADDRESS MODAL
===================================================== */

function AddressModal({ initial, saving, onClose, onSave }) {
  const [form, setForm] = useState({
    name: initial?.name || "",
    phone: initial?.phone || "",
    address: initial?.address || "",
    city: initial?.city || "",
    state: initial?.state || "",
    zip: initial?.zip || "",
    isDefault: Boolean(initial?.isDefault),
  });

  const [error, setError] = useState("");

  const update = (field) => (event) => {
    setForm((current) => ({
      ...current,
      [field]: event.target.value,
    }));
  };

  const submit = async () => {
    const name = form.name.trim();

    const phone = form.phone.trim();

    const address = form.address.trim();

    const city = form.city.trim();

    const state = form.state.trim();

    const zip = form.zip.trim();

    if (!name || !phone || !address || !city || !state || !zip) {
      setError("Please complete all required fields.");
      return;
    }

    if (!PHONE_PATTERN.test(phone)) {
      setError("Enter a valid phone number.");
      return;
    }

    if (!/^[0-9]{6}$/.test(zip)) {
      setError("Enter a valid 6-digit PIN code.");
      return;
    }

    try {
      setError("");

      await onSave({
        name,
        phone,
        address,
        city,
        state,
        zip,
        isDefault: form.isDefault,
      });
    } catch (err) {
      setError(errorMessage(err, "Failed to save address."));
    }
  };

  return (
    <Modal onClose={onClose} className="max-w-xl">
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between">
          <div>
            <p className="ed-eyebrow text-[var(--ed-orange)]">[ DELIVERY ]</p>

            <h3 className="ed-display mt-2 text-[clamp(30px,4vw,44px)]">
              {initial ? "Edit address" : "Add address"}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className={closeBtnClass}
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-7 space-y-5">
          <Input label="Full name" value={form.name} onChange={update("name")} placeholder="Enter full name" />

          <Input
            label="Phone number"
            value={form.phone}
            onChange={update("phone")}
            placeholder="10-digit mobile number"
            inputMode="numeric"
            maxLength={10}
          />

          <TextArea
            label="Street address"
            value={form.address}
            onChange={update("address")}
            rows={3}
            placeholder="House number, street, area"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="City" value={form.city} onChange={update("city")} placeholder="City" />

            <Input label="State" value={form.state} onChange={update("state")} placeholder="State" />
          </div>

          <Input
            label="PIN code"
            value={form.zip}
            onChange={update("zip")}
            placeholder="6-digit PIN"
            inputMode="numeric"
            maxLength={6}
          />

          <label className="ed-panel flex cursor-pointer items-center gap-3 p-4">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  isDefault: event.target.checked,
                }))
              }
              className="h-4 w-4 accent-[var(--ed-brown)]"
            />

            <div>
              <p className="text-[12px] font-bold">Make this my default address</p>

              <p className="ed-muted mt-0.5 text-[11px]">Use this address automatically at checkout.</p>
            </div>
          </label>

          {error && (
            <div role="alert" className="border border-[#C42A1F]/40 p-3 text-[12px] font-bold text-[#C42A1F]">
              {error}
            </div>
          )}
        </div>

        <div className="mt-7 flex gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="ed-btn-line flex-1"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={submit}
            className="ed-btn flex-1"
          >
            {saving ? "Saving..." : initial ? "Update address" : "Save address"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
