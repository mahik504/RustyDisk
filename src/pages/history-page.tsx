import { useEffect } from 'react';
import { History, ShieldCheck, Trash2, TrendingDown } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/card';
import { formatBytes, formatDeltaBytes, formatNumber, formatRelativeTime } from '../lib/format';
import { useAppStore } from '../store/use-app-store';

export function HistoryPage() {
  const { isDesktop, history, loadHistory, clearHistory } = useAppStore();

  useEffect(() => {
    if (isDesktop) {
      void loadHistory();
    }
  }, [isDesktop, loadHistory]);

  return (
    <div className="space-y-4 pb-6">
      <GlassCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Storage Growth & Operation Audit Log
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Local SQLite history tracking volume scan deltas and every cleanup execution stored in %LOCALAPPDATA%\RustyDisk\rustydisk.db.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => void loadHistory()}>
            Refresh
          </Button>
          <Button
            variant="outline"
            onClick={() => void clearHistory(true, true)}
            disabled={history.snapshots.length === 0 && history.operations.length === 0}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Local History</span>
          </Button>
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GlassCard className="space-y-2.5">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--text-primary)]">
            <TrendingDown className="h-4 w-4 text-[var(--accent-telemetry)]" />
            <span>Volume Snapshots ({history.snapshots.length})</span>
          </div>

          {history.snapshots.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
              No storage snapshots recorded yet. Run a drive scan to log your first baseline.
            </p>
          ) : (
            history.snapshots.map((snap) => (
              <div
                key={snap.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-3 text-xs"
              >
                <div>
                  <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                    {snap.root} · {snap.engine}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {formatNumber(snap.totalFiles)} files · {formatRelativeTime(snap.scannedAtMs)}
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  <div className="font-bold text-[var(--text-primary)]">
                    {formatBytes(snap.allocatedBytes)}
                  </div>
                  <Badge
                    tone={
                      snap.deltaBytes < 0 ? 'safe' : snap.deltaBytes > 0 ? 'warning' : 'neutral'
                    }
                  >
                    {formatDeltaBytes(snap.deltaBytes)}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </GlassCard>

        <GlassCard className="space-y-2.5">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--text-primary)]">
            <History className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Cleanup Audit Records ({history.operations.length})</span>
          </div>

          {history.operations.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
              No destructive actions executed yet.
            </p>
          ) : (
            history.operations.map((op) => (
              <div
                key={op.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{op.category}</span>
                    <Badge tone={op.usedTrash ? 'safe' : 'warning'}>
                      <ShieldCheck className="h-3 w-3" />
                      {op.action}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">{op.summary}</div>
                </div>
                <div className="text-right font-mono-num">
                  <div className="font-bold text-[var(--semantic-safe)]">
                    {formatBytes(op.freedBytes)}
                  </div>
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    {formatRelativeTime(op.executedAtMs)}
                  </div>
                </div>
              </div>
            ))
          )}
        </GlassCard>
      </div>
    </div>
  );
}
