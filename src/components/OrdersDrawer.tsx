import React from 'react';
import { Package, X } from 'lucide-react';
import type { OrderRecord } from '../types/shop';

interface OrdersDrawerProps {
  open: boolean;
  orders: OrderRecord[];
  onClose: () => void;
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const OrdersDrawer: React.FC<OrdersDrawerProps> = ({ open, orders, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Order History"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-emerald-400" />
            <h2 className="text-base font-semibold font-sans">
              Your Orders ({orders.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Close orders"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {orders.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              No orders placed yet. Complete checkout from your cart to track orders here.
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold font-mono text-slate-900">{order.id}</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {formatDate(order.createdAt)}
                      {order.paymentMethod ? ` · ${order.paymentMethod}` : ''}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      order.status === 'synced' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {order.status === 'synced' ? `Synced (${order.syncedVia})` : 'Queued Offline'}
                  </span>
                </div>

                <ul className="border-t border-slate-100 pt-2 space-y-1 text-xs text-slate-700">
                  {order.items.map((item, idx) => (
                    <li
                      key={`${order.id}-${idx}`}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        {item.name}
                        {item.variantName ? ` (${item.variantName})` : ''} × {item.quantity}
                      </span>
                      <span className="font-medium tabular-nums shrink-0">
                        ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                    </li>
                  ))}
                </ul>

                {(order.customerName || order.address) && (
                  <div className="border-t border-slate-100 pt-2 text-[11px] text-slate-500 leading-relaxed">
                    {order.customerName && <span className="font-medium text-slate-700">{order.customerName}</span>}
                    {order.phone && <span> · {order.phone}</span>}
                    {order.address && <div className="mt-0.5">{order.address}</div>}
                  </div>
                )}

                <div className="border-t border-slate-100 pt-2 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Order Total</span>
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    ₹{order.total.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
