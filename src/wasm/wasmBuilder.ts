// Real W3C WebAssembly binary encoder for the ShopSync offline sync engine.
// Generates a valid .wasm module at runtime with zero external compiler dependency.
//
// Exported interface:
//   memory: WebAssembly.Memory (initial 16 pages = 1 MiB, max 256 pages = 16 MiB)
//   fnv1a_hash(ptr: i32, len: i32) -> i32
//   diff_records(basePtr: i32, localPtr: i32, count: i32, outPtr: i32) -> i32
//   rle_compress(srcPtr: i32, len: i32, dstPtr: i32) -> i32
//   resolve_conflict(localTs: i32, serverTs: i32, localQty: i32, serverQty: i32, stockCap: i32) -> i32

const I32 = 0x7f;
const VOID = 0x40;

const OP = {
  block: 0x02,
  loop: 0x03,
  if: 0x04,
  else: 0x05,
  end: 0x0b,
  br: 0x0c,
  br_if: 0x0d,
  return: 0x0f,
  local_get: 0x20,
  local_set: 0x21,
  i32_load: 0x28,
  i32_load8_u: 0x2d,
  i32_store: 0x36,
  i32_store8: 0x3a,
  i32_const: 0x41,
  i32_eqz: 0x45,
  i32_eq: 0x46,
  i32_ne: 0x47,
  i32_lt_s: 0x48,
  i32_lt_u: 0x49,
  i32_gt_s: 0x4a,
  i32_ge_u: 0x4f,
  i32_add: 0x6a,
  i32_sub: 0x6b,
  i32_mul: 0x6c,
  i32_and: 0x71,
  i32_xor: 0x73,
  i32_shl: 0x74,
} as const;

function uleb128(value: number): number[] {
  const bytes: number[] = [];
  let v = value >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v !== 0) b |= 0x80;
    bytes.push(b);
  } while (v !== 0);
  return bytes;
}

function sleb128(value: number): number[] {
  const bytes: number[] = [];
  let v = value | 0;
  let more = true;
  while (more) {
    let b = v & 0x7f;
    v >>= 7;
    if ((v === 0 && (b & 0x40) === 0) || (v === -1 && (b & 0x40) !== 0)) {
      more = false;
    } else {
      b |= 0x80;
    }
    bytes.push(b);
  }
  return bytes;
}

function encodeString(str: string): number[] {
  const encoded = new TextEncoder().encode(str);
  return [...uleb128(encoded.length), ...encoded];
}

function encodeSection(id: number, payload: number[]): number[] {
  return [id, ...uleb128(payload.length), ...payload];
}

function encodeVec(items: number[][]): number[] {
  return [...uleb128(items.length), ...items.flat()];
}

function encodeFuncType(params: number[], results: number[]): number[] {
  return [0x60, ...uleb128(params.length), ...params, ...uleb128(results.length), ...results];
}

function encodeFuncBody(localGroups: [number, number][], body: number[]): number[] {
  const locals = encodeVec(localGroups.map(([count, type]) => [...uleb128(count), type]));
  const bytes = [...locals, ...body, OP.end];
  return [...uleb128(bytes.length), ...bytes];
}

function i32Const(n: number): number[] {
  return [OP.i32_const, ...sleb128(n)];
}

