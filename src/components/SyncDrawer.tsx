import React, { useState } from 'react';
import { AlertTriangle, Cpu, Play, RefreshCw, X } from 'lucide-react';
import type {
  BenchmarkSummary,
  OfflineAction,
  SyncEngineMode,
  SyncLogEntry,
} from '../types/shop';
import { runLiveBenchmark } from '../wasm/syncEngine';

interface SyncDrawerProps {
  open: boolean;
  engine: SyncEngineMode;
  queue: OfflineAction[];
  logs: SyncLogEntry[];
  isSyncing: boolean;
  onClose: () => void;
  onChangeEngine: (mode: SyncEngineMode) => void;
  onSyncNow: () => void;
  onSimulateConflict: () => void;
}

export const SyncDrawer: React.FC<SyncDrawerProps> = ({
  open,
  engine,
  queue,
  logs,
  isSyncing,
  onClose,
  onChangeEngine,
  onSyncNow,
  onSimulateConflict,
}) => {
  const [benchSize, setBenchSize] = useState(15000);
  const [runningBench, setRunningBench] = useState(false);
  const [benchResult, setBenchResult] = useState<BenchmarkSummary | null>(null);

  if (!open) return null;

  const pending = queue.filter((a) => a.status !== 'synced');

  const handleBenchmark = async () => {
    setRunningBench(true);
    await new Promise((r) => window.setTimeout(r, 30));
    try {
      const res = await runLiveBenchmark({
        recordCount: benchSize,
        mutationRate: 0.25,
        iterations: 12,
      });
      setBenchResult(res);
    } finally {
      setRunningBench(false);
    }
  };

  const maxMs = benchResult
    ? Math.max(0.05, benchResult.wasm.totalMs, benchResult.js.totalMs)
    : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Sync Engine and Benchmark"
    >
      <div className="w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-sky-400" />
            <h2 className="text-base font-semibold font-sans">Sync Engine &amp; Benchmark</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Close sync panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Engine Mode & Actions */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">Active Engine</span>
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                {(['WASM', 'JS'] as SyncEngineMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeEngine(mode)}
                    className={`px-3 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                      engine === mode
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'WASM' ? 'WebAssembly' : 'Pure JS'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onSyncNow}
                disabled={isSyncing || pending.length === 0}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                Sync Queue ({pending.length})
              </button>
              <button
                type="button"
                onClick={onSimulateConflict}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Test Conflict
              </button>
            </div>
          </section>

          {/* Pending Queue */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-900">
              Pending Offline Actions ({pending.length})
            </h3>
            {pending.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-xs text-slate-500 text-center">
                All actions are reconciled with the server snapshot.
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 max-h-40 overflow-y-auto">
                {pending.map((a) => (
                  <div key={a.id} className="px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{a.productName}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {a.type} · {a.checksum}
                      </div>
                    </div>
                    <span className="text-[11px] text-amber-700 font-medium shrink-0">Pending</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Live JS vs WASM Benchmark */}
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-slate-900">
                  Live Benchmark (JS vs. WebAssembly)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Diffing, FNV-1a checksum &amp; RLE compression
                </p>
              </div>
              <select
                value={benchSize}
                onChange={(e) => setBenchSize(Number(e.target.value))}
                aria-label="Record count"
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
              >
                <option value={5000}>5,000 items</option>
                <option value={15000}>15,000 items</option>
                <option value={30000}>30,000 items</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => void handleBenchmark()}
              disabled={runningBench}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {runningBench ? 'Running Benchmark...' : 'Run Benchmark'}
            </button>

            {benchResult && (
              <div className="space-y-3 pt-2 border-t border-slate-200 text-xs tabular-nums">
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-medium text-indigo-700">WebAssembly</span>
                    <span className="font-mono">{benchResult.wasm.totalMs.toFixed(3)} ms</span>
                  </div>
                  <div className="h-3 rounded bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded"
                      style={{ width: `${Math.max(4, (benchResult.wasm.totalMs / maxMs) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-medium text-slate-700">Pure JavaScript</span>
                    <span className="font-mono">{benchResult.js.totalMs.toFixed(3)} ms</span>
                  </div>
                  <div className="h-3 rounded bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-slate-700 rounded"
                      style={{ width: `${Math.max(4, (benchResult.js.totalMs / maxMs) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>
                    Checksum: <strong className="text-emerald-700">{benchResult.checksumMatch ? 'MATCH' : 'DIFF'}</strong> ({benchResult.checksumWasm})
                  </span>
                  <span>Binary: {benchResult.wasmBinaryBytes} B</span>
                </div>
              </div>
            )}
          </section>

          {/* Sync Logs */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-900">
              Recent Sync Logs ({logs.length})
            </h3>
            {logs.length === 0 ? (
              <div className="rounded-lg border border-slate-200 px-4 py-4 text-xs text-slate-500 text-center">
                No sync logs yet. Add items or test a conflict to see reconciliation stats.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 max-h-56 overflow-y-auto">
                {logs.map((entry) => (
                  <div key={entry.id} className="px-3.5 py-2.5 text-xs tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {entry.engine} · {entry.actionsProcessed} action(s)
                      </span>
                      <span className="font-mono text-indigo-700 font-medium">
                        {entry.durationMs.toFixed(3)} ms
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Diffs: {entry.diffCount} · Conflicts: {entry.conflictsResolved} ·{' '}
                      {entry.rawBytes}B → {entry.compressedBytes}B ·{' '}
                      <span className="font-mono">{entry.checksumHex}</span>
                    </div>
                    {entry.conflicts.length > 0 && (
                      <div className="mt-1.5 rounded bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-900">
                        {entry.conflicts.map((c, idx) => (
                          <div key={`${entry.id}-${idx}`}>
                            <strong>{c.productName}:</strong> {c.localQty} vs server {c.serverQty} →{' '}
                            <strong>{c.resolvedQty}</strong> ({c.reason})
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
