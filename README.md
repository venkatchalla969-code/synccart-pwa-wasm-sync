# SyncCart — Progressive Web App Offline Synchronization via WebAssembly

An offline-first e-commerce **Progressive Web App (PWA)** that offloads compute-heavy offline synchronization tasks (**diffing, checksum hashing, Run-Length Encoding compression, and conflict resolution**) to a **WebAssembly (WASM)** module for fast, predictable reconciliation in the browser.

**Live Demo:** [https://ais-pre-j6rypu5p6tutbzptrkf5lu-819225172500.asia-southeast1.run.app](https://ais-pre-j6rypu5p6tutbzptrkf5lu-819225172500.asia-southeast1.run.app)

---

## Project Details

| Field | Details |
| :--- | :--- |
| **Project Title** | Progressive Web App Offline Synchronization via WebAssembly-based Performance Optimization |
| **Application Name** | **SyncCart** |
| **Project ID** | Project 628 (CSE Individual Final-Year Project, AY: 2026-27) |
| **Student Name** | Ch.Venkat |
| **Roll Number** | `23ME1A0511` |
| **Mentor** | Mr.R.Shiva, Assistant Professor |
| **Department** | Department of Computer Science and Engineering |
| **Institution** | Ramachandra College of Engineering (Autonomous), Eluru-534007, A.P. |

---

## Features

- **Offline-First Storefront (`SyncCart`)**
  - Clean responsive catalog with **9 products**: **3 Electronics**, **3 Accessories**, and **3 Essentials**.
  - Category filters, search by name/brand, sorting (`Featured`, `Price Low–High`, `Price High–Low`, `Top Rated`).
  - Selectable color variants that carry through to the cart and order receipt.
  - Persistent **Wishlist (`Saved`)** using `localStorage`.
- **Full Checkout & Order History**
  - 3-step Cart Drawer: Cart summary with MRP savings → Checkout form (name, phone, address, UPI / Card / COD) → Order Confirmation Receipt.
  - **Orders Drawer** displaying all placed orders persisted in **IndexedDB**, along with their sync status (`Synced` or `Queued Offline`).
- **Real WebAssembly Sync Engine (`src/wasm/wasmBuilder.ts` & `src/wasm/syncEngine.ts`)**
  - Compiles a valid **499-byte W3C WebAssembly binary** at runtime with zero external compiler dependencies.
  - Runs diffing, FNV-1a checksum hashing, RLE payload compression, and Last-Write-Wins (LWW) conflict resolution clamped to server stock limits.
  - Online/Offline simulation toggle lets you test offline queuing and automatic reconnection sync without turning off Wi-Fi.
- **Sync & Benchmark Drawer**
  - Switch between **WebAssembly** and **Pure JavaScript** engines at any time.
  - Inspect pending offline actions with checksums and sync logs (duration in `ms`, diff count, conflicts resolved, raw vs. compressed payload bytes).
  - One-click **Test Conflict** button to demonstrate LWW conflict resolution.
  - **Live Browser Benchmark** comparing Pure JS vs. WebAssembly across 5,000 / 15,000 / 30,000 records with checksum verification.
- **Installable PWA**
  - Configured with `vite-plugin-pwa`, Web App Manifest, Service Worker caching, compliant icons (`192x192`, `512x512`, maskable, `apple-touch-icon.png`), and in-app install prompt.

---

## System Architecture

### Block Diagram

```text
+-------------+     +----------------+     +------------------+     +---------------+     +-------------+
|  UI Layer   | --> | Offline Action | --> |    WASM Sync     | --> | Local Storage | --> | Backend API |
|   (React)   |     |     Queue      |     |      Engine      |     |  (IndexedDB)  |     |  (Snapshot) |
+-------------+     +----------------+     +------------------+     +---------------+     +-------------+
```

### Sync Flowchart

```text
Start -> User Performs Action -> Internet Available?
                                   |-- NO  -> Queue Action Locally (IndexedDB) --+
                                   |-- YES -> Run WASM Sync ---------------------+
                                                                                 v
                                                                   WASM Reconciles Queued Data
                                                                                 v
                                                                       Update UI / Confirm
```

---

## WebAssembly Module Exports

Our hand-encoded WebAssembly binary (`499 bytes`) exports:

| Export | Signature | Purpose |
| :--- | :--- | :--- |
| `memory` | `WebAssembly.Memory` (16–256 pages) | Shared linear memory for batch processing |
| `fnv1a_hash` | `(ptr: i32, len: i32) -> i32` | 32-bit FNV-1a checksum over payload bytes |
| `diff_records` | `(basePtr, localPtr, count, outPtr) -> i32` | Compares server snapshot vs. local cart (`0=same, 1=add, 2=update, 3=remove`) |
| `rle_compress` | `(srcPtr: i32, len: i32, dstPtr: i32) -> i32` | Run-Length Encoding byte compression for sync deltas |
| `resolve_conflict` | `(localTs, serverTs, localQty, serverQty, stockCap) -> i32` | Last-Write-Wins conflict resolver clamped to `[0, stockCap]` |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Build Tool:** Vite 8 + `vite-plugin-pwa` (Workbox Service Worker)
- **Compute Optimization:** WebAssembly (WASM) with matching Pure JS reference engine
- **Offline Storage:** IndexedDB (`shopsync_pwa_db`) + `localStorage` (wishlist)

---

## Folder Structure

```text
├── public/
│   ├── apple-touch-icon.png
│   ├── icon.svg
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   ├── pwa-maskable-512x512.png
│   └── assets/aistudio/          # Project review PDF
├── src/
│   ├── components/
│   │   ├── CartDrawer.tsx        # 3-step cart, checkout & receipt drawer
│   │   ├── OrdersDrawer.tsx      # Persisted order history & sync status
│   │   ├── ProductVisual.tsx     # Shaded SVG product artwork & color tinting
│   │   ├── PWAInstallButton.tsx  # In-app install prompt (Android/Desktop/iOS)
│   │   ├── StoreView.tsx         # Product grid, filters, wishlist, sort & search
│   │   └── SyncDrawer.tsx        # WASM sync queue, conflict test & benchmark
│   ├── data/
│   │   └── products.ts           # 3 Electronics, 3 Accessories, 3 Essentials
│   ├── hooks/
│   │   └── usePWA.ts             # Install prompt & online connectivity hooks
│   ├── lib/
│   │   └── idb.ts                # IndexedDB persistence helpers
│   ├── types/
│   │   └── shop.ts               # Shared TypeScript interfaces
│   ├── wasm/
│   │   ├── syncEngine.ts         # WASM/JS reconciler & live benchmark runner
│   │   └── wasmBuilder.ts        # Runtime W3C WebAssembly binary encoder
│   ├── App.tsx                   # App shell & state orchestration
│   ├── index.css                 # Tailwind v4 & font theme
│   └── main.tsx                  # React entry & service worker registration
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev

# 3. Type-check & build for production
npm run lint
npm run build
```

Then open `http://localhost:3000` in your browser.

---

## Base Paper & Literature Survey

### Base Paper
- A. Jangda, B. Powers, E. D. Berger, and A. Guha, *"Not So Fast: Analyzing the Performance of WebAssembly vs. Native Code,"* in **2019 USENIX Annual Technical Conference (USENIX ATC 19)**, Renton, WA, USA, Jul. 2019.

### Related Works
1. Y. Zhang, M. Liu, H. Wang, Y. Ma, G. Huang, X. Liu, *"Research on WebAssembly Runtimes: A Survey,"* arXiv preprint, Apr 2024 (`arxiv.org/abs/2404.12621`).
2. O. Soluian, L. Liushenko, *"Research of WebAssembly Usage for High-Performance Code Development in Web Applications,"* System Technologies, no. 3(158), 2025 (`doi.org/10.34185/1562-9945-3-158-2025-19`).
3. T. A. Majchrzak, T. Hillmann, *"Offline-provisioning and Synchronization of Content for Mobile Webapps,"* Proc. 11th Int'l Conf. on Web Information Systems and Technologies (WEBIST), pp. 601–612, 2015 (`doi.org/10.5220/0005423206010612`).
4. A. Mesbah, M. R. Prasad, *"Automated Cross-Browser Compatibility Testing,"* Proc. 33rd Int'l Conf. on Software Engineering (ICSE 2011), Waikiki, HI, USA, 2011 (`2011.icse-conferences.org`).
5. P. Gupta, A. Deo, S. S. Khan, A. S. Rajput, K. Joshi, A. Chourasia, *"A Progressive Approach for a Personalized Recommendation System Using Hybrid Deep Learning,"* Ingénierie des Systèmes d'Information, vol. 29, no. 5, pp. 1999–2009, 2024 (`doi.org/10.18280/isi.290531`).
