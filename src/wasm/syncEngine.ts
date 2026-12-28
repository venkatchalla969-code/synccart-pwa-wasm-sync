import { buildSyncWasmBytes } from './wasmBuilder';
import type {
  BehaviorProfile,
  BenchmarkSummary,
  CartItem,
  Category,
  ConflictDetail,
  OfflineAction,
  ServerRecord,
  SyncEngineMode,
  SyncLogEntry,
  SyncPriority,
} from '../types/shop';
import { PRODUCT_BY_ID } from '../data/products';

interface SyncWasmExports {
  memory: WebAssembly.Memory;
  fnv1a_hash: (ptr: number, len: number) => number;
  diff_records: (basePtr: number, localPtr: number, count: number, outPtr: number) => number;
  rle_compress: (srcPtr: number, len: number, dstPtr: number) => number;
  resolve_conflict: (
    localTs: number,
    serverTs: number,
    localQty: number,
    serverQty: number,
    stockCap: number
  ) => number;
}

let cachedExports: SyncWasmExports | null = null;
let cachedBinarySize = 0;

export async function getWasmModule(): Promise<{ exports: SyncWasmExports; binarySize: number }> {
  if (cachedExports) {
    return { exports: cachedExports, binarySize: cachedBinarySize };
  }
  const bytes = buildSyncWasmBytes();
  cachedBinarySize = bytes.byteLength;
  const wasmBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const { instance } = await WebAssembly.instantiate(wasmBuffer, {});
  cachedExports = instance.exports as unknown as SyncWasmExports;
  return { exports: cachedExports, binarySize: cachedBinarySize };
}

function ensureMemoryCapacity(memory: WebAssembly.Memory, requiredBytes: number) {
  const current = memory.buffer.byteLength;
  if (requiredBytes > current) {
    const pagesNeeded = Math.ceil((requiredBytes - current) / 65536);
    memory.grow(pagesNeeded);
  }
}

// =========================================================================
// Pure JavaScript Reference Implementations (for comparison & benchmark)
// =========================================================================