export function buildSyncWasmBytes(): Uint8Array {
  // Type section (id 1)
  const types = encodeVec([
    encodeFuncType([I32, I32], [I32]), // 0: fnv1a_hash(ptr, len) -> i32
    encodeFuncType([I32, I32, I32, I32], [I32]), // 1: diff_records(basePtr, localPtr, count, outPtr) -> i32
    encodeFuncType([I32, I32, I32], [I32]), // 2: rle_compress(srcPtr, len, dstPtr) -> i32
    encodeFuncType([I32, I32, I32, I32, I32], [I32]), // 3: resolve_conflict(localTs, serverTs, localQty, serverQty, stockCap) -> i32
  ]);

  // Function section (id 3): map func index -> type index
  const funcs = encodeVec([[0], [1], [2], [3]]);

  // Memory section (id 5): 1 memory, min=16 pages (1 MiB), max=256 pages (16 MiB)
  const memory = encodeVec([[0x01, ...uleb128(16), ...uleb128(256)]]);

  // Export section (id 7)
  const exports = encodeVec([
    [...encodeString('memory'), 0x02, 0x00],
    [...encodeString('fnv1a_hash'), 0x00, 0x00],
    [...encodeString('diff_records'), 0x00, 0x01],
    [...encodeString('rle_compress'), 0x00, 0x02],
    [...encodeString('resolve_conflict'), 0x00, 0x03],
  ]);

  // Func 0: fnv1a_hash(ptr=0, len=1) -> i32
  // locals: hash=2 (i32), i=3 (i32)
  const fnv1aBody = encodeFuncBody(
    [[2, I32]],
    [
      // hash = 0x811c9dc5 (-2128831035 signed i32)
      ...i32Const(-2128831035),
      OP.local_set, 2,
      // i = 0
      ...i32Const(0),
      OP.local_set, 3,
      OP.block, VOID,
        OP.loop, VOID,
          // if (i >= len) break
          OP.local_get, 3,
          OP.local_get, 1,
          OP.i32_ge_u,
          OP.br_if, 1,
          // hash = (hash ^ mem[ptr + i]) * 0x01000193
          OP.local_get, 2,
          OP.local_get, 0,
          OP.local_get, 3,
          OP.i32_add,
          OP.i32_load8_u, 0, 0,
          OP.i32_xor,
          ...i32Const(0x01000193),
          OP.i32_mul,
          OP.local_set, 2,
          // i++
          OP.local_get, 3,
          ...i32Const(1),
          OP.i32_add,
          OP.local_set, 3,
          OP.br, 0,
        OP.end,
      OP.end,
      OP.local_get, 2,
    ]
  );

  // Func 1: diff_records(basePtr=0, localPtr=1, count=2, outPtr=3) -> changedCount
  // Each record is an i32 (4 bytes): quantity/state packed integer.
  // Output byte per record:
  //   0 = unchanged, 1 = added (base == 0 && local > 0), 2 = updated, 3 = removed (base > 0 && local == 0)
  // locals: i=4 (i32), changed=5 (i32), offset=6 (i32), b=7 (i32), l=8 (i32), status=9 (i32)
  const diffBody = encodeFuncBody(
    [[6, I32]],
    [
      ...i32Const(0), OP.local_set, 4, // i = 0
      ...i32Const(0), OP.local_set, 5, // changed = 0
      OP.block, VOID,
        OP.loop, VOID,
          // if (i >= count) break
          OP.local_get, 4,
          OP.local_get, 2,
          OP.i32_ge_u,
          OP.br_if, 1,
          // offset = i << 2
          OP.local_get, 4,
          ...i32Const(2),
          OP.i32_shl,
          OP.local_set, 6,
          // b = load i32(basePtr + offset)
          OP.local_get, 0,
          OP.local_get, 6,
          OP.i32_add,
          OP.i32_load, 2, 0,
          OP.local_set, 7,
          // l = load i32(localPtr + offset)
          OP.local_get, 1,
          OP.local_get, 6,
          OP.i32_add,
          OP.i32_load, 2, 0,
          OP.local_set, 8,
          // if (b != l) { compute status; store; changed++ } else { store 0 }
          OP.local_get, 7,
          OP.local_get, 8,
          OP.i32_ne,
          OP.if, VOID,
            // determine status
            OP.local_get, 7,
            OP.i32_eqz,
            OP.if, VOID,
              ...i32Const(1), OP.local_set, 9, // added
            OP.else,
              OP.local_get, 8,
              OP.i32_eqz,
              OP.if, VOID,
                ...i32Const(3), OP.local_set, 9, // removed
              OP.else,
                ...i32Const(2), OP.local_set, 9, // updated
              OP.end,
            OP.end,
            OP.local_get, 3,
            OP.local_get, 4,
            OP.i32_add,
            OP.local_get, 9,
            OP.i32_store8, 0, 0,
            OP.local_get, 5,
            ...i32Const(1),
            OP.i32_add,
            OP.local_set, 5,
          OP.else,
            OP.local_get, 3,
            OP.local_get, 4,
            OP.i32_add,
            ...i32Const(0),
            OP.i32_store8, 0, 0,
          OP.end,
          // i++
          OP.local_get, 4,
          ...i32Const(1),
          OP.i32_add,
          OP.local_set, 4,
          OP.br, 0,
        OP.end,
      OP.end,
      OP.local_get, 5,
    ]
  );

  // Func 2: rle_compress(srcPtr=0, len=1, dstPtr=2) -> compressedLen
  // Simple Run-Length Encoding: emits [runCount (1..255), byteValue] pairs.
  // locals: i=3 (i32), out=4 (i32), val=5 (i32), run=6 (i32)
  const rleBody = encodeFuncBody(
    [[4, I32]],
    [
      ...i32Const(0), OP.local_set, 3, // i = 0
      ...i32Const(0), OP.local_set, 4, // out = 0
      OP.block, VOID,
        OP.loop, VOID,
          // if (i >= len) break
          OP.local_get, 3,
          OP.local_get, 1,
          OP.i32_ge_u,
          OP.br_if, 1,
          // val = mem[srcPtr + i]
          OP.local_get, 0,
          OP.local_get, 3,
          OP.i32_add,
          OP.i32_load8_u, 0, 0,
          OP.local_set, 5,
          // run = 1
          ...i32Const(1),
          OP.local_set, 6,
          // i++
          OP.local_get, 3,
          ...i32Const(1),
          OP.i32_add,
          OP.local_set, 3,
          // inner loop: while (i < len && run < 255 && mem[srcPtr + i] == val)
          OP.block, VOID,
            OP.loop, VOID,
              OP.local_get, 3,
              OP.local_get, 1,
              OP.i32_ge_u,
              OP.br_if, 1,
              OP.local_get, 6,
              ...i32Const(255),
              OP.i32_ge_u,
              OP.br_if, 1,
              OP.local_get, 0,
              OP.local_get, 3,
              OP.i32_add,
              OP.i32_load8_u, 0, 0,
              OP.local_get, 5,
              OP.i32_ne,
              OP.br_if, 1,
              OP.local_get, 6,
              ...i32Const(1),
              OP.i32_add,
              OP.local_set, 6,
              OP.local_get, 3,
              ...i32Const(1),
              OP.i32_add,
              OP.local_set, 3,
              OP.br, 0,
            OP.end,
          OP.end,
          // dst[out] = run; dst[out + 1] = val; out += 2
          OP.local_get, 2,
          OP.local_get, 4,
          OP.i32_add,
          OP.local_get, 6,
          OP.i32_store8, 0, 0,
          OP.local_get, 2,
          OP.local_get, 4,
          OP.i32_add,
          ...i32Const(1),
          OP.i32_add,
          OP.local_get, 5,
          OP.i32_store8, 0, 0,
          OP.local_get, 4,
          ...i32Const(2),
          OP.i32_add,
          OP.local_set, 4,
          OP.br, 0,
        OP.end,
      OP.end,
      OP.local_get, 4,
    ]
  );

  // Func 3: resolve_conflict(localTs=0, serverTs=1, localQty=2, serverQty=3, stockCap=4) -> resolvedQty
  // Last-Write-Wins (LWW) with stock cap and non-negative clamp.
  // locals: chosen=5 (i32)
  const resolveBody = encodeFuncBody(
    [[1, I32]],
    [
      OP.local_get, 0,
      OP.local_get, 1,
      OP.i32_ge_u,
      OP.if, VOID,
        OP.local_get, 2,
        OP.local_set, 5,
      OP.else,
        OP.local_get, 3,
        OP.local_set, 5,
      OP.end,
      // clamp < 0 to 0
      OP.local_get, 5,
      ...i32Const(0),
      OP.i32_lt_s,
      OP.if, VOID,
        ...i32Const(0),
        OP.local_set, 5,
      OP.end,
      // clamp > stockCap to stockCap
      OP.local_get, 5,
      OP.local_get, 4,
      OP.i32_gt_s,
      OP.if, VOID,
        OP.local_get, 4,
        OP.local_set, 5,
      OP.end,
      OP.local_get, 5,
    ]
  );

  // Code section (id 10)
  const code = encodeVec([fnv1aBody, diffBody, rleBody, resolveBody]);

  // Magic header (\0asm) + version (1)
  return new Uint8Array([
    0x00, 0x61, 0x73, 0x6d,
    0x01, 0x00, 0x00, 0x00,
    ...encodeSection(1, types),
    ...encodeSection(3, funcs),
    ...encodeSection(5, memory),
    ...encodeSection(7, exports),
    ...encodeSection(10, code),
  ]);
}

