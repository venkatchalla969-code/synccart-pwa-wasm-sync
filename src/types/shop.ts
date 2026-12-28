export type Category = 'Electronics' | 'Accessories' | 'Essentials';

export interface ColorVariant {
  name: string;
  hex: string;
}

export interface Product {
  id: number;
  sku: string;
  brand: string;
  name: string;
  category: Category;
  price: number;
  mrp: number;
  rating: number;
  reviews: number;
  stock: number;
  deliveryText: string;
  shortDesc: string;
  variants: ColorVariant[];
  iconKey:
    | 'earbuds'
    | 'keyboard'
    | 'powerbank'
    | 'backpack'
    | 'stand'
    | 'lamp'
    | 'bottle'
    | 'notebook'
    | 'hoodie';
}

export interface CartItem {
  productId: number;
  quantity: number;
  priceAtAdd: number;
  variantName?: string;
  updatedAt: number;
  version: number;
}

export interface ServerRecord {
  productId: number;
  price: number;
  stock: number;
  cartQty: number;
  updatedAt: number;
  version: number;
}

export type ActionType = 'ADD_ITEM' | 'UPDATE_QTY' | 'REMOVE_ITEM' | 'PLACE_ORDER';

export type SyncPriority = 'High' | 'Normal' | 'Low';

export interface OfflineAction {
  id: string;
  type: ActionType;
  productId?: number;
  productName: string;
  category?: Category;
  quantity?: number;
  price?: number;
  timestamp: number;
  priority: SyncPriority;
  priorityScore: number;
  checksum: string;
  status: 'pending' | 'conflict' | 'synced';
}

export type PaymentMethod = 'UPI' | 'Card' | 'COD';

export interface OrderRecord {
  id: string;
  items: { productId: number; name: string; quantity: number; price: number; variantName?: string }[];
  total: number;
  customerName?: string;
  phone?: string;
  address?: string;
  paymentMethod?: PaymentMethod;
  createdAt: number;
  status: 'queued' | 'synced';
  syncedVia: 'WASM' | 'JS';
}

export interface ConflictDetail {
  productId: number;
  productName: string;
  localQty: number;
  serverQty: number;
  resolvedQty: number;
  reason: string;
}

export interface SyncLogEntry {
  id: string;
  timestamp: number;
  engine: 'WASM' | 'JS';
  actionsProcessed: number;
  diffCount: number;
  conflictsResolved: number;
  rawBytes: number;
  compressedBytes: number;
  durationMs: number;
  checksumHex: string;
  conflicts: ConflictDetail[];
}

export interface BehaviorProfile {
  views: Record<string, number>;
  adds: Record<string, number>;
  lastInteraction: Record<string, number>;
}

export interface PhaseTiming {
  diffMs: number;
  hashMs: number;
  compressMs: number;
  totalMs: number;
}

export interface BenchmarkSummary {
  recordCount: number;
  mutationRate: number;
  iterations: number;
  wasm: PhaseTiming;
  js: PhaseTiming;
  speedup: number;
  checksumWasm: string;
  checksumJs: string;
  checksumMatch: boolean;
  rawBytes: number;
  compressedBytes: number;
  compressionRatio: number;
  wasmBinaryBytes: number;
  changedRecords: number;
  ranAt: number;
}

export type SyncEngineMode = 'WASM' | 'JS';

export type ActiveTab = 'store' | 'queue' | 'benchmark' | 'about';
