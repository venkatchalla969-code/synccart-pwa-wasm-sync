import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { PRODUCT_BY_ID } from '../data/products';
import type { CartItem, OrderRecord, PaymentMethod } from '../types/shop';

interface CartDrawerProps {
  open: boolean;
  cart: CartItem[];
  isEffectivelyOnline: boolean;
  onClose: () => void;
  onUpdateQty: (productId: number, delta: number) => void;
  onRemove: (productId: number) => void;
  onPlaceOrder: (details: {
    customerName: string;
    phone: string;
    address: string;
    paymentMethod: PaymentMethod;
  }) => Promise<OrderRecord | null>;
  onOpenOrders: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  cart,
  isEffectivelyOnline,
  onClose,
  onUpdateQty,
  onRemove,
  onPlaceOrder,
  onOpenOrders,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const subtotal = cart.reduce((sum, item) => {
    const product = PRODUCT_BY_ID.get(item.productId);
    return sum + (product?.price ?? item.priceAtAdd) * item.quantity;
  }, 0);

  const mrpTotal = cart.reduce((sum, item) => {
    const product = PRODUCT_BY_ID.get(item.productId);
    return sum + (product?.mrp ?? item.priceAtAdd) * item.quantity;
  }, 0);

  const savings = Math.max(0, mrpTotal - subtotal);

  const handleClose = () => {
    setFormError(null);
    if (step === 'done') {
      setStep('cart');
      setConfirmedOrder(null);
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim() || !address.trim()) {
      setFormError('Please fill in your name, phone number, and delivery address.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const created = await onPlaceOrder({
        customerName: customerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        paymentMethod,
      });
      if (created) {
        setConfirmedOrder(created);
        setStep('done');
        setCustomerName('');
        setPhone('');
        setAddress('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Back to cart"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <ShoppingBag className="w-4 h-4 text-sky-400" />
            <h2 className="text-base font-semibold font-sans">
              {step === 'cart'
                ? `Your Cart (${cart.reduce((s, i) => s + i.quantity, 0)})`
                : step === 'checkout'
                ? 'Checkout'
                : 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: Cart */}
        {step === 'cart' && (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4 divide-y divide-slate-100">
              {cart.length === 0 ? (
                <div className="py-16 text-center text-sm text-slate-500">
                  Your cart is empty. Add items from SyncCart to get started.
                </div>
              ) : (
                cart.map((item) => {
                  const product = PRODUCT_BY_ID.get(item.productId);
                  if (!product) return null;
                  return (
                    <div key={item.productId} className="py-4 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-indigo-700">{product.brand}</div>
                        <h3 className="text-sm font-semibold text-slate-900 truncate">{product.name}</h3>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {item.variantName ? `${item.variantName} · ` : ''}₹{product.price.toLocaleString('en-IN')}{' '}
                          <span className="line-through text-slate-400">
                            ₹{product.mrp.toLocaleString('en-IN')}
                          </span>
                        </p>
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, -1)}
                            className="w-7 h-7 rounded-md border border-slate-300 flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
                            aria-label={`Decrease quantity of ${product.name}`}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-medium tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, 1)}
                            className="w-7 h-7 rounded-md border border-slate-300 flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
                            aria-label={`Increase quantity of ${product.name}`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemove(item.productId)}
                            className="ml-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                            aria-label={`Remove ${product.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                        ₹{(product.price * item.quantity).toLocaleString('en-IN')}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t border-slate-200 p-5 bg-slate-50 space-y-3">
              {savings > 0 && (
                <div className="flex items-center justify-between text-xs text-emerald-700 font-medium tabular-nums">
                  <span>You save on this order</span>
                  <span>− ₹{savings.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Total Amount</span>
                <span className="text-xl font-bold text-slate-900 tabular-nums">
                  ₹{subtotal.toLocaleString('en-IN')}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {isEffectivelyOnline
                  ? 'Free delivery included. Ready to reconcile with WebAssembly sync.'
                  : 'Offline mode active. Your order will be queued and synced automatically later.'}
              </p>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => setStep('checkout')}
                className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
            </div>
          </>
        )}

        {/* Step 2: Checkout Form */}
        {step === 'checkout' && (
          <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 flex flex-col overflow-y-auto">
            <div className="flex-1 px-5 py-5 space-y-4">
              {formError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="chk-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  id="chk-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ch. Venkat"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="chk-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="chk-address" className="block text-xs font-semibold text-slate-700 mb-1">
                  Delivery Address
                </label>
                <textarea
                  id="chk-address"
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Hostel / Street, City, PIN"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 resize-none"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Payment Method
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['UPI', 'Card', 'COD'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`rounded-lg border py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        paymentMethod === method
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 p-5 bg-slate-50 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Payable Total</span>
                <span className="text-xl font-bold text-slate-900 tabular-nums">
                  ₹{subtotal.toLocaleString('en-IN')}
                </span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Processing...'
                  : isEffectivelyOnline
                  ? `Place Order · ₹${subtotal.toLocaleString('en-IN')}`
                  : `Queue Order Offline · ₹${subtotal.toLocaleString('en-IN')}`}
              </button>
            </div>
          </form>
        )}

        {/* Step 3: Confirmation Receipt */}
        {step === 'done' && confirmedOrder && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <CheckCircle2 className="w-14 h-14 text-emerald-600" />
            <h3 className="mt-4 text-xl font-bold text-slate-900">
              {confirmedOrder.status === 'synced' ? 'Order Placed & Synced!' : 'Order Saved Offline'}
            </h3>
            <p className="mt-2 text-xs text-slate-600 max-w-xs leading-relaxed">
              {confirmedOrder.status === 'synced'
                ? `Reconciled via ${confirmedOrder.syncedVia} sync engine and recorded in your order history.`
                : 'Your order is queued safely in IndexedDB and will sync automatically when you reconnect.'}
            </p>
            <div className="mt-5 w-full rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-left space-y-1.5 tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">Order ID</span>
                <span className="font-mono font-semibold text-slate-900">{confirmedOrder.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment</span>
                <span className="font-medium text-slate-900">{confirmedOrder.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Amount</span>
                <span className="font-bold text-slate-900">
                  ₹{confirmedOrder.total.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
            <div className="mt-6 w-full flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenOrders();
                }}
                className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                View Order History
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
