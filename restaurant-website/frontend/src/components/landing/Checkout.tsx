// src/components/landing/Checkout.tsx
import { motion } from "motion/react";
import {
  CreditCard, Truck, MapPin, ChevronRight,
  CheckCircle, AlertCircle, ArrowLeft,
  Clock, Store, Phone, User, Mail, Home,
  Map, FileText, Users, Building, Image as ImageIcon
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { useWebsiteTheme } from "@/components/ThemeProvider";
import { useTrackingSettings } from "@/hooks/useTrackingSettings";
import {
  fetchPublicPaymentGateways,
  fetchPublicBranches,
  fetchPublicShippingMethods,
  fetchCheckoutQuote,
  validatePublicCoupon,
  getCheckoutSessionKey,
  upsertAbandonedCart,
  expandCartItemsForApi,
  type PublicPaymentGateway,
  type PublicBranch,
  type PublicShippingMethod,
} from "@/lib/api";
import { getStoredDeliveryLocation } from "@/lib/branchSelection";
import { formatAmount } from "@/lib/formatters";

type CartItem = {
  id: string;
  productId?: string;
  name: string;
  desc: string;
  price: number;
  currency: string;
  quantity: number;
  src: string;
  addons?: string[];
  includedItems?: string[];
  selectedAddons?: Array<{ id: string; name: string; price: number }>;
  selectedMeals?: Array<{ id: string; name: string; price: number }>;
  specialInstructions?: string;
  offerBundle?: {
    offerId: string;
    offerTitle: string;
    lines: Array<{
      productId: string;
      name: string;
      price: number;
      qty: number;
      role: "buy" | "get";
    }>;
  };
};

type CheckoutPageProps = {
  items: CartItem[];
  onConfirm: (orderData: OrderData) => void | Promise<void>;
  isSubmitting?: boolean;
  submitError?: string | null;
};

type OrderData = {
  title: string;
  fullName: string;
  mobileNumber: string;
  alternateMobile?: string;
  deliveryAddress: string;
  nearestLandmark?: string;
  emailAddress: string;
  deliveryInstructions?: string;
  deliveryType: "delivery" | "pickup";
  branch?: string;
  branchId?: string;
  shippingMethodId?: string;
  deliveryAreaId?: string;
  deliveryAreaName?: string;
  paymentMethod: string;
  items: CartItem[];
  total: number;
  couponCode?: string;
};

const DETAILS_KEY = "checkout-details";

function phoneInput(value: string) {
  return value.replace(/[^0-9+() -]/g, "");
}

function nameInput(value: string) {
  return value.replace(/\p{N}/gu, "");
}

function loadSavedDetails(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(DETAILS_KEY) || "{}");
  } catch {
    return {};
  }
}

