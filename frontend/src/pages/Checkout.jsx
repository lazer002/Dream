import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/CustomCheckbox.jsx";
import { useCart } from "@/state/CartContext";
import api from "@/utils/config";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { BrandSpinner } from "@/components/BrandLoader";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  ShieldCheck,
  Truck,
  Lock,
  CreditCard,
  MapPin,
  Check,
  Tag,
  Mail,
  User,
  Phone,
  Home,
  PackageCheck,
} from "lucide-react";
import { SplitHeading } from "@/components/home/Reveal";
import { getDeliveryDate } from "@/utils/public";
import { useAuth } from "@/state/AuthContext.jsx";
import { loadRazorpay } from "@/utils/loader.js";
import { errorMessage } from "@/utils/session";

export default function CheckoutPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { items, clearCart, codFee } = useCart();

  const [contactEmail, setContactEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [address, setAddress] = useState("");
  const [apartment, setApartment] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zip, setZip] = useState("");
  const [country, setCountry] = useState("India");
  const [shippingMethod, setShippingMethod] = useState("free");
  const [phone, setPhone] = useState("");
  const [subscribeNews, setSubscribeNews] = useState(false);
  const [saveInfo, setSaveInfo] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [loading, setLoading] = useState(false);
  const [discountCode, setDiscountCode] = useState("");
  const [discountValue, setDiscountValue] = useState(0);
  const [discountError, setDiscountError] = useState("");
  const [discountSuccess, setDiscountSuccess] = useState("");
  const [loadingDiscount, setLoadingDiscount] = useState(false);
  const [appliedCode, setAppliedCode] = useState("");
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [openBundles, setOpenBundles] = useState({});
  const [errors, setErrors] = useState({});

  const addresses = user?.addresses || [];
  const [addressMode, setAddressMode] = useState(
    addresses.length > 0 ? "saved" : "new"
  );

  const defaultAddress =
    addresses.find((a) => a.isDefault) || addresses[0];

  const toggleBundle = (key) => {
    setOpenBundles((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  useEffect(() => {
    if (addresses.length) {
      setSelectedAddress(defaultAddress);
    }
  }, [user]);

  useEffect(() => {
    if (addressMode === "saved" && selectedAddress) {
      const fullName = selectedAddress.name || "";
      const [first, ...rest] = fullName.split(" ");

      setFirstName(first || "");
      setLastName(rest.join(" ") || "");
      setPhone(selectedAddress.phone || "");
      setAddress(selectedAddress.address || "");
      setCity(selectedAddress.city || "");
      setState(selectedAddress.state || "");
      setZip(selectedAddress.zip || "");
      setCountry("India");
    }
  }, [selectedAddress, addressMode]);

  const subtotal = items.reduce((sum, i) => {
    return (
      sum +
      (i.bundle?.price ||
        i.product?.price ||
        i.customBundle?.price ||
        0) *
        i.quantity
    );
  }, 0);

  const shippingFee = 0;
  // Cash on delivery adds the fee the server announces (GET /cart); online payment does not.
  const codCharge = paymentMethod === "cod" ? codFee || 0 : 0;
  const finalTotal = Math.max(
    0,
    subtotal - discountValue + shippingFee + codCharge
  );

  // Discount code: the server checks it and works out the amount
  // (POST /coupons/validate). /orders/create recalculates it again.
  const discountRequest = useRef(0);

  const clearDiscount = (message = "") => {
    discountRequest.current += 1;
    setAppliedCode("");
    setDiscountValue(0);
    setDiscountSuccess("");
    setDiscountError(message);
  };

  const validateDiscount = async (code, { silent = false } = {}) => {
    const clean = String(code || "").trim().toUpperCase();
    if (!clean) return;

    const requestId = ++discountRequest.current;

    if (!silent) setLoadingDiscount(true);
    setDiscountError("");

    try {
      const res = await api.post("/coupons/validate", {
        code: clean,
        subtotal,
        email: contactEmail.trim() || undefined,
      });

      if (requestId !== discountRequest.current) return;

      if (res.data?.valid) {
        const amount = Math.max(0, Number(res.data.discount ?? res.data.amount) || 0);
        const applied = res.data.code || clean;

        setAppliedCode(applied);
        setDiscountCode(applied);
        setDiscountValue(amount);
        setDiscountSuccess(`Code "${applied}" applied. You save ₹${amount.toFixed(2)}`);
        if (!silent) toast.success("Discount applied");
      } else {
        clearDiscount(res.data?.error || "This code isn't valid");
      }
    } catch (err) {
      if (requestId !== discountRequest.current) return;

      const message = errorMessage(err, "Could not check this code. Please try again.");
      clearDiscount(message);
      if (!silent) toast.error(message);
    } finally {
      if (!silent) setLoadingDiscount(false);
    }
  };

  const applyDiscount = () => validateDiscount(discountCode);

  const removeDiscount = () => {
    clearDiscount();
    setDiscountCode("");
  };

  // Bag changed after a code was applied: check it again so the shown
  // discount matches what the server will charge.
  useEffect(() => {
    if (appliedCode) validateDiscount(appliedCode, { silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  useEffect(() => {
    if (!saveInfo) return;

    localStorage.setItem(
      "checkoutInfo",
      JSON.stringify({
        contactEmail,
        firstName,
        lastName,
        address,
        apartment,
        city,
        state,
        zip,
        country,
        phone,
      })
    );
  }, [
    saveInfo,
    contactEmail,
    firstName,
    lastName,
    address,
    apartment,
    city,
    state,
    zip,
    country,
    phone,
  ]);

  useEffect(() => {
    const saved = localStorage.getItem("checkoutInfo");

    if (!saved) return;

    try {
      const data = JSON.parse(saved);

      setContactEmail(data.contactEmail || "");
      setFirstName(data.firstName || "");
      setLastName(data.lastName || "");
      setAddress(data.address || "");
      setApartment(data.apartment || "");
      setCity(data.city || "");
      setState(data.state || "");
      setZip(data.zip || "");
      setCountry(data.country || "India");
      setPhone(data.phone || "");
      setSaveInfo(true);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const saveAddressIfNeeded = async () => {
    if (!user || !saveInfo || addressMode !== "new") return;

    try {
      await api.post("/address", {
        name: `${firstName} ${lastName}`,
        address,
        city,
        state,
        zip,
        country,
        phone,
      });
    } catch {
      // Saving the address is optional; the order is already placed.
    }
  };

  // One item list for BOTH payment methods. The server works out every price;
  // we only say what is in the cart (product / size / quantity).
  const buildOrderItems = () =>
    items
      .map((i) => {
        const bundleProducts = (i.bundleProducts || []).map((bp) => ({
          productId: bp.publicId,
          variant: bp.size || "",
          quantity: 1,
        }));

        if (i.customBundle || i.isCustomBundle === true) {
          const bundle = i.customBundle || i.bundle;

          return {
            customBundle: true,
            title: bundle?.title || "My Custom Look",
            quantity: Number(i.quantity) || 1,
            bundleProducts,
          };
        }

        if (i.bundle?.publicId) {
          return {
            bundleId: i.bundle.publicId,
            quantity: Number(i.quantity) || 1,
            bundleProducts,
          };
        }

        if (i.product) {
          return {
            productId: i.product.publicId,
            quantity: Number(i.quantity) || 1,
            variant: i.size || "",
          };
        }

        return null;
      })
      .filter(Boolean);

  const buildOrderData = (method) => ({
    items: buildOrderItems(),
    paymentMethod: method,
    shippingMethod,
    contactEmail,
    subscribeNews,
    source: "web",
    ...(appliedCode ? { discountCode: appliedCode } : {}),
    shippingAddress: {
      firstName,
      lastName,
      address,
      apartment,
      city,
      state,
      zip,
      country,
      phone,
    },
  });

  // A real lock (state updates are async, so two fast clicks both got past
  // `if (loading)` and placed two orders).
  const placingRef = useRef(false);

  // Retrying an online payment reuses the same order instead of creating a
  // new pending order every time, as long as the cart hasn't changed.
  const pendingOnlineOrder = useRef(null);

  const cartKey = () =>
    JSON.stringify([
      appliedCode,
      items.map((i) => [i._id, i.quantity, i.size, (i.bundleProducts || []).map((b) => b.size)]),
    ]);

  // Extras after an order: must never turn a placed order into an "error".
  const afterOrderPlaced = () => {
    if (subscribeNews && contactEmail) {
      api.post("/newsletter", { email: contactEmail }).catch(() => {});
    }

    saveAddressIfNeeded().catch(() => {});
  };

  const showOrderError = (err) => {
    const data = err?.response?.data;

    if (data?.code === "COUPON_INVALID") {
      // The server no longer accepts the code: drop it so the total is right.
      clearDiscount(data.error || "This code can't be used");
      toast.error(data.error || "This discount code can't be used. It has been removed.");
      return;
    }

    if (data?.code === "OUT_OF_STOCK") {
      toast.error(data.error || "An item in your bag just sold out. Please update your bag.");
      return;
    }

    toast.error(errorMessage(err, "Could not place your order. Please try again."));
  };

  const handlePayment = async () => {
    if (placingRef.current) return;

    placingRef.current = true;
    setLoading(true);

    try {
      const isLoaded = await loadRazorpay();

      if (!isLoaded) {
        toast.error("Payment failed to load. Check your connection.");
        return;
      }

      const key = cartKey();
      let data =
        pendingOnlineOrder.current?.key === key ? pendingOnlineOrder.current.data : null;

      if (!data) {
        const response = await api.post("/orders/create", buildOrderData("razorpay"));

        data = response.data;

        if (!data?.razorpayOrderId) {
          toast.error("Order creation failed");
          return;
        }

        pendingOnlineOrder.current = { key, data };
      }

      const options = {
        key: import.meta.env.VITE_PUBLIC_RAZORPAY_KEY,
        currency: data.currency,
        order_id: data.razorpayOrderId,

        handler: async (res) => {
          setProcessingPayment(true);

          // Razorpay has taken the money. Whatever happens with the check
          // below, the order is confirmed by the payment webhook, so never
          // leave the customer on checkout (they might pay twice).
          try {
            await api.post("/orders/payment-success", {
              orderId: data.orderId,
              razorpay_payment_id: res.razorpay_payment_id,
              razorpay_order_id: res.razorpay_order_id,
              razorpay_signature: res.razorpay_signature,
            });
          } catch {
            // Thank-you page keeps checking the order status.
          }

          pendingOnlineOrder.current = null;
          afterOrderPlaced();

          try {
            if (typeof clearCart === "function") await clearCart();
          } catch {
            // ignore
          }

          setProcessingPayment(false);
          navigate("/thankyou/" + data.publicOrderId);
        },

        modal: {
          ondismiss: function () {
            toast.error("Payment cancelled");
          },
        },

        prefill: {
          name: `${firstName} ${lastName}`,
          email: contactEmail,
          contact: phone,
        },

        theme: {
          color: "#111111",
        },
      };

      const rzp = new window.Razorpay(options);

      rzp.on("payment.failed", function () {
        toast.error("Payment failed. Try again.");
      });

      rzp.open();
    } catch (err) {
      showOrderError(err);
    } finally {
      placingRef.current = false;
      setLoading(false);
    }
  };

  const handleCODOrder = async () => {
    if (placingRef.current) return;

    placingRef.current = true;
    setLoading(true);

    try {
      const response = await api.post("/orders/create", buildOrderData("cod"));
      const data = response.data;

      if (!data?.success) {
        toast.error(data?.error || "Failed to create order. Please try again.");
        return;
      }

      toast.success(`Order placed successfully! Order: ${data.orderNumber}`);

      afterOrderPlaced();

      try {
        if (typeof clearCart === "function") await clearCart();
      } catch {
        // Order is placed; a stale bag is not an error for the customer.
      }

      navigate("/thankyou/" + data.publicOrderId);
    } catch (err) {
      showOrderError(err);
    } finally {
      placingRef.current = false;
      setLoading(false);
    }
  };

  const handlePlaceOrder = () => {
    if (!validateForm()) return;

    paymentMethod === "razorpay"
      ? handlePayment()
      : handleCODOrder();
  };

  const validateForm = () => {
    const newErrors = {};

    const emailRegex =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!contactEmail.trim()) {
      newErrors.contactEmail =
        "Email is required";
    } else if (!emailRegex.test(contactEmail)) {
      newErrors.contactEmail =
        "Enter a valid email";
    }

    if (addressMode === "new") {
      if (!firstName.trim()) {
        newErrors.firstName =
          "First name is required";
      }

      if (!lastName.trim()) {
        newErrors.lastName =
          "Last name is required";
      }

      if (!phone.trim()) {
        newErrors.phone =
          "Phone number is required";
      } else if (!/^[6-9]\d{9}$/.test(phone)) {
        newErrors.phone =
          "Enter a valid 10 digit mobile number";
      }

      if (!address.trim()) {
        newErrors.address =
          "Address is required";
      }

      if (!city.trim()) {
        newErrors.city =
          "City is required";
      }

      if (!state.trim()) {
        newErrors.state =
          "State is required";
      }

      if (!zip.trim()) {
        newErrors.zip =
          "PIN code is required";
      } else if (!/^\d{6}$/.test(zip)) {
        newErrors.zip =
          "Enter a valid PIN code";
      }
    }

    if (!items.length) {
      toast.error("Your cart is empty");
      return false;
    }

    // Saved addresses must still have everything the courier needs.
    if (addressMode === "saved") {
      if (!selectedAddress) {
        newErrors.address = "Please choose a delivery address";
      } else if (!firstName.trim() || !address.trim() || !city.trim() || !phone.trim()) {
        newErrors.address = "This saved address is incomplete. Please edit it or add a new one.";
      }
    }

    if (items.some((i) => Number(i.quantity) > 10)) {
      newErrors.items = "You can order at most 10 of each item";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      toast.error(
        Object.values(newErrors)[0]
      );
      return false;
    }

    return true;
  };

  const renderInput = (value, setValue, placeholder, field, Icon) => (
    <div>
      <div
        className={`ed-field group flex items-center gap-3 px-4 ${
          errors[field] ? "!border-[#C42A1F]" : "hover:border-[var(--ed-brown)]"
        }`}
      >
        <Icon
          className={`h-4 w-4 shrink-0 ${
            errors[field] ? "text-[#C42A1F]" : "ed-muted group-focus-within:text-[var(--ed-orange)]"
          }`}
        />

        <Input
          aria-label={placeholder}
          aria-invalid={!!errors[field]}
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);

            setErrors((prev) => ({
              ...prev,
              [field]: "",
            }));
          }}
          className="ed-mono h-14 w-full border-none bg-transparent px-0 text-[13px] shadow-none focus-visible:ring-0"
        />
      </div>

      {errors[field] && (
        <p role="alert" className="ed-mono mt-1.5 px-1 text-[11px] font-bold text-[#C42A1F]">
          {errors[field]}
        </p>
      )}
    </div>
  );

  if (!items.length) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-[1500px] flex-col justify-center px-5 py-16 text-[var(--ed-brown)] md:px-10">
        <p className="ed-eyebrow ed-muted mb-5">[ Checkout ]</p>
        <SplitHeading
          lines={["Your bag", "is empty"]}
          className="ed-display text-[clamp(52px,11vw,170px)] text-[var(--ed-brown)]"
        />
        <motion.p {...rise(3)} className="ed-mono ed-muted mt-6 max-w-md text-[13px] leading-[1.7]">
          Add something you love before continuing to checkout.
        </motion.p>
        <motion.div {...rise(4)} className="mt-9">
          <button
            onClick={() => navigate("/products")}
            className="ed-btn h-14 px-9"
          >
            Continue shopping
          </button>
        </motion.div>
      </section>
    );
  }

  const placeLabel = paymentMethod === "razorpay" ? "Pay securely" : "Place order";

  return (
    <div className="pb-28 text-[var(--ed-brown)] lg:pb-0">
      <div className="mx-auto max-w-[1500px] px-5 pb-16 pt-8 md:px-10 md:pt-12">
        <header className="ed-hair mb-10 flex flex-col justify-between gap-6 border-b pb-8 sm:flex-row sm:items-end md:mb-14">
          <div>
            <p className="ed-eyebrow ed-muted mb-4 flex items-center gap-2">
              <Lock className="h-3.5 w-3.5" />
              Secure checkout
            </p>
            <SplitHeading
              as="h1"
              lines={["Almost yours"]}
              className="ed-display text-[clamp(40px,7vw,104px)] text-[var(--ed-brown)]"
            />
          </div>

          <motion.ol {...rise(2)} className="ed-mono flex items-center gap-2 text-[11px] font-bold uppercase">
            <li className="ed-muted flex items-center gap-2">
              <Check className="h-3.5 w-3.5" /> Bag
            </li>
            <li className="ed-hair h-px w-6 border-t" />
            <li className="bg-[var(--ed-orange)] px-3.5 py-2 text-white">Details &amp; payment</li>
            <li className="ed-hair h-px w-6 border-t" />
            <li className="ed-muted">Done</li>
          </motion.ol>
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,1fr)_440px] xl:gap-16">
          <main className="space-y-6">
            {/* 01 CONTACT */}
            <Section n="01" title="Contact" hint="We’ll use this to send your order updates." index={0}>
              <div className="space-y-4">
                {renderInput(contactEmail, setContactEmail, "Email address", "contactEmail", Mail)}

                <label className="ed-panel ed-mono flex cursor-pointer items-center gap-3 px-4 py-3.5 text-[12px] leading-[1.7] transition hover:bg-[var(--ed-tan)]">
                  <Checkbox id="news" checked={subscribeNews} onChange={(checked) => setSubscribeNews(checked)} />
                  <span>Email me with news, offers and new arrivals</span>
                </label>
              </div>
            </Section>

            {/* 02 DELIVERY */}
            <Section n="02" title="Delivery address" hint="Where should we deliver your order?" index={1}>
              {addresses.length > 0 && (
                <div className="ed-panel relative mb-5 grid grid-cols-2 p-1">
                  {[
                    ["saved", "Saved address"],
                    ["new", "New address"],
                  ].map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setAddressMode(mode)}
                      className={`ed-mono relative px-4 py-3 text-[12px] font-bold uppercase transition-colors ${
                        addressMode === mode ? "text-white" : "ed-muted hover:text-[var(--ed-brown)]"
                      }`}
                    >
                      {addressMode === mode && (
                        <motion.span
                          layoutId="addr-mode"
                          className="absolute inset-0 bg-[var(--ed-orange)]"
                          transition={{ duration: 0.4, ease: EASE }}
                        />
                      )}
                      <span className="relative">{label}</span>
                    </button>
                  ))}
                </div>
              )}

              {addressMode === "saved" && addresses.length > 0 && (
                <div className="space-y-3">
                  {addresses.map((addr) => {
                    const selected = selectedAddress?._id === addr._id;

                    return (
                      <button
                        type="button"
                        key={addr._id}
                        onClick={() => setSelectedAddress(addr)}
                        aria-pressed={selected}
                        className={`w-full border p-4 text-left transition sm:p-5 ${
                          selected
                            ? "border-[var(--ed-orange)] bg-[var(--ed-sand)] shadow-[inset_0_0_0_1px_var(--ed-orange)]"
                            : "border-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)] hover:border-[var(--ed-brown)]"
                        }`}
                      >
                        <div className="flex gap-4">
                          <div
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              selected
                                ? "border-[var(--ed-orange)] bg-[var(--ed-orange)] text-white"
                                : "border-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)]"
                            }`}
                          >
                            {selected && <Check className="h-3 w-3" />}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="ed-display text-[18px]">{addr.name}</p>
                              {addr.isDefault && (
                                <span className="ed-mono bg-[var(--ed-brown)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--ed-cream)]">
                                  Default
                                </span>
                              )}
                            </div>
                            <p className="ed-mono ed-muted mt-2 text-[12px] leading-[1.7]">{addr.address}</p>
                            <p className="ed-mono ed-muted text-[12px] leading-[1.7]">
                              {addr.city}, {addr.state} - {addr.zip}
                            </p>
                            <p className="ed-mono ed-muted mt-1 text-[12px]">{addr.phone}</p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {errors.address && (
                    <p role="alert" className="ed-mono px-1 text-[11px] font-bold text-[#C42A1F]">
                      {errors.address}
                    </p>
                  )}
                </div>
              )}

              {addressMode === "new" && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {renderInput(firstName, setFirstName, "First name", "firstName", User)}
                    {renderInput(lastName, setLastName, "Last name", "lastName", User)}
                  </div>

                  {renderInput(address, setAddress, "Street address", "address", Home)}
                  {renderInput(apartment, setApartment, "Apartment, suite, etc. (optional)", "apartment", Home)}

                  <div className="grid gap-4 sm:grid-cols-2">
                    {renderInput(city, setCity, "City", "city", MapPin)}
                    {renderInput(state, setState, "State", "state", MapPin)}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {renderInput(zip, setZip, "PIN code", "zip", MapPin)}
                    {renderInput(country, setCountry, "Country", "country", MapPin)}
                  </div>

                  {renderInput(phone, setPhone, "10 digit mobile number", "phone", Phone)}

                  <label className="ed-panel ed-mono flex cursor-pointer items-center gap-3 px-4 py-3.5 text-[12px] leading-[1.7] transition hover:bg-[var(--ed-tan)]">
                    <Checkbox
                      id="save"
                      checked={saveInfo}
                      onChange={(checked) => {
                        setSaveInfo(Boolean(checked));

                        if (!checked) {
                          localStorage.removeItem("checkoutInfo");
                        }
                      }}
                    />
                    <span>Save this information for next time</span>
                  </label>
                </div>
              )}
            </Section>

            {/* SHIPPING */}
            <Section n="03" title="Shipping" hint="Fast, reliable delivery to your address." index={2}>
              <div className="flex items-center justify-between gap-4 border border-[var(--ed-orange)] bg-[var(--ed-sand)] p-4 sm:p-5">
                <div className="flex items-center gap-4">
                  <span className="flex h-12 w-12 items-center justify-center bg-[var(--ed-cream)] text-[var(--ed-orange)]">
                    <Truck className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="ed-display text-[18px]">Standard delivery</p>
                    <p className="ed-mono ed-muted mt-1 text-[11px] uppercase">Estimated arrival: {getDeliveryDate()}</p>
                  </div>
                </div>
                <span className="ed-mono bg-[var(--ed-orange)] px-3.5 py-1.5 text-[11px] font-bold uppercase text-white">
                  Free
                </span>
              </div>
            </Section>

            {/* PAYMENT */}
            <Section n="04" title="Payment" hint="Choose how you’d like to pay." index={3}>
              <RadioGroup value={paymentMethod} onValueChange={setPaymentMethod} className="grid gap-3">
                {[
                  {
                    value: "cod",
                    title: "Cash on delivery",
                    hint: "Pay when your order arrives",
                    Icon: PackageCheck,
                    tags: [],
                  },
                  {
                    value: "razorpay",
                    title: "Online payment",
                    hint: "UPI, cards, net banking & wallets",
                    Icon: CreditCard,
                    tags: ["UPI", "Card"],
                  },
                ].map(({ value, title, hint, Icon, tags }) => {
                  const selected = paymentMethod === value;

                  return (
                    <label
                      key={value}
                      htmlFor={value}
                      className={`flex cursor-pointer items-center gap-4 border p-4 transition sm:p-5 ${
                        selected
                          ? "border-[var(--ed-orange)] bg-[var(--ed-sand)] shadow-[inset_0_0_0_1px_var(--ed-orange)]"
                          : "border-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)] hover:border-[var(--ed-brown)]"
                      }`}
                    >
                      <RadioGroupItem
                        value={value}
                        id={value}
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--ed-brown)] data-[state=checked]:border-[var(--ed-orange)]"
                      />

                      <span className={`flex h-12 w-12 shrink-0 items-center justify-center ${selected ? "bg-[var(--ed-orange)] text-white" : "bg-[var(--ed-sand)]"}`}>
                        <Icon className="h-5 w-5" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="ed-display text-[18px]">{title}</p>
                        <p className="ed-mono ed-muted mt-1 text-[11px] uppercase">{hint}</p>
                      </div>

                      {tags.length > 0 && (
                        <div className="hidden items-center gap-1.5 sm:flex">
                          {tags.map((t) => (
                            <span
                              key={t}
                              className="ed-mono ed-panel px-2 py-1 text-[10px] font-bold uppercase"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      )}

                      {selected && <Check className="h-5 w-5 shrink-0 text-[var(--ed-orange)]" />}
                    </label>
                  );
                })}
              </RadioGroup>
            </Section>
          </main>

          {/* SUMMARY */}
          <aside className="lg:self-stretch">
            <motion.div
              {...rise(2)}
              className="ed-cut-p-tr overflow-hidden bg-[var(--ed-brown)] text-[var(--ed-cream)] lg:sticky lg:top-[112px] lg:flex lg:max-h-[calc(100svh-132px)] lg:flex-col"
            >
              <div className="flex min-h-0 flex-1 flex-col p-6 md:p-8">
                <div className="flex shrink-0 items-center justify-between">
                  <p className="ed-eyebrow text-[var(--ed-tan)]">[ Order summary ]</p>
                  <p className="ed-mono text-[11px] uppercase text-[var(--ed-tan)]">
                    {items.length} {items.length === 1 ? "item" : "items"}
                  </p>
                </div>

                <div className="mt-6 max-h-[340px] min-h-[96px] space-y-5 overflow-y-auto pr-1 lg:max-h-none lg:flex-1" data-lenis-prevent>
                  {items.map((item) => {
                    const isBundle = !!item.bundle || !!item.customBundle;

                    // the cart line's own id is unique; a bundle has no _id of its own (that was an undefined key)
                    const key =
                      item._id ??
                      (item.bundle
                        ? item.bundle.publicId
                        : item.customBundle
                          ? item.customBundle.title
                          : `${item.product?._id}-${item.size || "default"}`);

                    const imageSrc = isBundle
                      ? item.mainImage || item.bundle?.mainImage || item.bundle?.images?.[0] || "/placeholder.jpg"
                      : item.product?.images?.[0] || "/placeholder.jpg";

                    const title = item.bundle
                      ? item.bundle.title
                      : item.customBundle
                        ? item.customBundle.title
                        : item.product?.title;

                    const quantity = item.quantity;

                    const price = item.bundle
                      ? item.bundle.price
                      : item.customBundle
                        ? item.customBundle.price
                        : item.product?.price || 0;

                    return (
                      <div key={key}>
                        <div className="flex gap-3">
                          <div className="relative shrink-0">
                            <img
                              src={imageSrc || "/placeholder.jpg"}
                              alt={title}
                              className="h-24 w-[72px] bg-[var(--ed-tan)] object-cover"
                            />
                            <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ed-orange)] px-1 text-[10px] font-bold text-white">
                              {quantity}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="ed-display line-clamp-2 text-[16px] leading-[1.1]">{title}</p>

                            {!isBundle && item.size && (
                              <span className="ed-mono mt-1.5 inline-flex bg-[color-mix(in_srgb,var(--ed-cream)_12%,transparent)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--ed-tan)]">
                                Size {item.size}
                              </span>
                            )}
                            {isBundle && (
                              <span className="ed-mono mt-1.5 inline-flex bg-[color-mix(in_srgb,var(--ed-cream)_12%,transparent)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--ed-tan)]">
                                Bundle
                              </span>
                            )}
                          </div>

                          <p className="ed-mono shrink-0 whitespace-nowrap pl-1 text-[12px] font-bold">{inr2(quantity * price)}</p>
                        </div>

                        {isBundle && item.bundleProducts?.length > 0 && (
                          <div className="mt-3">
                            <button
                              type="button"
                              onClick={() => toggleBundle(key)}
                              aria-expanded={!!openBundles[key]}
                              className="ed-mono flex items-center gap-1.5 text-[11px] font-bold uppercase text-[var(--ed-tan)] transition hover:text-[var(--ed-orange)]"
                            >
                              {openBundles[key] ? "Hide items" : "View included items"}
                              <ChevronDown className={`h-3.5 w-3.5 transition ${openBundles[key] ? "rotate-180" : ""}`} />
                            </button>

                            <AnimatePresence initial={false}>
                              {openBundles[key] && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.35, ease: EASE }}
                                  className="overflow-hidden"
                                >
                                  <div className="ml-2 mt-3 space-y-3 border-l border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pl-4">
                                    {item.bundleProducts.map((bp, i) => (
                                      <div key={bp.publicId || i} className="flex items-center gap-3">
                                        <img
                                          src={bp.image || "/placeholder.jpg"}
                                          alt={bp.title}
                                          className="h-12 w-12 shrink-0 bg-[var(--ed-tan)] object-cover"
                                        />
                                        <div className="min-w-0">
                                          <p className="ed-mono line-clamp-1 text-[11px] font-bold">{bp.title}</p>
                                          {bp.size && <p className="ed-mono mt-0.5 text-[10px] text-[var(--ed-tan)]">Size {bp.size}</p>}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* DISCOUNT CODE */}
                <div className="mt-7 shrink-0 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-6">
                  <label htmlFor="discount" className="ed-eyebrow mb-2.5 flex items-center gap-2">
                    <Tag className="h-4 w-4 text-[var(--ed-orange)]" />
                    Discount code
                  </label>

                  <div className="flex gap-2">
                    {/* The storefront resets input borders globally, so the box is drawn by the wrapper. */}
                    <div className="flex h-12 min-w-0 flex-1 items-center border border-[color-mix(in_srgb,var(--ed-cream)_35%,transparent)] pl-3 transition focus-within:border-[var(--ed-orange)]">
                      <input
                        id="discount"
                        type="text"
                        placeholder="Enter code"
                        className="ed-mono h-full w-full min-w-0 text-[13px] uppercase text-[var(--ed-cream)] outline-none placeholder:normal-case placeholder:text-[var(--ed-tan)]"
                        value={discountCode}
                        onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={applyDiscount}
                      disabled={loadingDiscount || !discountCode.trim()}
                      className="ed-btn h-12 min-w-[84px] px-5"
                    >
                      {loadingDiscount ? <BrandSpinner size={18} /> : "Apply"}
                    </button>
                  </div>

                  {discountError && (
                    <p role="alert" className="ed-mono mt-2.5 text-[11px] font-bold text-[#FF8A80]">
                      {discountError}
                    </p>
                  )}

                  {appliedCode && discountSuccess && (
                    <div className="ed-mono mt-2.5 flex items-center gap-2 text-[11px] font-bold text-[var(--ed-cream)]">
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0 flex-1">{discountSuccess}</span>
                      <button
                        type="button"
                        onClick={removeDiscount}
                        className="shrink-0 font-bold text-[var(--ed-tan)] underline underline-offset-2 hover:text-[var(--ed-orange)]"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>

                {/* TOTALS */}
                <div className="ed-mono mt-6 shrink-0 space-y-3 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-6 text-[12px] uppercase">
                  <div className="flex justify-between">
                    <span className="text-[var(--ed-tan)]">Subtotal</span>
                    <span className="font-bold">{inr2(subtotal)}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-[var(--ed-tan)]">Shipping</span>
                    <span className="font-bold">Free</span>
                  </div>

                  {codCharge > 0 && (
                    <div className="flex justify-between">
                      <span className="text-[var(--ed-tan)]">Cash on delivery fee</span>
                      <span className="font-bold">{inr2(codCharge)}</span>
                    </div>
                  )}

                  {discountValue > 0 && (
                    <div className="flex justify-between">
                      <span className="text-[var(--ed-tan)]">Discount{appliedCode ? ` (${appliedCode})` : ""}</span>
                      <span className="font-bold">-{inr2(discountValue)}</span>
                    </div>
                  )}

                  <div className="border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-5">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="ed-eyebrow text-[var(--ed-tan)]">Total</p>
                        <p className="mt-1 text-[11px] normal-case text-[var(--ed-tan)]">Inclusive of all taxes</p>
                      </div>
                      <p className="ed-display text-[44px] text-[var(--ed-cream)]">
                        {inr2(finalTotal)}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  onClick={handlePlaceOrder}
                  disabled={loading}
                  className="ed-btn group mt-7 h-14 w-full shrink-0 hover:!bg-[var(--ed-cream)] hover:!text-[var(--ed-brown)] disabled:!cursor-wait disabled:!opacity-70"
                >
                  {loading ? (
                    <>
                      <BrandSpinner size={20} />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      {placeLabel}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </>
                  )}
                </button>

                <p className="ed-mono mt-4 flex shrink-0 items-center justify-center gap-2 text-[11px] uppercase text-[var(--ed-tan)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Secure &amp; encrypted checkout
                </p>
              </div>
            </motion.div>
          </aside>
        </div>
      </div>

      {/* PHONE: place-order bar */}
      <div className="ed-hair fixed inset-x-0 bottom-0 z-[9000] border-t bg-[color-mix(in_srgb,var(--ed-cream)_95%,transparent)] px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-[600px] items-center gap-4">
          <div className="min-w-0">
            <p className="ed-eyebrow ed-muted">Total</p>
            <p className="ed-display text-2xl leading-tight">{inr2(finalTotal)}</p>
          </div>
          <button
            onClick={handlePlaceOrder}
            disabled={loading}
            className="ed-btn flex-1 gap-2 disabled:!cursor-wait disabled:!opacity-70"
          >
            {loading ? <BrandSpinner size={18} /> : <Lock className="h-4 w-4" />}
            {loading ? "Processing..." : placeLabel}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {processingPayment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-[color-mix(in_srgb,var(--ed-cream)_88%,transparent)] px-5 backdrop-blur-md"
          >
            <div role="alert" className="ed-cut-p-tr w-full max-w-sm bg-[var(--ed-brown)] p-8 text-center text-[var(--ed-cream)]">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--ed-orange)] text-white">
                <BrandSpinner size={26} />
              </div>
              <h3 className="ed-display mt-5 text-3xl">Processing payment</h3>
              <p className="ed-mono mt-3 text-[12px] leading-[1.7] text-[var(--ed-tan)]">
                Please don’t close or refresh this page while we confirm your payment.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------------------------------------------------------- */

const EASE = [0.16, 1, 0.3, 1];

const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});

const inr2 = (v) =>
  `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Section({ n, title, hint, index = 0, children }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.8, ease: EASE, delay: index === 0 ? 0.1 : 0 }}
      className="ed-panel-line p-5 sm:p-8"
    >
      <div className="mb-6 flex items-start gap-4">
        <span className="ed-display text-[44px] leading-none text-[var(--ed-orange)]">{n}</span>
        <div className="pt-1">
          <h2 className="ed-display text-[28px] sm:text-[32px]">{title}</h2>
          <p className="ed-mono ed-muted mt-2 text-[11px] uppercase leading-[1.7]">{hint}</p>
        </div>
      </div>
      {children}
    </motion.section>
  );
}
