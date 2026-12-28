import { PRODUCTS } from '../data/products';
import type {
  BehaviorProfile,
  CartItem,
  OfflineAction,
  OrderRecord,
  ServerRecord,
  SyncLogEntry,
} from '../types/shop';

const DB_NAME = 'shopsync_pwa_db';
const DB_VERSION = 1;

const STORES = {
  cart: 'cart',
  queue: 'queue',
  server: 'server_snapshot',
  orders: 'orders',
  logs: 'sync_logs',
  meta: 'meta',
} as const;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.cart)) {
        db.createObjectStore(STORES.cart, { keyPath: 'productId' });
      }
      if (!db.objectStoreNames.contains(STORES.queue)) {
        db.createObjectStore(STORES.queue, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.server)) {
        db.createObjectStore(STORES.server, { keyPath: 'productId' });
      }
      if (!db.objectStoreNames.contains(STORES.orders)) {
        db.createObjectStore(STORES.orders, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.logs)) {
        db.createObjectStore(STORES.logs, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function replaceAll<T>(storeName: string, items: T[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.meta, 'readonly');
    const store = tx.objectStore(STORES.meta);
    const req = store.get(key);
    req.onsuccess = () => {
      resolve(req.result ? (req.result.value as T) : fallback);
    };
    req.onerror = () => reject(req.error);
  });
}

async function setMeta<T>(key: string, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.meta, 'readwrite');
    tx.objectStore(STORES.meta).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function createInitialServerSnapshot(): ServerRecord[] {
  const now = Date.now();
  return PRODUCTS.map((p) => ({
    productId: p.id,
    price: p.price,
    stock: p.stock,
    cartQty: 0,
    updatedAt: now,
    version: 1,
  }));
}

export const EMPTY_BEHAVIOR: BehaviorProfile = {
  views: {},
  adds: {},
  lastInteraction: {},
};

export async function loadAppState(): Promise<{
  cart: CartItem[];
  queue: OfflineAction[];
  serverSnapshot: ServerRecord[];
  orders: OrderRecord[];
  logs: SyncLogEntry[];
  behavior: BehaviorProfile;
}> {
  const [cart, queue, serverSnapshot, orders, logs, behavior] = await Promise.all([
    getAll<CartItem>(STORES.cart),
    getAll<OfflineAction>(STORES.queue),
    getAll<ServerRecord>(STORES.server),
    getAll<OrderRecord>(STORES.orders),
    getAll<SyncLogEntry>(STORES.logs),
    getMeta<BehaviorProfile>('behavior', EMPTY_BEHAVIOR),
  ]);

  let snapshot = serverSnapshot;
  if (snapshot.length === 0) {
    snapshot = createInitialServerSnapshot();
    await replaceAll(STORES.server, snapshot);
  }

  return {
    cart,
    queue: queue.sort((a, b) => b.timestamp - a.timestamp),
    serverSnapshot: snapshot,
    orders: orders.sort((a, b) => b.createdAt - a.createdAt),
    logs: logs.sort((a, b) => b.timestamp - a.timestamp),
    behavior,
  };
}

export async function saveCart(cart: CartItem[]) {
  await replaceAll(STORES.cart, cart);
}

export async function saveQueue(queue: OfflineAction[]) {
  await replaceAll(STORES.queue, queue);
}

export async function saveServerSnapshot(snapshot: ServerRecord[]) {
  await replaceAll(STORES.server, snapshot);
}

export async function saveOrders(orders: OrderRecord[]) {
  await replaceAll(STORES.orders, orders);
}

export async function saveLogs(logs: SyncLogEntry[]) {
  await replaceAll(STORES.logs, logs.slice(0, 30));
}

export async function saveBehavior(behavior: BehaviorProfile) {
  await setMeta('behavior', behavior);
}

export async function resetDatabase() {
  await Promise.all([
    replaceAll(STORES.cart, []),
    replaceAll(STORES.queue, []),
    replaceAll(STORES.server, createInitialServerSnapshot()),
    replaceAll(STORES.orders, []),
    replaceAll(STORES.logs, []),
    setMeta('behavior', EMPTY_BEHAVIOR),
  ]);
}
