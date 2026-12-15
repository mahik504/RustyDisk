import { useEffect } from 'react';
import { History, ShieldCheck, Trash2, TrendingDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatBytes, formatDeltaBytes, formatNumber, formatRelativeTime } from '@/lib/format';
import { useAppStore } from '@/store/use-app-store';

export function HistoryPage() {
  const { isDesktop, history, loadHistory, clearHistory } = useAppStore();

  useEffect(() => {
    if (isDesktop) {
      void loadHistory();
    }
  }, [isDesktop, loadHistory]);

  return (
    <div className="space-y-5 pb-8">
      <Card className="glass-panel border-border py-5">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="font-editorial text-2xl font-normal tracking-tight">
              Storage Growth & Operation Audit Log
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Local SQLite history tracking volume scan deltas and every cleanup execution stored
              in <code className="font-mono-num">%LOCALAPPDATA%\RustyDisk\rustydisk.db</code>.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => void loadHistory()}>
              Refresh
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void clearHistory(true, true)}
              disabled={history.snapshots.length === 0 && history.operations.length === 0}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Local History</span>
            </Button>
          </div>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="glass-panel border-border py-5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <TrendingDown className="h-4 w-4 text-muted-foreground" />
              <span>Volume Snapshots ({history.snapshots.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {history.snapshots.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No storage snapshots recorded yet. Run a drive scan to log your first baseline.
              </p>
            ) : (
              history.snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/60 p-3.5 text-xs"
                >
                  <div>
                    <div className="font-mono-num font-medium text-foreground">
                      {snap.root} · {snap.engine}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {formatNumber(snap.totalFiles)} files ·{' '}
                      {formatRelativeTime(snap.scannedAtMs)}
                    </div>
                  </div>
                  <div className="font-mono-num text-right">
                    <div className="font-semibold text-foreground">
                      {formatBytes(snap.allocatedBytes)}
                    </div>
                    <Badge variant={snap.deltaBytes < 0 ? 'secondary' : 'outline'}>
                      {formatDeltaBytes(snap.deltaBytes)}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="glass-panel border-border py-5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <History className="h-4 w-4 text-muted-foreground" />
              <span>Cleanup Audit Records ({history.operations.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {history.operations.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No destructive actions executed yet.
              </p>
            ) : (
              history.operations.map((op) => (
                <div
                  key={op.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/60 p-3.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{op.category}</span>
                      <Badge variant={op.usedTrash ? 'secondary' : 'outline'}>
                        <ShieldCheck className="h-3 w-3" />
                        <span>{op.action}</span>
                      </Badge>
                    </div>
                    <div className="text-[11px] text-muted-foreground">{op.summary}</div>
                  </div>
                  <div className="font-mono-num text-right">
                    <div className="font-semibold text-foreground">{formatBytes(op.freedBytes)}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {formatRelativeTime(op.executedAtMs)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