export function fnv1aHashJS(bytes: Uint8Array, length = bytes.length): number {
  let hash = 0x811c9dc5 | 0;
  for (let i = 0; i < length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return hash | 0;
}

export function diffRecordsJS(base: Int32Array, local: Int32Array, out: Uint8Array): number {
  let changed = 0;
  const count = base.length;
  for (let i = 0; i < count; i++) {
    const b = base[i];
    const l = local[i];
    if (b !== l) {
      if (b === 0) out[i] = 1; // added
      else if (l === 0) out[i] = 3; // removed
      else out[i] = 2; // updated
      changed++;
    } else {
      out[i] = 0;
    }
  }
  return changed;
}

export function rleCompressJS(src: Uint8Array, len: number, dst: Uint8Array): number {
  let i = 0;
  let out = 0;
  while (i < len) {
    const val = src[i];
    let run = 1;
    i++;
    while (i < len && run < 255 && src[i] === val) {
      run++;
      i++;
    }
    dst[out] = run;
    dst[out + 1] = val;
    out += 2;
  }
  return out;
}

export function resolveConflictJS(
  localTs: number,
  serverTs: number,
  localQty: number,
  serverQty: number,
  stockCap: number
): number {
  let chosen = (localTs >>> 0) >= (serverTs >>> 0) ? localQty : serverQty;
  if (chosen < 0) chosen = 0;
  if (chosen > stockCap) chosen = stockCap;
  return chosen;
}

export function toHex32(val: number): string {
  return '0x' + (val >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

export async function computeTextChecksum(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  try {
    const { exports } = await getWasmModule();
    ensureMemoryCapacity(exports.memory, encoded.length + 64);
    const view = new Uint8Array(exports.memory.buffer, 0, encoded.length);
    view.set(encoded);
    return toHex32(exports.fnv1a_hash(0, encoded.length));
  } catch {
    return toHex32(fnv1aHashJS(encoded));
  }
}

// =========================================================================
// Behavior-Based Sync Priority Scorer (Client-side Personalization Layer)
// =========================================================================

export function scoreCategoryPriority(
  category: Category | undefined,
  behavior: BehaviorProfile
): { priority: SyncPriority; score: number } {
  if (!category) return { priority: 'Normal', score: 50 };
  const views = behavior.views[category] ?? 0;
  const adds = behavior.adds[category] ?? 0;
  const last = behavior.lastInteraction[category] ?? 0;
  const minutesSince = last > 0 ? Math.max(0, (Date.now() - last) / 60000) : 120;
  const recencyBonus = Math.max(0, 30 - minutesSince);
  const rawScore = Math.min(100, Math.round(views * 6 + adds * 18 + recencyBonus));

  if (rawScore >= 60) return { priority: 'High', score: rawScore };
  if (rawScore >= 25) return { priority: 'Normal', score: rawScore };
  return { priority: 'Low', score: Math.max(10, rawScore) };
}

export function getTopRecommendedCategories(behavior: BehaviorProfile): Category[] {
  const categories: Category[] = ['Electronics', 'Accessories', 'Essentials'];
  return [...categories].sort((a, b) => {
    const sa = scoreCategoryPriority(a, behavior).score;
    const sb = scoreCategoryPriority(b, behavior).score;
    return sb - sa;
  });
}

// =========================================================================
// Real Offline Sync & Conflict Reconciliation Engine
// =========================================================================

export async function runSyncReconciliation(params: {
  engine: SyncEngineMode;
  actions: OfflineAction[];
  cart: CartItem[];
  serverSnapshot: ServerRecord[];
}): Promise<{
  nextCart: CartItem[];
  nextSnapshot: ServerRecord[];
  log: SyncLogEntry;
}> {
  const { engine, actions, cart, serverSnapshot } = params;
  const t0 = performance.now();

  const snapshotMap = new Map<number, ServerRecord>();
  for (const rec of serverSnapshot) {
    snapshotMap.set(rec.productId, { ...rec });
  }
  const cartMap = new Map<number, CartItem>();
  for (const item of cart) {
    cartMap.set(item.productId, { ...item });
  }

  // Sort pending queue by shopper behavior priority score (descending), then timestamp
  const orderedActions = [...actions].sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    return a.timestamp - b.timestamp;
  });

  // Pack arrays of base server quantities vs local cart quantities
  const productIds = Array.from(snapshotMap.keys()).sort((a, b) => a - b);
  const count = productIds.length;
  const baseArr = new Int32Array(count);
  const localArr = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    const pid = productIds[i];
    baseArr[i] = snapshotMap.get(pid)?.cartQty ?? 0;
    localArr[i] = cartMap.get(pid)?.quantity ?? 0;
  }

  // Build serialized delta buffer (repeated record headers + action bytes)
  const payloadText = JSON.stringify({
    actions: orderedActions.map((a) => ({
      t: a.type,
      p: a.productId,
      q: a.quantity,
      pr: a.priority,
    })),
    diffs: Array.from(localArr),
  });
  const payloadBytes = new TextEncoder().encode(payloadText);

  let diffCount = 0;
  let compressedBytes = 0;
  let checksumInt = 0;
  const diffCodes = new Uint8Array(count);

  const conflicts: ConflictDetail[] = [];

  if (engine === 'WASM') {
    const { exports } = await getWasmModule();
    const basePtr = 0;
    const localPtr = basePtr + count * 4;
    const outPtr = localPtr + count * 4;
    const payloadPtr = outPtr + count + 64;
    const compressedPtr = payloadPtr + payloadBytes.length + 64;
    const needed = compressedPtr + payloadBytes.length * 2 + 128;
    ensureMemoryCapacity(exports.memory, needed);

    new Int32Array(exports.memory.buffer, basePtr, count).set(baseArr);
    new Int32Array(exports.memory.buffer, localPtr, count).set(localArr);
    diffCount = exports.diff_records(basePtr, localPtr, count, outPtr);
    diffCodes.set(new Uint8Array(exports.memory.buffer, outPtr, count));

    new Uint8Array(exports.memory.buffer, payloadPtr, payloadBytes.length).set(payloadBytes);
    checksumInt = exports.fnv1a_hash(payloadPtr, payloadBytes.length);
    compressedBytes = exports.rle_compress(payloadPtr, payloadBytes.length, compressedPtr);

    // Resolve any version conflicts (e.g., server snapshot updated more recently or stock capped)
    for (let i = 0; i < count; i++) {
      const pid = productIds[i];
      const serverRec = snapshotMap.get(pid)!;
      const localItem = cartMap.get(pid);
      const localQty = localItem?.quantity ?? 0;
      const localVer = localItem?.version ?? 0;
      if (localItem && (serverRec.version > localVer || localQty > serverRec.stock)) {
        const resolved = exports.resolve_conflict(
          Math.floor(localItem.updatedAt / 1000),
          Math.floor(serverRec.updatedAt / 1000),
          localQty,
          serverRec.cartQty,
          serverRec.stock
        );
        if (resolved !== localQty || serverRec.version > localVer) {
          const product = PRODUCT_BY_ID.get(pid);
          conflicts.push({
            productId: pid,
            productName: product?.name ?? `Item #${pid}`,
            localQty,
            serverQty: serverRec.cartQty,
            resolvedQty: resolved,
            reason:
              localQty > serverRec.stock
                ? `Capped to available server stock (${serverRec.stock}).`
                : serverRec.updatedAt > localItem.updatedAt
                ? 'Server had newer timestamp (Last-Write-Wins).'
                : 'Client had newer timestamp (kept local update).',
          });
          if (resolved <= 0) {
            cartMap.delete(pid);
          } else {
            cartMap.set(pid, {
              ...localItem,
              quantity: resolved,
              priceAtAdd: serverRec.price,
              version: Math.max(localVer, serverRec.version) + 1,
            });
          }
        }
      }
      serverRec.cartQty = cartMap.get(pid)?.quantity ?? 0;
      serverRec.version = Math.max(serverRec.version, cartMap.get(pid)?.version ?? 0);
      serverRec.updatedAt = Date.now();
    }
  } else {
    diffCount = diffRecordsJS(baseArr, localArr, diffCodes);
    checksumInt = fnv1aHashJS(payloadBytes);
    const dst = new Uint8Array(payloadBytes.length * 2 + 16);
    compressedBytes = rleCompressJS(payloadBytes, payloadBytes.length, dst);

    for (let i = 0; i < count; i++) {
      const pid = productIds[i];
      const serverRec = snapshotMap.get(pid)!;
      const localItem = cartMap.get(pid);
      const localQty = localItem?.quantity ?? 0;
      const localVer = localItem?.version ?? 0;
      if (localItem && (serverRec.version > localVer || localQty > serverRec.stock)) {
        const resolved = resolveConflictJS(
          Math.floor(localItem.updatedAt / 1000),
          Math.floor(serverRec.updatedAt / 1000),
          localQty,
          serverRec.cartQty,
          serverRec.stock
        );
        if (resolved !== localQty || serverRec.version > localVer) {
          const product = PRODUCT_BY_ID.get(pid);
          conflicts.push({
            productId: pid,
            productName: product?.name ?? `Item #${pid}`,
            localQty,
            serverQty: serverRec.cartQty,
            resolvedQty: resolved,
            reason:
              localQty > serverRec.stock
                ? `Capped to available server stock (${serverRec.stock}).`
                : serverRec.updatedAt > localItem.updatedAt
                ? 'Server had newer timestamp (Last-Write-Wins).'
                : 'Client had newer timestamp (kept local update).',
          });
          if (resolved <= 0) {
            cartMap.delete(pid);
          } else {
            cartMap.set(pid, {
              ...localItem,
              quantity: resolved,
              priceAtAdd: serverRec.price,
              version: Math.max(localVer, serverRec.version) + 1,
            });
          }
        }
      }
      serverRec.cartQty = cartMap.get(pid)?.quantity ?? 0;
      serverRec.version = Math.max(serverRec.version, cartMap.get(pid)?.version ?? 0);
      serverRec.updatedAt = Date.now();
    }
  }

  const durationMs = Math.max(0.01, performance.now() - t0);

  return {
    nextCart: Array.from(cartMap.values()),
    nextSnapshot: Array.from(snapshotMap.values()),
    log: {
      id: `sync-${Date.now()}`,
      timestamp: Date.now(),
      engine,
      actionsProcessed: orderedActions.length,
      diffCount,
      conflictsResolved: conflicts.length,
      rawBytes: payloadBytes.length,
      compressedBytes,
      durationMs: Number(durationMs.toFixed(3)),
      checksumHex: toHex32(checksumInt),
      conflicts,
    },
  };
}