export const WASM_WAT_REFERENCE = `(module
  (memory (export "memory") 16 256)

  ;; 32-bit FNV-1a checksum over raw byte payload
  (func (export "fnv1a_hash") (param $ptr i32) (param $len i32) (result i32)
    (local $hash i32) (local $i i32)
    (local.set $hash (i32.const 0x811c9dc5))
    (loop $L
      (if (i32.lt_u (local.get $i) (local.get $len))
        (then
          (local.set $hash
            (i32.mul
              (i32.xor (local.get $hash)
                       (i32.load8_u (i32.add (local.get $ptr) (local.get $i))))
              (i32.const 0x01000193)))
          (local.set $i (i32.add (local.get $i) (i32.const 1)))
          (br $L))))
    (local.get $hash))

  ;; Compare server snapshot vs local cart array in linear memory
  ;; Output byte codes: 0=unchanged, 1=added, 2=updated, 3=removed
  (func (export "diff_records")
    (param $basePtr i32) (param $localPtr i32) (param $count i32) (param $outPtr i32)
    (result i32)
    ...)

  ;; Run-Length Encoding (RLE) compression for sync delta payloads
  (func (export "rle_compress")
    (param $srcPtr i32) (param $len i32) (param $dstPtr i32)
    (result i32)
    ...)

  ;; Last-Write-Wins (LWW) conflict resolver clamped to [0, stockCap]
  (func (export "resolve_conflict")
    (param $localTs i32) (param $serverTs i32)
    (param $localQty i32) (param $serverQty i32) (param $stockCap i32)
    (result i32)
    ...)
)`;
