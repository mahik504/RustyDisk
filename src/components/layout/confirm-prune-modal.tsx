import { useState } from 'react';
import { AlertTriangle, ShieldAlert, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { formatBytes } from '../../lib/format';
import { useAppStore } from '../../store/use-app-store';

export function ConfirmPruneModal() {
  const { pendingPrune, cancelPrune, confirmPrune, executingPrune } = useAppStore();
  const [permanent, setPermanent] = useState(false);

  return (
    <Dialog
      open={Boolean(pendingPrune)}
      onOpenChange={(open) => {
        if (!open) {
          setPermanent(false);
          cancelPrune();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Confirm Safe Dry-Run Action</span>
          </DialogTitle>
          <DialogDescription>
            {pendingPrune?.title ?? 'Review exact verified target paths before execution.'}
          </DialogDescription>
        </DialogHeader>

        {pendingPrune ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-3 py-2">
              <div className="text-xs text-[var(--text-secondary)]">
                Targets staged: <strong className="text-[var(--text-primary)]">{pendingPrune.paths.length}</strong>
              </div>
              <Badge tone="accent" className="font-mono-num">
                Estimated recovery: {formatBytes(pendingPrune.estimatedBytes)}
              </Badge>
            </div>

            {pendingPrune.warningNote ? (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--semantic-warning)]/35 bg-[var(--semantic-warning)]/10 p-2.5 text-xs text-[var(--semantic-warning)]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{pendingPrune.warningNote}</span>
              </div>
            ) : null}

            <div className="max-h-36 overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 font-mono-num text-[11px] text-[var(--text-secondary)] space-y-1">
              {pendingPrune.paths.map((p) => (
                <div key={p} className="truncate" title={p}>
                  {p}
                </div>
              ))}
            </div>

            <label className="flex items-start gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={permanent}
                onChange={(e) => setPermanent(e.target.checked)}
                className="mt-0.5 accent-[var(--semantic-danger)]"
              />
              <div>
                <div className="font-medium text-[var(--text-primary)]">
                  Permanent deletion (bypass Windows Recycle Bin)
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Leave unchecked for safe Recycle Bin recovery. Permanent deletion cannot be undone.
                </div>
              </div>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => cancelPrune()} disabled={executingPrune}>
                Cancel
              </Button>
              <Button
                variant={permanent ? 'danger' : 'primary'}
                disabled={executingPrune}
                onClick={() => void confirmPrune(permanent)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {executingPrune
                    ? 'Executing...'
                    : permanent
                      ? 'Permanently Delete'
                      : 'Move to Recycle Bin'}
                </span>
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