export function CheckoutPage({ items, onConfirm, isSubmitting = false, submitError = null }: CheckoutPageProps) {
  const navigate = useNavigate();
  const { logoUrl: logo } = useWebsiteTheme();
  const { data: settings } = useTrackingSettings();
  const restaurantName = settings?.restaurantName?.trim() || "Restaurant";
  const storedLocation = typeof window !== "undefined" ? getStoredDeliveryLocation() : null;
  const [step, setStep] = useState(1);
  const [mobileTab, setMobileTab] = useState<"details" | "summary">("details");
  const [deliveryType, setDeliveryType] = useState<"delivery" | "pickup">(
    storedLocation?.type === "pickup" ? "pickup" : "delivery"
  );
  const [branchId, setBranchId] = useState(storedLocation?.branchId || "");
  const [deliveryAreaId, setDeliveryAreaId] = useState(storedLocation?.areaId || "");
  const [deliveryAreaName, setDeliveryAreaName] = useState(storedLocation?.areaName || "");
  const [branches, setBranches] = useState<PublicBranch[]>([]);
  const [shippingMethods, setShippingMethods] = useState<PublicShippingMethod[]>([]);
  const [shippingMethodId, setShippingMethodId] = useState("");
  const [paymentGateways, setPaymentGateways] = useState<PublicPaymentGateway[]>([]);
  const [paymentLoading, setPaymentLoading] = useState(true);
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [taxExclusive, setTaxExclusive] = useState(0);
  const [taxInclusive, setTaxInclusive] = useState(0);
  const [quotedSubtotal, setQuotedSubtotal] = useState<number | null>(null);
  const [offerDiscount, setOfferDiscount] = useState(0);
  const [appliedOfferTitle, setAppliedOfferTitle] = useState("");
  const [appliedOfferDetail, setAppliedOfferDetail] = useState("");
  const [shippingFee, setShippingFee] = useState(0);
  const [freeDeliveryMessage, setFreeDeliveryMessage] = useState("");
  const [quotedTotal, setQuotedTotal] = useState<number | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [quoteError, setQuoteError] = useState("");
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponMsg, setCouponMsg] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [coversFullSubtotal, setCoversFullSubtotal] = useState(false);

  // Customer Details
  const [saved] = useState(loadSavedDetails);
  const [title, setTitle] = useState(saved.title || "Mr.");
  const [fullName, setFullName] = useState(nameInput(saved.fullName || ""));
  const [mobileNumber, setMobileNumber] = useState(phoneInput(saved.mobileNumber || ""));
  const [alternateMobile, setAlternateMobile] = useState(phoneInput(saved.alternateMobile || ""));
  const [deliveryAddress, setDeliveryAddress] = useState(saved.deliveryAddress || "");
  const [nearestLandmark, setNearestLandmark] = useState(saved.nearestLandmark || "");
  const [emailAddress, setEmailAddress] = useState(saved.emailAddress || "");
  const [deliveryInstructions, setDeliveryInstructions] = useState(saved.deliveryInstructions || "");

  useEffect(() => {
    localStorage.setItem(
      DETAILS_KEY,
      JSON.stringify({ title, fullName, mobileNumber, alternateMobile, deliveryAddress, nearestLandmark, emailAddress, deliveryInstructions }),
    );
  }, [title, fullName, mobileNumber, alternateMobile, deliveryAddress, nearestLandmark, emailAddress, deliveryInstructions]);

  useEffect(() => {
    const syncLocation = () => {
      const stored = getStoredDeliveryLocation();
      if (!stored) return;
      if (stored.type) setDeliveryType(stored.type === "pickup" ? "pickup" : "delivery");
      if (stored.branchId) setBranchId(stored.branchId);
      setDeliveryAreaId(stored.areaId || "");
      setDeliveryAreaName(stored.areaName || "");
    };
    syncLocation();
    window.addEventListener("branch-selected", syncLocation);
    return () => window.removeEventListener("branch-selected", syncLocation);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setPaymentLoading(true);
      try {
        const [gateways, branchList, shipList] = await Promise.all([
          fetchPublicPaymentGateways(),
          fetchPublicBranches(),
          fetchPublicShippingMethods(),
        ]);
        if (!active) return;
        setPaymentGateways(gateways);
        setBranches(branchList);
        setShippingMethods(shipList);
        if (gateways.length > 0) {
          setPaymentMethodId(gateways[0].id);
          setPaymentMethod(gateways[0].name);
        }
        setBranchId((current) =>
          current && branchList.some((b) => b.id === current)
            ? current
            : branchList.find((b) => b.isPrimary)?.id || branchList[0]?.id || "",
        );
        const deliveryMethod = shipList.find((m) => !/pickup/i.test(m.name)) || shipList[0];
        if (deliveryMethod) setShippingMethodId(deliveryMethod.id);
      } catch {
        if (!active) return;
        setPaymentGateways([]);
        setBranches([]);
        setShippingMethods([]);
      } finally {
        if (active) setPaymentLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const selectedBranch = branches.find((b) => b.id === branchId);
  const orderingBranch = useMemo(() => {
    if (selectedBranch) return selectedBranch;
    return branches.find((b) => b.isPrimary) || branches[0] || null;
  }, [selectedBranch, branches]);
  const quoteBranchId = branchId || orderingBranch?.id || null;

  useEffect(() => {
    let active = true;
    (async () => {
      if (!items.length) {
        setTaxExclusive(0);
        setTaxInclusive(0);
        setQuotedSubtotal(null);
        setOfferDiscount(0);
        setAppliedOfferTitle("");
        setAppliedOfferDetail("");
        setShippingFee(0);
        setFreeDeliveryMessage("");
        setQuotedTotal(null);
        setCouponDiscount(0);
        setCoversFullSubtotal(false);
        setQuoteLoading(false);
        setQuoteError("");
        return;
      }
      setQuoteLoading(true);
      setQuoteError("");
      setQuotedTotal(null);
      try {
        const quote = await fetchCheckoutQuote(expandCartItemsForApi(items), appliedCoupon || null, {
          deliveryType,
          branchId: quoteBranchId,
          shippingMethodId: deliveryType === "delivery" ? shippingMethodId : null,
          deliveryAreaId: deliveryType === "delivery" ? deliveryAreaId || null : null,
        });
        if (!active) return;
        setTaxExclusive(quote.taxExclusive);
        setTaxInclusive(quote.taxInclusive);
        setQuotedSubtotal(quote.subtotal);
        setOfferDiscount(quote.offerDiscount || 0);
        setAppliedOfferTitle(quote.appliedOffer?.title || "");
        if (quote.appliedOffer?.type === "bogo") {
          const buy = (quote.appliedOffer.buyProducts || []).map((p) => p.name).join(", ");
          const get = (quote.appliedOffer.getProducts || []).map((p) => p.name).join(", ");
          setAppliedOfferDetail(
            buy && get
              ? `Buy ${quote.appliedOffer.buyQty || 1}× ${buy} → Get ${quote.appliedOffer.getQty || 1}× ${get} free`
              : "",
          );
        } else {
          setAppliedOfferDetail(quote.freeDeliveryMessage || "");
        }
        setShippingFee(quote.shippingFee || 0);
        setFreeDeliveryMessage(quote.freeDeliveryMessage || "");
        setQuotedTotal(quote.total);
        setCouponDiscount(quote.couponDiscount);
        setCoversFullSubtotal(Boolean(quote.coversFullSubtotal));
        if (appliedCoupon && quote.couponDiscount <= 0) {
          setCouponMsg("Coupon could not be applied to this cart");
        } else if (appliedCoupon && quote.couponDiscount > 0) {
          setCouponMsg(
            quote.coversFullSubtotal
              ? "100% off items — delivery fee still applies"
              : "Coupon applied to items (not delivery)",
          );
        }
      } catch (err) {
        if (!active) return;
        console.error("Unable to calculate checkout quote", err);
        setQuoteError("Unable to calculate your order total. Please try again.");
        setTaxExclusive(0);
        setTaxInclusive(0);
        setQuotedSubtotal(null);
        setOfferDiscount(0);
        setAppliedOfferTitle("");
        setAppliedOfferDetail("");
        setShippingFee(0);
        setQuotedTotal(null);
        setCoversFullSubtotal(false);
        if (appliedCoupon) {
          setCouponDiscount(0);
          setCouponMsg(err instanceof Error ? err.message : "Invalid coupon");
          setAppliedCoupon("");
        }
      } finally {
        if (active) setQuoteLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [items, appliedCoupon, deliveryType, shippingMethodId, deliveryAreaId, quoteBranchId, quoteAttempt]);
  const restaurantClosed = Boolean(orderingBranch && orderingBranch.isOpen === false);
  const closedNotice =
    orderingBranch?.closedMessage ||
    "Restaurant is closed right now. Your details are saved — we will contact you when we open again.";

  const [closedLeadSaved, setClosedLeadSaved] = useState(false);
  const [savingClosedLead, setSavingClosedLead] = useState(false);

  const buildAbandonedPayload = (extraDetails: Record<string, unknown> = {}) => {
    const name = fullName.trim();
    const email = emailAddress.trim();
    const phone = mobileNumber.trim();
    if (!items.length) return null;
    if (!name && !email && !phone) return null;

    const cartItems = items.map((item) => ({
      productId: item.productId || item.id,
      name: item.name,
      qty: item.quantity,
      price: item.price,
    }));
    const value = cartItems.reduce((s, i) => s + i.qty * i.price, 0);
    const resolvedBranchId =
      branchId || orderingBranch?.id || branches.find((b) => b.isPrimary)?.id || branches[0]?.id;

    return {
      sessionKey: getCheckoutSessionKey(),
      customerName: name ? `${title} ${name}`.trim() : undefined,
      email,
      phone,
      address: deliveryType === "pickup" ? "" : deliveryAddress.trim(),
      landmark: deliveryType === "pickup" ? "" : nearestLandmark.trim(),
      deliveryType,
      branchId: resolvedBranchId,
      items: cartItems,
      value,
      details: {
        title,
        alternateMobile: alternateMobile.trim() || null,
        deliveryInstructions: deliveryInstructions.trim() || null,
        branch:
          branches.find((b) => b.id === resolvedBranchId)?.name ||
          orderingBranch?.name ||
          null,
        paymentMethod: paymentMethod || null,
        couponCode: appliedCoupon || null,
        ...extraDetails,
      },
    };
  };

  const persistAbandonedLead = async (extraDetails: Record<string, unknown> = {}) => {
    const payload = buildAbandonedPayload(extraDetails);
    if (!payload) return null;
    try {
      return await upsertAbandonedCart(payload);
    } catch {
      return null;
    }
  };

  const saveClosedShiftLead = async () => {
    setSavingClosedLead(true);
    try {
      const saved = await persistAbandonedLead({
        reason: "restaurant_closed",
        shiftClosed: true,
        closedMessage: closedNotice,
        hours: orderingBranch?.hours || null,
        opensAt: orderingBranch?.opensAt || null,
        closesAt: orderingBranch?.closesAt || null,
        savedAt: new Date().toISOString(),
      });
      setClosedLeadSaved(Boolean(saved));
      return Boolean(saved);
    } finally {
      setSavingClosedLead(false);
    }
  };

  // Persist essential checkout details for abandoned-cart recovery
  useEffect(() => {
    const timer = window.setTimeout(() => {
      persistAbandonedLead().catch(() => {});
    }, 800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    items,
    title,
    fullName,
    emailAddress,
    mobileNumber,
    alternateMobile,
    deliveryAddress,
    nearestLandmark,
    deliveryType,
    branchId,
    deliveryInstructions,
    paymentMethod,
    appliedCoupon,
    branches,
  ]);

  const selectPayment = (gw: PublicPaymentGateway) => {
    setPaymentMethodId(gw.id);
    setPaymentMethod(gw.name);
  };

  const cartSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const subtotal = quotedSubtotal != null ? quotedSubtotal : cartSubtotal;
  const deliveryFee = deliveryType === "pickup" ? 0 : shippingFee;
  const tax = taxExclusive;
  const total =
    quotedTotal != null
      ? quotedTotal
      : Math.max(0, subtotal - offerDiscount - couponDiscount) + deliveryFee + tax;

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) {
      setCouponMsg("Enter a coupon code");
      return;
    }
    if (!/^COUPON\d{4}$/.test(code)) {
      setCouponMsg("Coupon code must be COUPON followed by 4 digits (for example, COUPON8716)");
      return;
    }
    setCouponBusy(true);
    setCouponMsg("");
    try {
      const result = await validatePublicCoupon(code, subtotal);
      if (!result.valid) {
        setAppliedCoupon("");
        setCouponDiscount(0);
        setCouponMsg(result.message || "Invalid coupon");
        return;
      }
      setAppliedCoupon(code);
      setCouponCode(code);
      setCouponMsg(result.message || "Coupon applied");
    } catch (err) {
      setAppliedCoupon("");
      setCouponDiscount(0);
      setCouponMsg(err instanceof Error ? err.message : "Failed to validate coupon");
    } finally {
      setCouponBusy(false);
    }
  };

  const clearCoupon = () => {
    setAppliedCoupon("");
    setCouponCode("");
    setCouponDiscount(0);
    setCoversFullSubtotal(false);
    setCouponMsg("");
  };

  const goToReview = async () => {
    if (restaurantClosed) {
      await saveClosedShiftLead();
    }
    setStep(3);
  };

  const handleConfirm = async () => {
    if (quoteLoading || quoteError || quotedTotal === null) return;
    if (restaurantClosed) {
      await saveClosedShiftLead();
      return;
    }
    await onConfirm({
      title,
      fullName,
      mobileNumber,
      alternateMobile,
      deliveryAddress,
      nearestLandmark,
      emailAddress,
      deliveryInstructions,
      deliveryType,
      branch: selectedBranch?.name || orderingBranch?.name,
      branchId: branchId || orderingBranch?.id || undefined,
      shippingMethodId: deliveryType === "delivery" ? shippingMethodId : undefined,
      deliveryAreaId: deliveryType === "delivery" ? deliveryAreaId || undefined : undefined,
      deliveryAreaName: deliveryType === "delivery" ? deliveryAreaName || undefined : undefined,
      paymentMethod,
      items,
      total,
      couponCode: appliedCoupon || undefined,
    });
  };

  const handleBack = () => {
    navigate({ to: "/" });
  };

  const isStep1Valid = () => {
    return fullName.trim() !== "" &&
           /\d/.test(mobileNumber) &&
           (!alternateMobile.trim() || /\d/.test(alternateMobile)) &&
           (deliveryType === "pickup" || deliveryAddress.trim() !== "") &&
           emailAddress.trim() !== "" &&
           (deliveryType === "pickup" ? branchId !== "" : true);
  };

  return (
    <div className="min-h-screen bg-background theme-section-pad">
      <div className="mx-auto max-w-5xl px-3 sm:px-6 lg:px-8">
        {/* Header with Logo */}
        <div className="flex items-center justify-between gap-2 mb-6 sm:mb-8">
          <button
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Back to Menu</span>
            <span className="sm:hidden">Back</span>
          </button>

          <div className="flex items-center gap-3 min-w-0">
            <img
              src={logo}
              alt={restaurantName}
              className="h-12 sm:h-16 md:h-20 w-auto max-w-[120px] sm:max-w-[160px] md:max-w-[200px] object-contain"
            />
          </div>

          <div className="w-10 sm:w-20 shrink-0" />
        </div>

        {/* Steps Progress */}
        <div className="flex items-center justify-center gap-1 sm:gap-2 mb-6 sm:mb-8">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center">
              <div
                className={`h-8 w-8 sm:h-10 sm:w-10 rounded-full flex items-center justify-center text-xs sm:text-sm font-medium transition-colors ${
                  s === step
                    ? "bg-gradient-primary text-primary-foreground shadow-glow"
                    : s < step
                    ? "bg-primary/20 text-primary"
                    : "bg-surface text-muted-foreground"
                }`}
              >
                {s < step ? <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5" /> : s}
              </div>
              {s < 3 && (
                <div
                  className={`h-0.5 w-6 sm:w-12 transition-colors ${
                    s < step ? "bg-primary" : "bg-border"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-full border border-border bg-surface p-1 lg:hidden" role="tablist">
          {(["details", "summary"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={mobileTab === tab}
              onClick={() => setMobileTab(tab)}
              className={`rounded-full px-3 py-2.5 text-xs sm:text-sm font-medium transition-colors truncate ${
                mobileTab === tab ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {tab === "details" ? "Details" : "Order Summary"}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Main Content */}
          <div className={`lg:order-1 lg:col-span-2 space-y-6 ${mobileTab === "details" ? "" : "hidden lg:block"}`}>
            {/* Step 1: Customer Details */}
            {step === 1 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-card rounded-3xl border border-border p-4 sm:p-6 shadow-elegant"
              >
                <h3 className="text-base sm:text-lg font-semibold mb-4 flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary shrink-0" />
                  Customer Details
                </h3>

                <div className="space-y-4">
                  {/* Title and Full Name */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-sm font-semibold block mb-2">Title</label>
                      <select
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="theme-field w-full px-4 py-3 border focus:outline-none transition-colors text-sm"
                      >
                        <option value="Mr.">Mr.</option>
                        <option value="Ms.">Miss.</option>
                        <option value="Mrs.">Mrs.</option>
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="text-sm font-semibold block mb-2">Full Name *</label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(nameInput(e.target.value))}
                          placeholder="Enter your full name"
                          className="theme-field w-full pl-9 pr-4 py-3 border focus:outline-none transition-colors text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Mobile Numbers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-semibold block mb-2">Mobile Number *</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <input
                          type="tel"
                          inputMode="tel"
                          value={mobileNumber}
                          onChange={(e) => setMobileNumber(phoneInput(e.target.value))}
                          placeholder="03XX-XXXXXXX"
                          className="theme-field w-full pl-9 pr-4 py-3 border focus:outline-none transition-colors text-sm"
                        />
                      </div>
                      {mobileNumber.trim() && !/\d/.test(mobileNumber) && (
                        <p className="mt-1 text-xs text-destructive">Enter a phone number with digits.</p>
                      )}
                    </div>
                    <div>
                      <label className="text-sm font-semibold block mb-2">Alternate Mobile</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <input
                          type="tel"
                          inputMode="tel"
                          value={alternateMobile}
                          onChange={(e) => setAlternateMobile(phoneInput(e.target.value))}
                          placeholder="03XX-XXXXXXX"
                          className="theme-field w-full pl-9 pr-4 py-3 border focus:outline-none transition-colors text-sm"
                        />
                      </div>
                      {alternateMobile.trim() && !/\d/.test(alternateMobile) && (
                        <p className="mt-1 text-xs text-destructive">Enter a phone number with digits.</p>
                      )}
                    </div>
                  </div>

                  {/* Email */}
                  <div>
                    <label className="text-sm font-semibold block mb-2">Email Address *</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        type="email"
                        value={emailAddress}
                        onChange={(e) => setEmailAddress(e.target.value)}
                        placeholder="your@email.com"
                        className="theme-field w-full pl-9 pr-4 py-3 border focus:outline-none transition-colors text-sm"
                      />
                    </div>
                  </div>

                  {/* Delivery Address (hidden for pickup) */}
                  {deliveryType === "delivery" && (
                  <div>
                    <label className="text-sm font-semibold block mb-2">Delivery Address *</label>
                    <div className="relative">
                      <Home className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        type="text"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="House #, Street, Area"
                        className="theme-field w-full pl-9 pr-4 py-3 border focus:outline-none transition-colors text-sm"
                      />
                    </div>
                  </div>
                  )}

                  {/* Nearest Landmark (hidden for pickup) */}
                  {deliveryType === "delivery" && (
                  <div>
                    <label className="text-sm font-semibold block mb-2">Nearest Landmark</label>
                    <div className="relative">
                      <Map className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        type="text"
                        value={nearestLandmark}
                        onChange={(e) => setNearestLandmark(e.target.value)}
                        placeholder="Nearby mosque, school, or market"
                        className="theme-field w-full pl-9 pr-4 py-3 border focus:outline-none transition-colors text-sm"
                      />
                    </div>
                  </div>
                  )}
                  <div>
                    <label className="text-sm font-semibold block mb-2">Delivery Type *</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        onClick={() => setDeliveryType("delivery")}
                        className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 transition-all cursor-pointer ${
                          deliveryType === "delivery"
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        <Truck className={`h-4 w-4 shrink-0 ${deliveryType === "delivery" ? "text-primary" : "text-muted-foreground"}`} />
                        <span className="font-medium text-sm">Delivery</span>
                      </button>
                      <button
                        onClick={() => setDeliveryType("pickup")}
                        className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 transition-all cursor-pointer ${
                          deliveryType === "pickup"
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        <Store className={`h-4 w-4 shrink-0 ${deliveryType === "pickup" ? "text-primary" : "text-muted-foreground"}`} />
                        <span className="font-medium text-sm">Pickup</span>
                      </button>
                    </div>
                  </div>

                  {/* Branch Selection (if pickup) */}
                  {deliveryType === "pickup" && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="overflow-hidden"
                    >
                      <label className="text-sm font-semibold block mb-2">Select Branch *</label>
                      <select
                        value={branchId}
                        onChange={(e) => setBranchId(e.target.value)}
                        className="theme-field w-full px-4 py-3 border focus:outline-none transition-colors text-sm"
                      >
                        <option value="">Select a branch</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}{b.city ? ` — ${b.city}` : ""}
                          </option>
                        ))}
                      </select>
                    </motion.div>
                  )}

                  {/* Delivery Instructions */}
                  <div>
                    <label className="text-sm font-semibold block mb-2">Delivery Instructions</label>
                    <div className="relative">
                      <FileText className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <textarea
                        value={deliveryInstructions}
                        onChange={(e) => setDeliveryInstructions(e.target.value)}
                        placeholder="Any special delivery instructions..."
                        className="theme-field w-full pl-9 pr-4 py-3 border focus:outline-none transition-colors text-sm resize-none"
                        rows={2}
                      />
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setStep(2)}
                  disabled={!isStep1Valid()}
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 h-12 px-4 sm:px-6 rounded-full bg-gradient-primary text-primary-foreground text-sm sm:text-base font-medium shadow-glow hover:scale-[1.02] transition-transform cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  Next Step
                  <ChevronRight className="h-4 w-4 shrink-0" />
                </button>
              </motion.div>
            )}

            {/* Step 2: Payment Method */}
            {step === 2 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-card rounded-3xl border border-border p-4 sm:p-6 shadow-elegant"
              >
                <h3 className="text-base sm:text-lg font-semibold mb-4 flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary shrink-0" />
                  Payment Method
                </h3>

                <div className="space-y-3">
                  {paymentLoading ? (
                    <div className="space-y-3">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="h-16 rounded-xl border bg-muted/40 animate-pulse" />
                      ))}
                    </div>
                  ) : paymentGateways.length === 0 ? (
                    <p className="text-sm text-muted-foreground rounded-xl border border-dashed p-4">
                      No payment methods are available right now. Please enable at least one in the admin panel (Settings → Payment Gateways).
                    </p>
                  ) : (
                    paymentGateways.map((gw) => (
                      <button
                        key={gw.id}
                        type="button"
                        onClick={() => selectPayment(gw)}
                        className={`w-full flex items-center justify-between gap-3 p-4 rounded-xl border-2 transition-all cursor-pointer text-left ${
                          paymentMethodId === gw.id
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xl leading-none shrink-0" aria-hidden>
                            {gw.icon || "💳"}
                          </span>
                          <div className="text-left min-w-0">
                            <p className="text-sm font-medium truncate">{gw.name}</p>
                            {gw.description ? (
                              <p className="text-xs text-muted-foreground truncate">{gw.description}</p>
                            ) : null}
                          </div>
                        </div>
                        {paymentMethodId === gw.id && (
                          <CheckCircle className="h-5 w-5 text-primary shrink-0" />
                        )}
                      </button>
                    ))
                  )}
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-3 mt-6">
                  <button
                    onClick={() => setStep(1)}
                    className="w-full sm:flex-1 inline-flex items-center justify-center h-12 px-4 rounded-full border border-border bg-surface hover:bg-card transition-colors cursor-pointer text-sm font-medium"
                  >
                    Back
                  </button>
                  <button
                    onClick={goToReview}
                    disabled={!paymentMethodId || paymentGateways.length === 0 || savingClosedLead}
                    className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 h-12 px-4 rounded-full bg-gradient-primary text-primary-foreground text-sm font-medium shadow-glow hover:scale-[1.02] transition-transform cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                  >
                    <span className="truncate">{savingClosedLead ? "Saving…" : "Review Order"}</span>
                    <ChevronRight className="h-4 w-4 shrink-0" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 3: Review & Confirm */}
            {step === 3 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-card rounded-3xl border border-border p-4 sm:p-6 shadow-elegant"
              >
                <h3 className="text-base sm:text-lg font-semibold mb-4 flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-primary shrink-0" />
                  Review Order
                </h3>

                <div className="space-y-4">
                  {/* Customer Info */}
                  <div className="theme-card p-4 rounded-xl border border-border bg-card space-y-2">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-primary shrink-0" />
                      <span className="text-sm font-medium truncate">{title} {fullName}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Phone className="h-4 w-4 text-primary shrink-0" />
                      <span className="text-sm">{mobileNumber}</span>
                      {alternateMobile && (
                        <span className="text-sm text-muted-foreground">(Alt: {alternateMobile})</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-primary shrink-0" />
                      <span className="text-sm truncate">{emailAddress}</span>
                    </div>
                    {deliveryType === "delivery" && (
                      <div className="flex items-start gap-2">
                        <Home className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span className="text-sm">{deliveryAddress}</span>
                      </div>
                    )}
                    {deliveryType === "delivery" && nearestLandmark && (
                      <div className="flex items-start gap-2">
                        <Map className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span className="text-sm">Near: {nearestLandmark}</span>
                      </div>
                    )}
                  </div>

                  {/* Delivery Info */}
                  <div className="theme-card flex items-start gap-3 p-3 rounded-xl border border-border bg-card">
                    {deliveryType === "delivery" ? (
                      <Truck className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                    ) : (
                      <Store className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {deliveryType === "delivery" ? "Delivery" : "Pickup"}
                      </p>
                      <p className="text-sm text-muted-foreground truncate">
                        {deliveryType === "delivery" ? "Home Delivery" : `Branch: ${selectedBranch?.name || "—"}`}
                      </p>
                    </div>
                  </div>

                  {/* Payment Method */}
                  <div className="theme-card flex items-start gap-3 p-3 rounded-xl border border-border bg-card">
                    <CreditCard className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">Payment Method</p>
                      <p className="text-sm text-muted-foreground truncate">{paymentMethod || "—"}</p>
                    </div>
                  </div>

                  {/* Items Summary with Images */}
                  <div className="theme-card p-4 rounded-xl border border-border bg-card">
                    <p className="text-sm font-medium mb-3">Order Items</p>
                    <div className="space-y-3">
                      {items.map((item) => (
                        <div key={item.id} className="flex items-center gap-3 p-2 rounded-lg bg-card border border-border/50">
                          <div className="h-12 w-12 sm:h-16 sm:w-16 rounded-lg overflow-hidden bg-gradient-to-br from-surface to-card shrink-0">
                            <img
                              src={item.src}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{item.name}</p>
                            {/* {item.includedItems && item.includedItems.length > 0 && (
                              <p className="text-xs text-muted-foreground truncate">
                                Includes: {item.includedItems.join(", ")}
                              </p>
                            )} */}
                            {item.addons && item.addons.length > 0 && (
                              <p className="text-xs text-muted-foreground truncate">
                                {item.includedItems?.length ? "Extras" : "+"} {item.addons.join(", ")}
                              </p>
                            )}
                            {item.selectedMeals && item.selectedMeals.length > 0 && (
                              <p className="text-xs text-muted-foreground truncate">
                                Make it Meal: {item.selectedMeals.map((meal) => meal.name).join(", ")}
                              </p>
                            )}
                            {item.specialInstructions ? (
                              <p className="text-xs text-muted-foreground truncate">{item.specialInstructions}</p>
                            ) : null}
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-xs text-muted-foreground">×{item.quantity}</span>
                              <span className="text-sm font-bold">
                                {item.currency}{formatAmount(item.price * item.quantity)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {restaurantClosed ? (
                  <div className="theme-warn-soft mt-6 flex items-start gap-3 rounded-2xl border px-4 py-4 text-sm">
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold">Restaurant is closed</p>
                      <p className="text-muted-foreground">{closedNotice}</p>
                      {orderingBranch?.hours ? (
                        <p className="text-xs text-muted-foreground">
                          Hours: {orderingBranch.hours}
                        </p>
                      ) : null}
                      <p className="pt-1 text-xs text-muted-foreground">
                        {closedLeadSaved || savingClosedLead
                          ? savingClosedLead
                            ? "Saving your details for follow-up…"
                            : "Your name, contact, and cart are saved in Abandoned Carts so we can contact you when we open."
                          : "Tap below to save your details for next-day follow-up."}
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-col-reverse sm:flex-row gap-3 mt-6">
                  <button
                    onClick={() => setStep(2)}
                    disabled={isSubmitting || savingClosedLead}
                    className="w-full sm:flex-1 inline-flex items-center justify-center h-12 px-4 rounded-full border border-border bg-surface hover:bg-card transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                  >
                    Back
                  </button>
                  {restaurantClosed ? (
                    <button
                      onClick={saveClosedShiftLead}
                      disabled={savingClosedLead || closedLeadSaved}
                      className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 h-12 px-4 rounded-full bg-gradient-primary text-primary-foreground text-sm font-medium shadow-glow hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircle className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {closedLeadSaved
                          ? "Details saved"
                          : savingClosedLead
                            ? "Saving…"
                            : "Save my details"}
                      </span>
                    </button>
                  ) : (
                    <button
                      onClick={handleConfirm}
                      disabled={isSubmitting || quoteLoading || Boolean(quoteError) || quotedTotal === null}
                      className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 h-12 px-4 rounded-full bg-gradient-primary text-primary-foreground text-sm font-medium shadow-glow hover:scale-[1.02] transition-transform cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                    >
                      <CheckCircle className="h-4 w-4 shrink-0" />
                      <span className="truncate">{isSubmitting ? "Placing Order…" : "Confirm Order"}</span>
                    </button>
                  )}
                </div>
                {submitError && (
                  <p className="mt-3 text-sm text-destructive text-center">{submitError}</p>
                )}
                {quoteError ? (
                  <p className="mt-3 text-center text-sm text-destructive" role="alert">
                    {quoteError}{" "}
                    <button type="button" className="underline" onClick={() => setQuoteAttempt((value) => value + 1)}>
                      Retry
                    </button>
                  </p>
                ) : null}
              </motion.div>
            )}
          </div>

          {/* Order Summary Sidebar */}
          <div className={`lg:order-2 lg:col-span-1 ${mobileTab === "summary" ? "" : "hidden lg:block"}`}>
            <div className="rounded-3xl border border-border bg-card p-4 sm:p-6 shadow-elegant lg:sticky lg:top-28">
              <div className="flex items-center gap-3 mb-4 sm:mb-5">
                <img
                  src={logo}
                  alt={restaurantName}
                  className="h-14 w-14 sm:h-20 sm:w-20 rounded-full object-contain bg-background p-1 border border-border shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-semibold leading-tight truncate">Order Summary</h3>
                  <p className="text-xs text-muted-foreground">{items.length} item{items.length === 1 ? "" : "s"}</p>
                </div>
              </div>

              <div className="space-y-2 mb-4 pr-1">
                {items.map((item) => (
                  <div key={item.id} className="text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground truncate min-w-0 flex-1">
                        {item.quantity}× {item.name}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {item.currency}
                        {formatAmount(item.price * item.quantity)}
                      </span>
                    </div>
                    {item.includedItems?.length ? (
                      <p className="text-[11px] text-muted-foreground pl-3">
                        Includes: {item.includedItems.join(", ")}
                      </p>
                    ) : null}
                    {(item.selectedAddons?.length || item.addons?.length) ? (
                      <p className="text-[11px] text-muted-foreground break-words pl-3">
                        + {(item.selectedAddons?.length
                          ? item.selectedAddons.map((addon) => addon.name)
                          : item.addons || []).join(", ")}
                      </p>
                    ) : null}
                    {item.selectedMeals?.length ? (
                      <p className="text-[11px] text-muted-foreground break-words pl-3">
                        Make it Meal: {item.selectedMeals.map((meal) => meal.name).join(", ")}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>

              <div className="space-y-3 text-sm border-t border-border pt-4">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="tabular-nums">{items[0]?.currency || "Rs "}{formatAmount(subtotal)}</span>
                </div>
                <div className="space-y-2 rounded-xl border border-border p-3">
                  <label className="text-xs font-semibold text-muted-foreground">Coupon code</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={10}
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 10))}
                      placeholder="COUPON8716"
                      className="theme-field flex-1 min-w-0 px-3 py-2 border text-sm font-mono uppercase focus:outline-none"
                      disabled={Boolean(appliedCoupon)}
                    />
                    {appliedCoupon ? (
                      <button
                        type="button"
                        onClick={clearCoupon}
                        className="shrink-0 px-3 py-2 rounded-full border border-border text-xs sm:text-sm hover:bg-muted cursor-pointer whitespace-nowrap"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={applyCoupon}
                        disabled={couponBusy}
                        className="shrink-0 px-3 py-2 rounded-full bg-gradient-primary text-primary-foreground text-xs sm:text-sm font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap min-w-[64px]"
                      >
                        {couponBusy ? "…" : "Apply"}
                      </button>
                    )}
                  </div>
                  {couponMsg ? (
                    <p className={`text-xs ${appliedCoupon && couponDiscount > 0 ? "theme-success" : "text-muted-foreground"}`}>
                      {couponMsg}
                    </p>
                  ) : null}
                </div>
                {(offerDiscount > 0 || appliedOfferTitle) ? (
                  <div className="theme-success flex flex-col gap-0.5">
                    <div className="flex justify-between gap-2">
                      <span className="truncate pr-2">
                        {appliedOfferTitle || "Offer"} discount
                      </span>
                      {offerDiscount > 0 ? (
                        <span className="shrink-0 tabular-nums">−{items[0]?.currency || "Rs "}{formatAmount(offerDiscount)}</span>
                      ) : null}
                    </div>
                    {/* {appliedOfferDetail ? (
                      <p className="text-xs text-muted-foreground">{appliedOfferDetail}</p>
                    ) : null} */}
                  </div>
                ) : null}
                {couponDiscount > 0 ? (
                  <div className="theme-success flex justify-between gap-2">
                    <span className="truncate">Coupon {appliedCoupon ? `(${appliedCoupon})` : ""}</span>
                    <span className="shrink-0 tabular-nums">−{items[0]?.currency || "Rs "}{formatAmount(couponDiscount)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{deliveryType === "pickup" ? "Pickup" : "Delivery"}</span>
                  <span className="tabular-nums">
                    {quoteLoading ? "Calculating…" : quoteError || quotedTotal === null ? "Unavailable" : deliveryFee === 0 ? "Free" : (items[0]?.currency || "Rs ") + formatAmount(deliveryFee)}
                  </span>
                </div>
                {freeDeliveryMessage ? (
                  <p className="theme-success text-xs">{freeDeliveryMessage}</p>
                ) : null}
                {tax > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">GST (extra)</span>
                    <span className="tabular-nums">{items[0]?.currency || "Rs "}{formatAmount(tax)}</span>
                  </div>
                ) : taxInclusive > 0 ? (
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Tax</span>
                    <span className="text-muted-foreground">Included in prices</span>
                  </div>
                ) : null}
                <div className="flex justify-between pt-3 border-t border-border font-bold text-base">
                  <span>Total</span>
                  <span className="text-primary tabular-nums">
                    {quoteLoading ? "Calculating…" : quoteError || quotedTotal === null ? "Unavailable" : `${items[0]?.currency || "Rs "}${formatAmount(total)}`}
                  </span>
                </div>
                {quoteError ? (
                  <p className="text-xs text-destructive" role="alert">
                    {quoteError}{" "}
                    <button type="button" className="underline" onClick={() => setQuoteAttempt((value) => value + 1)}>
                      Retry
                    </button>
                  </p>
                ) : null}
              </div>

              <div className="mt-4 p-3 rounded-xl bg-primary/5 border border-primary/20">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Phone className="h-3 w-3 text-primary shrink-0" />
                  <span>Need help? Call <a href="tel:03162780003" className="text-foreground font-medium hover:underline">03162780003</a></span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}