// src/components/landing/Checkout.tsx
import { motion } from "framer-motion";
import { 
  CreditCard, Truck, MapPin, ChevronRight, 
  CheckCircle, AlertCircle, ArrowLeft, 
  Clock, Store, Phone, User, Mail, Home, 
  Map, FileText, Users, Building, Image as ImageIcon
} from "lucide-react";
import { useState } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import logo from "@/assets/main_logo.png";

type CartItem = {
  id: string;
  name: string;
  desc: string;
  price: number;
  currency: string;
  quantity: number;
  src: string;
  addons?: string[];
  specialInstructions?: string;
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
  paymentMethod: "card" | "cash" | "online";
  items: CartItem[];
  total: number;
};

export function CheckoutPage({ items, onConfirm, isSubmitting = false, submitError = null }: CheckoutPageProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [deliveryType, setDeliveryType] = useState<"delivery" | "pickup">("delivery");
  const [branch, setBranch] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "cash" | "online">("card");
  
  // Customer Details
  const [title, setTitle] = useState("Mr.");
  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [alternateMobile, setAlternateMobile] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [nearestLandmark, setNearestLandmark] = useState("");
  const [emailAddress, setEmailAddress] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = deliveryType === "pickup" ? 0 : (subtotal >= 1000 ? 0 : 100);
  const tax = subtotal * 0.05;
  const total = subtotal + deliveryFee + tax;

  const handleConfirm = async () => {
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
      branch: deliveryType === "pickup" ? branch : undefined,
      paymentMethod,
      items,
      total,
    });
  };

  const handleBack = () => {
    navigate({ to: "/" });
  };

  const isStep1Valid = () => {
    return fullName.trim() !== "" && 
           mobileNumber.trim() !== "" && 
           deliveryAddress.trim() !== "" && 
           emailAddress.trim() !== "" &&
           (deliveryType === "pickup" ? branch !== "" : true);
  };

  return (
    <div className="min-h-screen bg-surface/30 pt-10 pb-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* Header with Logo */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Menu
          </button>
          
          <div className="flex items-center gap-3">
            <img src={logo} alt="Brand Logo" className="h-30 w-30 object-fill" />
          </div>
          
          <div className="w-20" />
        </div>

        {/* Steps Progress */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center">
              <div
                className={`h-10 w-10 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                  s === step
                    ? "bg-gradient-primary text-primary-foreground shadow-glow"
                    : s < step
                    ? "bg-primary/20 text-primary"
                    : "bg-surface text-muted-foreground"
                }`}
              >
                {s < step ? <CheckCircle className="h-5 w-5" /> : s}
              </div>
              {s < 3 && (
                <div
                  className={`h-0.5 w-12 transition-colors ${
                    s < step ? "bg-primary" : "bg-border"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Step 1: Customer Details */}
            {step === 1 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-card rounded-3xl border border-border p-6 shadow-elegant"
              >
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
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
                        className="w-full px-4 py-3 rounded-xl border border-border bg-surface focus:outline-none focus:border-primary transition-colors text-sm"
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
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter your full name"
                          className="w-full pl-9 pr-4 py-3 rounded-xl border border-border bg-surface focus:outline-none focus:border-primary transition-colors text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Mobile Numbers */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-semibold block mb-2">Mobile Number *</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <input
                          type="tel"
                          value={mobileNumber}
                          onChange={(e) => setMobileNumber(e.target.value)}
                          placeholder="03XX-XXXXXXX"
                          className="w-full pl-9 pr-4 py-3 rounded-xl border border-border bg-surface focus:outline-none focus:border-primary transition-colors text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-semibold block mb-2">Alternate Mobile</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <input
                          type="tel"
                          value={alternateMobile}
                          onChange={(e) => setAlternateMobile(e.target.value)}
                          placeholder="03XX-XXXXXXX"
                          className="w-full pl-9 pr-4 py-3 rounded-xl border border-border bg-surface focus:outline-none focus:border-primary transition-colors text-sm"
                        />
                      </div>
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
                        className="w-full pl-9 pr-4 py-3 rounded-xl border border-border bg-surface focus:outline-none focus:border-primary transition-colors text-sm"
                      />
                    </div>
                  </div>

                  {/* Delivery Address */}
                  <div>
                    <label className="text-sm font-semibold block mb-2">Delivery Address *</label>
                    <div className="relative">
                      <Home className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        type="text"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="House #, Street, Area"
                        className="w-full pl-9 pr-4 py-3 rounded-xl border border-border bg-surface focus:outline-none focus:border-primary transition-colors text-sm"
                      />
                    </div>
                  </div>

                  {/* Nearest Landmark */}
                  <div>
                    <label className="text-sm font-semibold block mb-2">Nearest Landmark</label>
                    <div className="relative">
                      <Map className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        type="text"
                        value={nearestLandmark}
                        onChange={(e) => setNearestLandmark(e.target.value)}
                        placeholder="Nearby mosque, school, or market"
                        className="w-full pl-9 pr-4 py-3 rounded-xl border border-border bg-surface focus:outline-none focus:border-primary transition-colors text-sm"
                      />
                    </div>
                  </div>

                  {/* Delivery Type */}
                  <div>
                    <label className="text-sm font-semibold block mb-2">Delivery Type *</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setDeliveryType("delivery")}
                        className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 transition-all cursor-pointer ${
                          deliveryType === "delivery"
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        <Truck className={`h-4 w-4 ${deliveryType === "delivery" ? "text-primary" : "text-muted-foreground"}`} />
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
                        <Store className={`h-4 w-4 ${deliveryType === "pickup" ? "text-primary" : "text-muted-foreground"}`} />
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
                        value={branch}
                        onChange={(e) => setBranch(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-border bg-surface focus:outline-none focus:border-primary transition-colors text-sm"
                      >
                        <option value="">Select a branch</option>
                        <option value="Gulshan-e-Iqbal">Gulshan-e-Iqbal</option>
                        <option value="Clifton">Clifton</option>
                        <option value="Korangi">Korangi</option>
                        <option value="North Nazimabad">North Nazimabad</option>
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
                        className="w-full pl-9 pr-4 py-3 rounded-xl border border-border bg-surface focus:outline-none focus:border-primary transition-colors text-sm resize-none"
                        rows={2}
                      />
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setStep(2)}
                  disabled={!isStep1Valid()}
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-gradient-primary text-primary-foreground font-medium shadow-glow hover:scale-[1.02] transition-transform cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next Step
                  <ChevronRight className="h-4 w-4" />
                </button>
              </motion.div>
            )}

            {/* Step 2: Payment Method */}
            {step === 2 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-card rounded-3xl border border-border p-6 shadow-elegant"
              >
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary" />
                  Payment Method
                </h3>
                
                <div className="space-y-3">
                  {[
                    { id: "card", label: "Credit/Debit Card", icon: CreditCard, desc: "Pay with your card" },
                    { id: "online", label: "Online Payment", icon: CreditCard, desc: "Pay via online banking" },
                    { id: "cash", label: "Cash on Delivery", icon: AlertCircle, desc: "Pay when you receive" },
                  ].map((method) => (
                    <button
                      key={method.id}
                      onClick={() => setPaymentMethod(method.id as any)}
                      className={`w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all cursor-pointer ${
                        paymentMethod === method.id
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <method.icon className="h-5 w-5 text-primary" />
                        <div className="text-left">
                          <p className="text-sm font-medium">{method.label}</p>
                          <p className="text-xs text-muted-foreground">{method.desc}</p>
                        </div>
                      </div>
                      {paymentMethod === method.id && (
                        <CheckCircle className="h-5 w-5 text-primary" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => setStep(1)}
                    className="flex-1 inline-flex items-center justify-center h-12 px-6 rounded-full border border-border bg-surface hover:bg-card transition-colors cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(3)}
                    className="flex-1 inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-gradient-primary text-primary-foreground font-medium shadow-glow hover:scale-[1.02] transition-transform cursor-pointer"
                  >
                    Review Order
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 3: Review & Confirm */}
            {step === 3 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-card rounded-3xl border border-border p-6 shadow-elegant"
              >
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-primary" />
                  Review Order
                </h3>
                
                <div className="space-y-4">
                  {/* Customer Info */}
                  <div className="p-4 rounded-xl bg-surface/50 space-y-2">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium">{title} {fullName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-primary" />
                      <span className="text-sm">{mobileNumber}</span>
                      {alternateMobile && (
                        <span className="text-sm text-muted-foreground">(Alt: {alternateMobile})</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-primary" />
                      <span className="text-sm">{emailAddress}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Home className="h-4 w-4 text-primary mt-0.5" />
                      <span className="text-sm">{deliveryAddress}</span>
                    </div>
                    {nearestLandmark && (
                      <div className="flex items-start gap-2">
                        <Map className="h-4 w-4 text-primary mt-0.5" />
                        <span className="text-sm">Near: {nearestLandmark}</span>
                      </div>
                    )}
                  </div>

                  {/* Delivery Info */}
                  <div className="flex items-start gap-3 p-3 rounded-xl bg-surface/50">
                    {deliveryType === "delivery" ? (
                      <Truck className="h-5 w-5 text-primary mt-0.5" />
                    ) : (
                      <Store className="h-5 w-5 text-primary mt-0.5" />
                    )}
                    <div>
                      <p className="text-sm font-medium">
                        {deliveryType === "delivery" ? "Delivery" : "Pickup"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {deliveryType === "delivery" ? "Home Delivery" : `Branch: ${branch}`}
                      </p>
                    </div>
                  </div>

                  {/* Payment Method */}
                  <div className="flex items-start gap-3 p-3 rounded-xl bg-surface/50">
                    <CreditCard className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">Payment Method</p>
                      <p className="text-sm text-muted-foreground capitalize">{paymentMethod}</p>
                    </div>
                  </div>

                  {/* Items Summary with Images */}
                  <div className="p-4 rounded-xl bg-surface/50">
                    <p className="text-sm font-medium mb-3">Order Items</p>
                    <div className="space-y-3">
                      {items.map((item) => (
                        <div key={item.id} className="flex items-center gap-3 p-2 rounded-lg bg-card border border-border/50">
                          <div className="h-16 w-16 rounded-lg overflow-hidden bg-gradient-to-br from-surface to-card shrink-0">
                            <img
                              src={item.src}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{item.name}</p>
                            {item.addons && item.addons.length > 0 && (
                              <p className="text-xs text-muted-foreground truncate">
                                + {item.addons.join(", ")}
                              </p>
                            )}
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-xs text-muted-foreground">×{item.quantity}</span>
                              <span className="text-sm font-bold">
                                {item.currency}{(item.price * item.quantity).toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => setStep(2)}
                    disabled={isSubmitting}
                    className="flex-1 inline-flex items-center justify-center h-12 px-6 rounded-full border border-border bg-surface hover:bg-card transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleConfirm}
                    disabled={isSubmitting}
                    className="flex-1 inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-gradient-primary text-primary-foreground font-medium shadow-glow hover:scale-[1.02] transition-transform cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                  >
                    <CheckCircle className="h-4 w-4" />
                    {isSubmitting ? "Placing Order..." : "Confirm Order"}
                  </button>
                </div>
                {submitError && (
                  <p className="mt-3 text-sm text-destructive text-center">{submitError}</p>
                )}
              </motion.div>
            )}
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-28 bg-card rounded-3xl border border-border p-6 shadow-elegant">
              <div className="flex items-center gap-2 mb-4">
                <img src={logo} alt="Brand Logo" className="h-8 w-8 object-contain" />
                <h3 className="text-lg font-semibold">Order Summary</h3>
              </div>
              
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{items[0]?.currency || "Rs "}{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Delivery Fee</span>
                  <span>{deliveryFee === 0 ? "Free" : items[0]?.currency + deliveryFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax (5%)</span>
                  <span>{items[0]?.currency || "Rs "}{tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-border font-bold">
                  <span>Total</span>
                  <span className="text-lg text-primary">{items[0]?.currency || "Rs "}{total.toFixed(2)}</span>
                </div>
              </div>

              <div className="mt-4 p-3 rounded-xl bg-primary/5 border border-primary/20">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Phone className="h-3 w-3 text-primary" />
                  <span>Need help? Call us at +92 300 1234567</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}