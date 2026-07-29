// src/components/landing/Cart.tsx
import { motion, AnimatePresence } from "motion/react";
import { 
  ShoppingBag, X, Plus, Minus, Trash2,
  CreditCard, Truck, Clock, MapPin,
  ChevronRight, CheckCircle, AlertCircle,
  Zap, Sparkles, TrendingUp, ChevronLeft, ChevronRight as ChevronRightIcon
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import suggesPrImg from "../../assets/pr1.jpg";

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

type SuggestionProduct = {
  id: string;
  name: string;
  desc: string;
  price: number;
  currency: string;
  src: string;
  rating: number;
  tag?: string;
};

type CartProps = {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemoveItem: (id: string) => void;
  onCheckout?: () => void;
  onAddSuggestion?: (product: SuggestionProduct) => void;
};

// Sample suggestion products based on cart items
const getSuggestions = (cartItems: CartItem[]): SuggestionProduct[] => {
  const hasBurger = cartItems.some(item => item.name.toLowerCase().includes("burger"));
  const hasPasta = cartItems.some(item => item.name.toLowerCase().includes("pasta"));
  const hasRice = cartItems.some(item => item.name.toLowerCase().includes("rice"));
  const hasSandwich = cartItems.some(item => item.name.toLowerCase().includes("sandwich"));

  const allSuggestions: SuggestionProduct[] = [
    { id: "s1", name: "Extra Fries", desc: "Crispy golden fries", price: 200, currency: "Rs ", src: suggesPrImg, rating: 4.7 },
    { id: "s2", name: "Cold Drink", desc: "Refreshing beverage", price: 150, currency: "Rs ", src: suggesPrImg, rating: 4.5 },
    { id: "s3", name: "Chocolate Brownie", desc: "Warm gooey brownie", price: 250, currency: "Rs ", src: suggesPrImg, rating: 4.8 },
    { id: "s4", name: "Garlic Bread", desc: "Toasted with garlic butter", price: 180, currency: "Rs ", src: suggesPrImg, rating: 4.6 },
    { id: "s5", name: "Onion Rings", desc: "Crispy battered rings", price: 220, currency: "Rs ", src: suggesPrImg, rating: 4.4 },
    { id: "s6", name: "Mango Lassi", desc: "Sweet yogurt drink", price: 280, currency: "Rs ", src: suggesPrImg, rating: 4.9 },
  ];

  let suggestions: SuggestionProduct[] = [];

  if (hasBurger) {
    suggestions = [...suggestions, allSuggestions[0], allSuggestions[1]];
  }
  if (hasPasta) {
    suggestions = [...suggestions, allSuggestions[3], allSuggestions[0]];
  }
  if (hasRice) {
    suggestions = [...suggestions, allSuggestions[1], allSuggestions[4]];
  }
  if (hasSandwich) {
    suggestions = [...suggestions, allSuggestions[0], allSuggestions[1]];
  }
  if (cartItems.length > 0) {
    suggestions = [...suggestions, allSuggestions[2]];
  }

  const uniqueSuggestions = suggestions.filter(
    (s, index, self) => index === self.findIndex((t) => t.id === s.id)
  );
  
  return uniqueSuggestions.slice(0, 6);
};

export function Cart({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
  onAddSuggestion,
}: CartProps) {
  const navigate = useNavigate();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestionProduct[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (items.length > 0) {
      setSuggestions(getSuggestions(items));
    } else {
      setSuggestions([]);
    }
  }, [items]);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = subtotal > 0 ? (subtotal >= 1000 ? 0 : 100) : 0;
  const tax = subtotal * 0.05;
  const total = subtotal + deliveryFee + tax;

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [isOpen]);

  const handleCheckout = () => {
    setIsCheckingOut(true);
    
    // Close cart first
    onClose();
    
    // Navigate to checkout page after a short delay
    setTimeout(() => {
      setIsCheckingOut(false);
      
      // If onCheckout prop is provided, call it
      if (onCheckout) {
        onCheckout();
      } else {
        // Otherwise navigate directly to checkout page
        navigate({ to: "/checkout" });
      }
    }, 500);
  };

  const handleAddSuggestion = (product: SuggestionProduct) => {
    if (onAddSuggestion) {
      onAddSuggestion(product);
    }
  };

  // Carousel navigation
  const nextSlide = () => {
    if (carouselRef.current) {
      const container = carouselRef.current;
      const itemWidth = container.querySelector('.suggestion-item')?.clientWidth || 0;
      const gap = 12;
      const scrollAmount = itemWidth + gap;
      container.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const prevSlide = () => {
    if (carouselRef.current) {
      const container = carouselRef.current;
      const itemWidth = container.querySelector('.suggestion-item')?.clientWidth || 0;
      const gap = 12;
      const scrollAmount = itemWidth + gap;
      container.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    }
  };

  const handleScroll = () => {
    if (carouselRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = carouselRef.current;
      setShowLeftArrow(scrollLeft > 20);
      setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 20);
    }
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
            {/* Header */}
            <div className="sticky top-0 z-10 p-6 border-b border-border bg-card/95 backdrop-blur">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <ShoppingBag className="h-6 w-6 text-primary" />
                    {items.length > 0 && (
                      <span className="absolute -top-2 -right-2 h-5 w-5 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
                        {items.length}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold">Your Cart</h2>
                </div>
                <button
                  onClick={onClose}
                  className="h-10 w-10 rounded-full bg-surface hover:bg-primary/10 transition-colors flex items-center justify-center cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="h-24 w-24 rounded-full bg-surface flex items-center justify-center mb-4">
                    <ShoppingBag className="h-12 w-12 text-muted-foreground/30" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Your cart is empty</h3>
                  <p className="text-sm text-muted-foreground">
                    Looks like you haven't added any items yet.
                  </p>
                  <button
                    onClick={onClose}
                    className="mt-4 inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-primary text-primary-foreground font-medium shadow-glow hover:scale-[1.02] transition-transform cursor-pointer"
                  >
                    Browse Menu
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  {items.map((item) => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      className="flex gap-4 p-4 rounded-2xl bg-surface/50 border border-border hover:border-primary/30 transition-colors"
                    >
                      <div className="h-20 w-20 rounded-xl overflow-hidden bg-gradient-to-br from-surface to-card shrink-0">
                        <img
                          src={item.src}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-semibold text-sm truncate">{item.name}</h4>
                            <p className="text-xs text-muted-foreground truncate">{item.desc}</p>
                            {item.addons && item.addons.length > 0 && (
                              <p className="text-xs text-muted-foreground mt-1">
                                + {item.addons.join(", ")}
                              </p>
                            )}
                            {item.specialInstructions && (
                              <p className="text-xs text-muted-foreground mt-0.5 italic">
                                📝 {item.specialInstructions}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => onRemoveItem(item.id)}
                            className="h-8 w-8 rounded-full hover:bg-red-500/10 text-muted-foreground hover:text-red-500 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between mt-2">
                          <span className="text-sm font-bold">
                            {item.currency}{(item.price * item.quantity).toFixed(2)}
                          </span>
                          <div className="flex items-center gap-1 bg-card rounded-full border border-border p-0.5">
                            <button
                              onClick={() => onUpdateQuantity(item.id, Math.max(1, item.quantity - 1))}
                              className="h-7 w-7 rounded-full hover:bg-primary/10 transition-colors flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center text-sm font-medium">{item.quantity}</span>
                            <button
                              onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                              className="h-7 w-7 rounded-full hover:bg-primary/10 transition-colors flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}

                  {/* Suggestions Carousel */}
                  {suggestions.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-6 pt-4 border-t border-border"
                    >
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="h-4 w-4 text-primary" />
                        <h3 className="text-sm font-semibold">Frequently Bought Together</h3>
                        <TrendingUp className="h-3 w-3 text-muted-foreground ml-auto" />
                      </div>

                      {/* Carousel Container */}
                      <div className="relative">
                        {suggestions.length > 2 && showLeftArrow && (
                          <button
                            onClick={prevSlide}
                            className="absolute -left-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background/80 backdrop-blur border border-border flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer shadow-elegant"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                        )}

                        <div
                          ref={carouselRef}
                          onScroll={handleScroll}
                          className="flex gap-3 overflow-x-auto scrollbar-hide py-2 px-1"
                          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                        >
                          {suggestions.map((suggestion) => (
                            <motion.div
                              key={suggestion.id}
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className="suggestion-item min-w-[160px] max-w-[160px] flex-shrink-0"
                            >
                              <div className="flex flex-col p-3 rounded-xl bg-surface/30 border border-border hover:border-primary/30 transition-colors h-full">
                                <div className="h-20 w-full rounded-lg overflow-hidden bg-gradient-to-br from-surface to-card mb-2">
                                  <img
                                    src={suggestion.src}
                                    alt={suggestion.name}
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                                <h4 className="font-medium text-sm truncate">{suggestion.name}</h4>
                                <p className="text-xs text-muted-foreground truncate">{suggestion.desc}</p>
                                <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/50">
                                  <span className="text-sm font-bold">
                                    {suggestion.currency}{suggestion.price.toFixed(2)}
                                  </span>
                                  <button
                                    onClick={() => handleAddSuggestion(suggestion)}
                                    className="h-8 w-8 rounded-full bg-primary/10 hover:bg-primary/20 text-primary transition-colors flex items-center justify-center cursor-pointer"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </div>

                        {suggestions.length > 2 && showRightArrow && (
                          <button
                            onClick={nextSlide}
                            className="absolute -right-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background/80 backdrop-blur border border-border flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer shadow-elegant"
                          >
                            <ChevronRightIcon className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </>
              )}
            </div>

            {/* Footer / Checkout */}
            {items.length > 0 && (
              <div className="sticky bottom-0 p-6 border-t border-border bg-card/95 backdrop-blur space-y-4">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{items[0]?.currency}{subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Delivery Fee</span>
                    <span>{deliveryFee === 0 ? "Free" : items[0]?.currency + deliveryFee.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tax (5%)</span>
                    <span>{items[0]?.currency}{tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-border font-bold">
                    <span>Total</span>
                    <span className="text-lg text-primary">{items[0]?.currency}{total.toFixed(2)}</span>
                  </div>
                </div>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleCheckout}
                  disabled={isCheckingOut}
                  className="w-full inline-flex items-center justify-center gap-2 h-14 px-6 rounded-full bg-gradient-primary text-primary-foreground font-medium shadow-glow hover:shadow-glow-lg transition-all disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isCheckingOut ? (
                    <>
                      <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <CreditCard className="h-5 w-5" />
                      Proceed to Checkout — {items[0]?.currency}{total.toFixed(2)}
                    </>
                  )}
                </motion.button>

                <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Truck className="h-3 w-3" />
                    <span>Free delivery over {items[0]?.currency}1000</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>30-40 min</span>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}