// =========================================================================
// Live Browser Benchmark: Real WebAssembly vs Pure JavaScript
// =========================================================================

export async function runLiveBenchmark(params: {
  recordCount: number;
  mutationRate: number; // 0.1 to 0.8
  iterations: number;
}): Promise<BenchmarkSummary> {
  const { recordCount, mutationRate, iterations } = params;
  const { exports, binarySize } = await getWasmModule();

  // Deterministic dataset so repeated runs are fair & reproducible
  const base = new Int32Array(recordCount);
  const local = new Int32Array(recordCount);
  const step = Math.max(1, Math.round(1 / mutationRate));
  for (let i = 0; i < recordCount; i++) {
    const qty = (i % 5) + 1;
    base[i] = i % 7 === 0 ? 0 : qty;
    if (i % step === 0) {
      local[i] = i % 11 === 0 ? 0 : qty + ((i % 3) + 1);
    } else {
      local[i] = base[i];
    }
  }

  // Raw byte buffer representing repetitive catalog delta flags (ideal for RLE)
  const rawBytesLen = recordCount;
  const basePtr = 0;
  const localPtr = basePtr + recordCount * 4;
  const outPtr = localPtr + recordCount * 4;
  const dstPtr = outPtr + recordCount + 64;
  const totalMemory = dstPtr + rawBytesLen * 2 + 128;
  ensureMemoryCapacity(exports.memory, totalMemory);

  new Int32Array(exports.memory.buffer, basePtr, recordCount).set(base);
  new Int32Array(exports.memory.buffer, localPtr, recordCount).set(local);

  const jsOut = new Uint8Array(recordCount);
  const jsDst = new Uint8Array(rawBytesLen * 2 + 16);

  // Warmup (2 runs each to stabilize JIT & WASM tier-up)
  for (let w = 0; w < 2; w++) {
    exports.diff_records(basePtr, localPtr, recordCount, outPtr);
    exports.fnv1a_hash(outPtr, rawBytesLen);
    exports.rle_compress(outPtr, rawBytesLen, dstPtr);

    diffRecordsJS(base, local, jsOut);
    fnv1aHashJS(jsOut, rawBytesLen);
    rleCompressJS(jsOut, rawBytesLen, jsDst);
  }

  // Time WASM
  let wDiffTotal = 0;
  let wHashTotal = 0;
  let wCompTotal = 0;
  let wChanged = 0;
  let wHash = 0;
  let wCompLen = 0;

  for (let r = 0; r < iterations; r++) {
    const t0 = performance.now();
    wChanged = exports.diff_records(basePtr, localPtr, recordCount, outPtr);
    const t1 = performance.now();
    wHash = exports.fnv1a_hash(outPtr, rawBytesLen);
    const t2 = performance.now();
    wCompLen = exports.rle_compress(outPtr, rawBytesLen, dstPtr);
    const t3 = performance.now();
    wDiffTotal += t1 - t0;
    wHashTotal += t2 - t1;
    wCompTotal += t3 - t2;
  }

  // Time Pure JavaScript
  let jDiffTotal = 0;
  let jHashTotal = 0;
  let jCompTotal = 0;
  let jHash = 0;

  for (let r = 0; r < iterations; r++) {
    const t0 = performance.now();
    diffRecordsJS(base, local, jsOut);
    const t1 = performance.now();
    jHash = fnv1aHashJS(jsOut, rawBytesLen);
    const t2 = performance.now();
    rleCompressJS(jsOut, rawBytesLen, jsDst);
    const t3 = performance.now();
    jDiffTotal += t1 - t0;
    jHashTotal += t2 - t1;
    jCompTotal += t3 - t2;
  }

  const wasmDiff = wDiffTotal / iterations;
  const wasmHash = wHashTotal / iterations;
  const wasmComp = wCompTotal / iterations;
  const wasmTotal = wasmDiff + wasmHash + wasmComp;

  const jsDiff = jDiffTotal / iterations;
  const jsHash = jHashTotal / iterations;
  const jsComp = jCompTotal / iterations;
  const jsTotal = jsDiff + jsHash + jsComp;

  const checksumWasm = toHex32(wHash);
  const checksumJs = toHex32(jHash);

  return {
    recordCount,
    mutationRate,
    iterations,
    wasm: {
      diffMs: Number(wasmDiff.toFixed(3)),
      hashMs: Number(wasmHash.toFixed(3)),
      compressMs: Number(wasmComp.toFixed(3)),
      totalMs: Number(wasmTotal.toFixed(3)),
    },
    js: {
      diffMs: Number(jsDiff.toFixed(3)),
      hashMs: Number(jsHash.toFixed(3)),
      compressMs: Number(jsComp.toFixed(3)),
      totalMs: Number(jsTotal.toFixed(3)),
    },
    speedup: wasmTotal > 0 ? Number((jsTotal / wasmTotal).toFixed(2)) : 1,
    checksumWasm,
    checksumJs,
    checksumMatch: checksumWasm === checksumJs,
    rawBytes: rawBytesLen,
    compressedBytes: wCompLen,
    compressionRatio: rawBytesLen > 0 ? Number(((1 - wCompLen / rawBytesLen) * 100).toFixed(1)) : 0,
    wasmBinaryBytes: binarySize,
    changedRecords: wChanged,
    ranAt: Date.now(),
  };
}
