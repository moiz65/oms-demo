import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  Check,
  Clock,
  Loader2,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Truck,
  XCircle,
} from "lucide-react";
import { formatPrice } from "@/lib/formatters";
import { fetchPublicOrder, formatOrderId, type PublicOrder } from "@/lib/api";
import { OrderReviewForm } from "@/components/landing/OrderReviewForm";
import { useWebsiteTheme } from "@/components/ThemeProvider";

type OrderTrackingProps = {
  orderId: string;
  phone?: string;
};

function formatCurrency(amount: number) {
  return formatPrice(amount);
}

function formatDateTime(date: string) {
  return new Date(date).toLocaleString("en-PK", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function StepIcon({ status, active, done }: { status: string; active: boolean; done: boolean }) {
  const base =
    "h-8 w-8 sm:h-10 sm:w-10 rounded-full flex items-center justify-center border-2 transition-colors shrink-0";
  if (done) {
    return (
      <div className={`${base} border-primary bg-primary/10 text-primary`}>
        <Check className="h-4 w-4 sm:h-5 sm:w-5" />
      </div>
    );
  }
  if (active) {
    return (
      <div className={`${base} border-primary bg-primary/10 text-primary shadow-glow`}>
        <Package className="h-4 w-4 sm:h-5 sm:w-5" />
      </div>
    );
  }
  return (
    <div className={`${base} border-border bg-surface text-muted-foreground`}>
      {status === "delivered" ? (
        <Truck className="h-4 w-4 sm:h-5 sm:w-5" />
      ) : (
        <Clock className="h-4 w-4 sm:h-5 sm:w-5" />
      )}
    </div>
  );
}

function StatusStepper({ order }: { order: PublicOrder }) {
  const steps = order.trackingSteps || ["pending", "confirmed", "preparing", "on_the_way", "delivered"];
  const isTerminal = ["rejected", "cancelled"].includes(order.status);
  const currentIndex = steps.indexOf(order.status);

  if (isTerminal) {
    return (
      <div className="flex items-start sm:items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-3 sm:p-4">
        <XCircle className="h-6 w-6 sm:h-8 sm:w-8 text-destructive shrink-0" />
        <div className="min-w-0">
          <p className="font-semibold text-destructive text-sm sm:text-base">
            {order.statusLabel}
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground">{order.statusMessage}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-5 gap-1.5 sm:gap-4">
      {steps.map((step, index) => {
        const done = currentIndex > index;
        const active = currentIndex === index;
        const labels: Record<string, string> = {
          pending: "Placed",
          confirmed: "Received",
          preparing: "Preparing",
          on_the_way: "On the way",
          delivered: "Delivered",
        };
        return (
          <div key={step} className="flex flex-col items-center text-center gap-1.5 sm:gap-2">
            <StepIcon status={step} active={active} done={done} />
            <span
              className={`text-[10px] sm:text-xs font-medium leading-tight ${
                active ? "text-primary" : done ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {labels[step] || step}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function OrderTracking({ orderId, phone }: OrderTrackingProps) {
  const { logoUrl } = useWebsiteTheme();
  const {
    data: order,
    isLoading,
    isError,
    error,
    isFetching,
    dataUpdatedAt,
  } = useQuery({
    queryKey: ["public-order", orderId, phone],
    queryFn: () => fetchPublicOrder(orderId, phone),
    refetchInterval: (query) => {
      const interval = query.state.data?.pollIntervalSeconds ?? 20;
      return interval * 1000;
    },
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-20 sm:pt-24 px-4">
        <Loader2 className="h-8 w-8 sm:h-10 sm:w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-20 sm:pt-24 px-4">
        <div className="max-w-md w-full text-center bg-card rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-border">
          <AlertCircle className="h-10 w-10 sm:h-12 sm:w-12 text-destructive mx-auto mb-3 sm:mb-4" />
          <h1 className="text-lg sm:text-xl font-bold mb-2">Order not found</h1>
          <p className="text-muted-foreground text-xs sm:text-sm mb-5 sm:mb-6">
            {error instanceof Error
              ? error.message
              : "We couldn't find this order. Check the order ID and try again."}
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-gradient-primary text-primary-foreground text-sm font-medium active:scale-95 transition-transform"
          >
            Back to menu
          </Link>
        </div>
      </div>
    );
  }

  const restaurant = order.restaurant;

  return (
    <div className="min-h-screen bg-background pt-20 sm:pt-[150px] pb-12 sm:pb-16">
      <div className="mx-auto max-w-3xl px-3 sm:px-4 md:px-6">
        <div className="theme-card bg-card rounded-2xl sm:rounded-3xl border border-border shadow-elegant overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-primary/10 border-b border-border px-4 sm:px-6 py-4 sm:py-5">
            <div className="flex items-start sm:items-center gap-3 sm:gap-4">
              <img
                src={logoUrl}
                alt={restaurant.name}
                className="w-30 object-cover shrink-0"
              />
              <div className="flex-1 min-w-0">
                <h1 className="text-base sm:text-xl font-bold truncate">{restaurant.name}</h1>
                <p className="text-xs sm:text-sm text-muted-foreground truncate">
                  {restaurant.helpText}
                </p>
              </div>
              <div className="text-right shrink-0">
                {/* <p className="text-sm sm:text-base text-muted-foreground">Track ID</p> */}
                {/* <p className="font-mono font-bold text-lg sm:text-2xl"> */}
                <p className="text-xs sm:text-sm text-muted-foreground">Order #</p>
                <p className="font-mono font-bold text-base sm:text-xl">
                  {formatOrderId(order.id)}
                </p>
              </div>
            </div>
            {(restaurant.phone || restaurant.address) && (
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 sm:mt-4 text-xs sm:text-sm text-muted-foreground">
                {restaurant.phone && (
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Phone className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{restaurant.phone}</span>
                  </span>
                )}
                {restaurant.address && (
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{restaurant.address}</span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Body */}
          <div className="p-4 sm:p-6 space-y-6 sm:space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${isFetching ? "animate-spin" : ""}`} />
                Live updates every {order.pollIntervalSeconds}s
              </span>
              {dataUpdatedAt > 0 && (
                <span>Updated {new Date(dataUpdatedAt).toLocaleTimeString()}</span>
              )}
            </div>

            <StatusStepper order={order} />

            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
              <p className="text-xs sm:text-sm text-muted-foreground mb-1">Current status</p>
              <h2 className="text-lg sm:text-2xl font-bold text-primary mb-2">
                {order.statusLabel}
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">{order.statusMessage}</p>
              {order.eta && (
                <p className="mt-3 inline-flex items-center gap-2 text-xs sm:text-sm font-medium">
                  <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary" />
                  Estimated: {order.eta}
                </p>
              )}
            </div>

            {order.rejectionReason && (
              <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3 sm:p-4">
                <p className="text-xs sm:text-sm font-medium text-destructive mb-1">Reason</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {order.rejectionReason}
                </p>
              </div>
            )}

            <OrderReviewForm order={order} phone={phone} />

            <div>
              <h3 className="font-semibold text-sm sm:text-base mb-3">Order details</h3>
              <div className="theme-card rounded-2xl border border-border bg-card divide-y divide-border">
                {order.items.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-start sm:items-center justify-between gap-3 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="break-words">{item.name}</span>{" "}
                      <span className="text-muted-foreground whitespace-nowrap">× {item.qty}</span>
                      {item.addons?.length ? (
                        <span className="block text-muted-foreground break-words">+ {item.addons.join(", ")}</span>
                      ) : null}
                      {item.includedItems?.length ? (
                        <span className="block text-muted-foreground break-words">Includes: {item.includedItems.join(", ")}</span>
                      ) : null}
                      {item.meals?.length ? (
                        <span className="block text-muted-foreground break-words">Make it Meal: {item.meals.join(", ")}</span>
                      ) : null}
                    </span>
                    <span className="font-medium tabular-nums shrink-0">
                      {formatCurrency(item.price * item.qty)}
                    </span>
                  </div>
                ))}
                {order.shippingFee != null &&
                  (order.deliveryType?.toLowerCase() === "delivery" || order.shippingFee > 0) && (
                    <div className="flex items-center justify-between gap-3 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm">
                      <span>Delivery charges</span>
                      <span className="font-medium tabular-nums">{formatCurrency(order.shippingFee)}</span>
                    </div>
                  )}
                <div className="flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3 font-semibold text-sm sm:text-base">
                  <span>Total</span>
                  <span className="text-primary tabular-nums">{formatCurrency(order.total)}</span>
                </div>
              </div>
              <p className="text-[10px] sm:text-xs text-muted-foreground mt-2">
                Placed {formatDateTime(order.createdAt)}
              </p>
            </div>

            {(order.deliveryType || order.payment) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-xs sm:text-sm">
                {order.deliveryType && (
                  <div className="theme-card rounded-xl border border-border bg-card p-3 sm:p-4">
                    <p className="text-muted-foreground mb-1">Delivery</p>
                    <p className="font-medium capitalize">{order.deliveryType}</p>
                    {order.deliveryType === "pickup" && order.branch && (
                      <p className="break-words">{order.branch}</p>
                    )}
                    {order.deliveryType === "delivery" && order.address && (
                      <p className="break-words">{order.address}</p>
                    )}
                    {order.landmark && (
                      <p className="text-muted-foreground break-words">Near {order.landmark}</p>
                    )}
                  </div>
                )}
                {order.payment && (
                  <div className="theme-card rounded-xl border border-border bg-card p-3 sm:p-4">
                    <p className="text-muted-foreground mb-1">Payment</p>
                    <p className="font-medium capitalize">{order.payment}</p>
                  </div>
                )}
              </div>
            )}

            {order.instructions && (
              <div className="theme-card rounded-xl border border-border bg-card p-3 sm:p-4 text-xs sm:text-sm">
                <p className="text-muted-foreground mb-1">Instructions</p>
                <p className="break-words">{order.instructions}</p>
              </div>
            )}
          </div>
        </div>

        <div className="text-center mt-5 sm:mt-6">
          <Link
            to="/"
            className="text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            ← Back to menu
          </Link>
        </div>
      </div>
    </div>
  );
}