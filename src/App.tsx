import { useCallback, useEffect, useMemo, useState } from 'react';
import { Cpu, Package, RefreshCw, ShoppingBag, Wifi, WifiOff } from 'lucide-react';
import { CartDrawer } from './components/CartDrawer';
import { OrdersDrawer } from './components/OrdersDrawer';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StoreView } from './components/StoreView';
import { SyncDrawer } from './components/SyncDrawer';
import { PRODUCT_BY_ID } from './data/products';
import { useOnlineStatus } from './hooks/usePWA';
import {
  loadAppState,
  saveCart,
  saveLogs,
  saveOrders,
  saveQueue,
  saveServerSnapshot,
} from './lib/idb';
import type {
  CartItem,
  OfflineAction,
  OrderRecord,
  PaymentMethod,
  Product,
  ServerRecord,
  SyncEngineMode,
  SyncLogEntry,
} from './types/shop';
import { computeTextChecksum, runSyncReconciliation } from './wasm/syncEngine';

export default function App() {
  const browserOnline = useOnlineStatus();
  const [simulateOffline, setSimulateOffline] = useState(false);
  const isEffectivelyOnline = browserOnline && !simulateOffline;

  const [engine, setEngine] = useState<SyncEngineMode>('WASM');
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [queue, setQueue] = useState<OfflineAction[]>([]);
  const [serverSnapshot, setServerSnapshot] = useState<ServerRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [logs, setLogs] = useState<SyncLogEntry[]>([]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    let active = true;
    loadAppState()
      .then((data) => {
        if (!active) return;
        const validCart = data.cart.filter((item) => PRODUCT_BY_ID.has(item.productId));
        setCart(validCart);
        setQueue(data.queue);
        setServerSnapshot(data.serverSnapshot);
        setOrders(data.orders);
        setLogs(data.logs);
        setReady(true);
      })
      .catch(() => {
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const pendingCount = useMemo(
    () => queue.filter((a) => a.status !== 'synced').length,
    [queue]
  );

  const performSync = useCallback(
    async (
      overrideQueue?: OfflineAction[],
      overrideCart?: CartItem[],
      overrideSnapshot?: ServerRecord[],
      overrideOrders?: OrderRecord[]
    ) => {
      const targetQueue = overrideQueue ?? queue;
      const targetCart = overrideCart ?? cart;
      const targetSnapshot = overrideSnapshot ?? serverSnapshot;
      const targetOrders = overrideOrders ?? orders;

      const pending = targetQueue.filter((a) => a.status !== 'synced');
      if (pending.length === 0) return;

      setIsSyncing(true);
      try {
        const result = await runSyncReconciliation({
          engine,
          actions: pending,
          cart: targetCart,
          serverSnapshot: targetSnapshot,
        });

        const updatedQueue = targetQueue.map((a) => ({ ...a, status: 'synced' as const }));
        const updatedOrders = targetOrders.map((o) =>
          o.status === 'queued' ? { ...o, status: 'synced' as const, syncedVia: engine } : o
        );
        const updatedLogs = [result.log, ...logs].slice(0, 30);

        setCart(result.nextCart);
        setServerSnapshot(result.nextSnapshot);
        setQueue(updatedQueue);
        setOrders(updatedOrders);
        setLogs(updatedLogs);

        await Promise.all([
          saveCart(result.nextCart),
          saveServerSnapshot(result.nextSnapshot),
          saveQueue(updatedQueue),
          saveOrders(updatedOrders),
          saveLogs(updatedLogs),
        ]);

        const conflictNote =
          result.log.conflictsResolved > 0
            ? ` · ${result.log.conflictsResolved} conflict(s) resolved`
            : '';
        setNotice(
          `Synced ${pending.length} action(s) via ${engine} in ${result.log.durationMs.toFixed(2)} ms${conflictNote}.`
        );
      } finally {
        setIsSyncing(false);
      }
    },
    [queue, cart, serverSnapshot, orders, logs, engine]
  );

  // Auto-sync queued changes when reconnected
  useEffect(() => {
    if (ready && isEffectivelyOnline && pendingCount > 0 && !isSyncing) {
      const timer = window.setTimeout(() => {
        void performSync();
      }, 400);
      return () => window.clearTimeout(timer);
    }
  }, [ready, isEffectivelyOnline, pendingCount, isSyncing, performSync]);

  const handleAddToCart = async (product: Product, variantName: string) => {
    const now = Date.now();
    const existing = cart.find((i) => i.productId === product.id);
    const nextQty = existing ? Math.min(product.stock, existing.quantity + 1) : 1;
    const nextCart: CartItem[] = existing
      ? cart.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: nextQty, variantName, updatedAt: now, version: i.version + 1 }
            : i
        )
      : [
          ...cart,
          {
            productId: product.id,
            quantity: 1,
            priceAtAdd: product.price,
            variantName,
            updatedAt: now,
            version: 1,
          },
        ];

    const checksum = await computeTextChecksum(`ADD:${product.id}:${nextQty}:${now}`);
    const action: OfflineAction = {
      id: `act-${now}-${product.id}`,
      type: existing ? 'UPDATE_QTY' : 'ADD_ITEM',
      productId: product.id,
      productName: `${product.name} (${variantName})`,
      category: product.category,
      quantity: nextQty,
      price: product.price,
      timestamp: now,
      priority: 'Normal',
      priorityScore: 50,
      checksum,
      status: 'pending',
    };

    const nextQueue = [action, ...queue];
    setCart(nextCart);
    setQueue(nextQueue);
    await Promise.all([saveCart(nextCart), saveQueue(nextQueue)]);

    if (isEffectivelyOnline) {
      await performSync(nextQueue, nextCart, serverSnapshot, orders);
    } else {
      setNotice(`Offline: saved "${product.name}" locally in IndexedDB.`);
    }
  };

  const handleUpdateQty = async (productId: number, delta: number) => {
    const product = PRODUCT_BY_ID.get(productId);
    const existing = cart.find((i) => i.productId === productId);
    if (!product || !existing) return;

    const newQty = existing.quantity + delta;
    if (newQty <= 0) {
      await handleRemove(productId);
      return;
    }

    const cappedQty = Math.min(product.stock, newQty);
    const now = Date.now();
    const nextCart = cart.map((i) =>
      i.productId === productId
        ? { ...i, quantity: cappedQty, updatedAt: now, version: i.version + 1 }
        : i
    );

    const checksum = await computeTextChecksum(`UPD:${productId}:${cappedQty}:${now}`);
    const action: OfflineAction = {
      id: `act-${now}-${productId}`,
      type: 'UPDATE_QTY',
      productId,
      productName: product.name,
      category: product.category,
      quantity: cappedQty,
      price: product.price,
      timestamp: now,
      priority: 'Normal',
      priorityScore: 50,
      checksum,
      status: 'pending',
    };

    const nextQueue = [action, ...queue];
    setCart(nextCart);
    setQueue(nextQueue);
    await Promise.all([saveCart(nextCart), saveQueue(nextQueue)]);

    if (isEffectivelyOnline) {
      await performSync(nextQueue, nextCart, serverSnapshot, orders);
    }
  };

  const handleRemove = async (productId: number) => {
    const product = PRODUCT_BY_ID.get(productId);
    const now = Date.now();
    const nextCart = cart.filter((i) => i.productId !== productId);
    const checksum = await computeTextChecksum(`REM:${productId}:${now}`);
    const action: OfflineAction = {
      id: `act-${now}-${productId}`,
      type: 'REMOVE_ITEM',
      productId,
      productName: product?.name ?? `Item #${productId}`,
      category: product?.category,
      quantity: 0,
      timestamp: now,
      priority: 'Normal',
      priorityScore: 50,
      checksum,
      status: 'pending',
    };

    const nextQueue = [action, ...queue];
    setCart(nextCart);
    setQueue(nextQueue);
    await Promise.all([saveCart(nextCart), saveQueue(nextQueue)]);

    if (isEffectivelyOnline) {
      await performSync(nextQueue, nextCart, serverSnapshot, orders);
    }
  };

  const handlePlaceOrder = async (details: {
    customerName: string;
    phone: string;
    address: string;
    paymentMethod: PaymentMethod;
  }): Promise<OrderRecord | null> => {
    if (cart.length === 0) return null;
    const now = Date.now();
    const items = cart.map((ci) => {
      const p = PRODUCT_BY_ID.get(ci.productId);
      return {
        productId: ci.productId,
        name: p?.name ?? `Item #${ci.productId}`,
        quantity: ci.quantity,
        price: p?.price ?? ci.priceAtAdd,
        variantName: ci.variantName,
      };
    });
    const total = items.reduce((s, i) => s + i.price * i.quantity, 0);

    const order: OrderRecord = {
      id: `ORD-${String(now).slice(-6)}`,
      items,
      total,
      customerName: details.customerName,
      phone: details.phone,
      address: details.address,
      paymentMethod: details.paymentMethod,
      createdAt: now,
      status: isEffectivelyOnline ? 'synced' : 'queued',
      syncedVia: engine,
    };

    const checksum = await computeTextChecksum(`ORDER:${order.id}:${total}`);
    const action: OfflineAction = {
      id: `act-ord-${now}`,
      type: 'PLACE_ORDER',
      productName: `Order ${order.id} (${items.length} items)`,
      price: total,
      timestamp: now,
      priority: 'High',
      priorityScore: 98,
      checksum,
      status: 'pending',
    };

    const nextOrders = [order, ...orders];
    const nextQueue = [action, ...queue];
    setCart([]);
    setOrders(nextOrders);
    setQueue(nextQueue);

    await Promise.all([saveCart([]), saveOrders(nextOrders), saveQueue(nextQueue)]);

    if (isEffectivelyOnline) {
      await performSync(nextQueue, [], serverSnapshot, nextOrders);
    } else {
      setNotice(`Order ${order.id} queued offline. Reconnect to sync.`);
    }
    return order;
  };

  const handleSimulateConflict = async () => {
    const now = Date.now();
    let workingCart = [...cart];
    let targetItem = workingCart[0];
    if (!targetItem) {
      const p = PRODUCT_BY_ID.get(1)!;
      targetItem = {
        productId: p.id,
        quantity: 6,
        priceAtAdd: p.price,
        variantName: p.variants[0]?.name,
        updatedAt: now - 5000,
        version: 1,
      };
      workingCart = [targetItem];
    } else {
      targetItem = { ...targetItem, quantity: Math.max(targetItem.quantity, 6), updatedAt: now - 5000 };
      workingCart = workingCart.map((c) => (c.productId === targetItem.productId ? targetItem : c));
    }

    const product = PRODUCT_BY_ID.get(targetItem.productId)!;
    const nextSnapshot = serverSnapshot.map((rec) =>
      rec.productId === targetItem.productId
        ? {
            ...rec,
            cartQty: 2,
            stock: 4,
            version: targetItem.version + 2,
            updatedAt: now,
          }
        : rec
    );

    const checksum = await computeTextChecksum(`CONF:${product.id}:${now}`);
    const action: OfflineAction = {
      id: `act-conf-${now}`,
      type: 'UPDATE_QTY',
      productId: product.id,
      productName: `${product.name} (conflict test)`,
      category: product.category,
      quantity: targetItem.quantity,
      timestamp: now,
      priority: 'High',
      priorityScore: 95,
      checksum,
      status: 'pending',
    };

    const nextQueue = [action, ...queue];
    setSimulateOffline(true);
    setCart(workingCart);
    setServerSnapshot(nextSnapshot);
    setQueue(nextQueue);
    await Promise.all([saveCart(workingCart), saveServerSnapshot(nextSnapshot), saveQueue(nextQueue)]);

    setNotice(
      `Conflict injected for ${product.name} (local qty ${targetItem.quantity} vs server stock 4). Press Sync Queue.`
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6FB] text-slate-900">
      <header className="sticky top-0 z-30 bg-[#0F172A] text-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            SyncCart
          </span>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => {
                const next = !simulateOffline;
                setSimulateOffline(next);
                setNotice(
                  next
                    ? 'Offline mode active. Actions queue in IndexedDB.'
                    : browserOnline
                    ? 'Back online. Syncing queued actions via ' + engine + '...'
                    : 'Your device is currently offline.'
                );
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isEffectivelyOnline
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : 'border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
              }`}
            >
              {isEffectivelyOnline ? (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Offline</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSyncOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
              title="Open WebAssembly Sync Engine & Benchmark"
            >
              {isSyncing ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-400" />
              ) : (
                <Cpu className="w-3.5 h-3.5 text-sky-400" />
              )}
              <span className="hidden md:inline">Sync</span>
              {pendingCount > 0 && <span className="text-amber-300">({pendingCount})</span>}
            </button>

            <button
              type="button"
              onClick={() => setOrdersOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              <Package className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Orders</span>
              {orders.length > 0 && <span>({orders.length})</span>}
            </button>

            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Cart ({totalCartItems})
            </button>
          </div>
        </div>
      </header>

      {notice && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-900 flex items-center justify-between gap-4">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-indigo-600 hover:text-indigo-900 cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {!ready ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Loading SyncCart...
          </div>
        ) : (
          <StoreView
            cart={cart}
            isEffectivelyOnline={isEffectivelyOnline}
            onAddToCart={(p, variantName) => void handleAddToCart(p, variantName)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-semibold text-slate-800">SyncCart</span>
          <span>Offline-first PWA · IndexedDB · WebAssembly Sync Engine</span>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        cart={cart}
        isEffectivelyOnline={isEffectivelyOnline}
        onClose={() => setCartOpen(false)}
        onUpdateQty={(id, delta) => void handleUpdateQty(id, delta)}
        onRemove={(id) => void handleRemove(id)}
        onPlaceOrder={handlePlaceOrder}
        onOpenOrders={() => setOrdersOpen(true)}
      />

      <OrdersDrawer
        open={ordersOpen}
        orders={orders}
        onClose={() => setOrdersOpen(false)}
      />

      <SyncDrawer
        open={syncOpen}
        engine={engine}
        queue={queue}
        logs={logs}
        isSyncing={isSyncing}
        onClose={() => setSyncOpen(false)}
        onChangeEngine={setEngine}
        onSyncNow={() => void performSync()}
        onSimulateConflict={() => void handleSimulateConflict()}
      />
    </div>
  );
}
