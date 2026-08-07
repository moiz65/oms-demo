import { motion, AnimatePresence } from "motion/react";
import {
  ShoppingBag,
  X,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Truck,
  Clock,
  ChevronRight,
  MessageSquare,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

type CartItem = {
  id: string;
  name: string;
  desc: string;
  price: number;
  currency: string;
  quantity: number;
  src: string;
  addons?: string[];
  includedItems?: string[];
  specialInstructions?: string;
};

type CartProps = {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemoveItem: (id: string) => void;
  onCheckout?: () => void;
};

export function Cart({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
}: CartProps) {
  const navigate = useNavigate();
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = subtotal > 0 ? (subtotal >= 1000 ? 0 : 100) : 0;
  const total = subtotal + deliveryFee;
  const currency = items[0]?.currency || "Rs ";

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "auto";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [isOpen]);

  const handleCheckout = () => {
    setIsCheckingOut(true);
    onClose();
    setTimeout(() => {
      setIsCheckingOut(false);
      if (onCheckout) onCheckout();
      else navigate({ to: "/checkout" });
    }, 300);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="absolute right-0 top-0 h-full w-full max-w-md bg-card border-l border-border shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 p-5 border-b border-border bg-card/95 backdrop-blur">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ShoppingBag className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-bold">Your Cart</h2>
                  {items.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      ({items.reduce((n, i) => n + i.quantity, 0)})
                    </span>
                  )}
                </div>
                <button
                  onClick={onClose}
                  className="h-9 w-9 rounded-full bg-surface hover:bg-primary/10 transition-colors flex items-center justify-center cursor-pointer"
                  aria-label="Close cart"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="h-20 w-20 rounded-full bg-surface flex items-center justify-center mb-4">
                    <ShoppingBag className="h-10 w-10 text-muted-foreground/30" />
                  </div>
                  <h3 className="text-base font-semibold mb-1">Cart is empty</h3>
                  <p className="text-sm text-muted-foreground mb-4">Add something delicious to get started.</p>
                  <button
                    onClick={onClose}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-primary text-primary-foreground text-sm font-medium cursor-pointer"
                  >
                    Browse menu
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3 p-3 rounded-2xl bg-surface/50 border border-border"
                  >
                    <div className="h-16 w-16 rounded-xl overflow-hidden bg-surface shrink-0">
                      {item.src ? (
                        <img src={item.src} alt="" className="h-full w-full object-cover" />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="font-semibold text-sm truncate">{item.name}</h4>
                          {item.includedItems?.length ? (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Includes: {item.includedItems.join(", ")}
                            </p>
                          ) : null}
                          {item.addons?.length ? (
                            <p className="text-xs text-muted-foreground">
                              Extras: {item.addons.join(", ")}
                            </p>
                          ) : null}
                          {item.specialInstructions ? (
                            <p className="text-xs text-muted-foreground mt-0.5 flex items-start gap-1">
                              <MessageSquare className="h-3 w-3 mt-0.5 shrink-0" />
                              <span>{item.specialInstructions}</span>
                            </p>
                          ) : null}
                        </div>
                        <button
                          onClick={() => onRemoveItem(item.id)}
                          className="h-8 w-8 rounded-full hover:bg-red-500/10 text-muted-foreground hover:text-red-500 flex items-center justify-center shrink-0 cursor-pointer"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-sm font-bold">
                          {item.currency}
                          {(item.price * item.quantity).toFixed(2)}
                        </span>
                        <div className="flex items-center gap-1 bg-card rounded-full border border-border p-0.5">
                          <button
                            onClick={() =>
                              onUpdateQuantity(item.id, Math.max(1, item.quantity - 1))
                            }
                            className="h-7 w-7 rounded-full hover:bg-primary/10 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center text-sm font-medium">{item.quantity}</span>
                          <button
                            onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                            className="h-7 w-7 rounded-full hover:bg-primary/10 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <div className="sticky bottom-0 p-5 border-t border-border bg-card/95 backdrop-blur space-y-3">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>
                      {currency}
                      {subtotal.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Delivery (est.)</span>
                    <span>{deliveryFee === 0 ? "Free" : `${currency}${deliveryFee.toFixed(2)}`}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-border font-bold">
                    <span>Estimated total</span>
                    <span className="text-primary">
                      {currency}
                      {total.toFixed(2)}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleCheckout}
                  disabled={isCheckingOut}
                  className="w-full inline-flex items-center justify-center gap-2 h-12 rounded-full bg-gradient-primary text-primary-foreground font-medium shadow-glow disabled:opacity-70 cursor-pointer"
                >
                  <CreditCard className="h-4 w-4" />
                  {isCheckingOut ? "Opening checkout…" : "Checkout"}
                </button>

                <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Truck className="h-3 w-3" /> Free over {currency}1000
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> 30–40 min
                  </span>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
