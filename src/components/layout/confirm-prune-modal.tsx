import { useState } from 'react';
import { AlertTriangle, ShieldAlert, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { HoldToConfirm } from '@/components/ui/hold-to-confirm';
import { Switch } from '@/components/ui/switch';
import { formatBytes } from '@/lib/format';
import { useAppStore } from '@/store/use-app-store';

export function ConfirmPruneModal() {
  const { pendingPrune, cancelPrune, confirmPrune, executingPrune } = useAppStore();
  const [permanent, setPermanent] = useState(false);

  return (
    <AlertDialog
      open={Boolean(pendingPrune)}
      onOpenChange={(open) => {
        if (!open) {
          setPermanent(false);
          cancelPrune();
        }
      }}
    >
      <AlertDialogContent className="rig-modal max-w-lg border-border p-6">
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle className="font-display flex items-center gap-2 text-base font-semibold">
            <ShieldAlert className="h-4 w-4 text-primary" />
            <span>Confirm Safe Dry-Run Action</span>
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-muted-foreground">
            {pendingPrune?.title ?? 'Review exact verified target paths before execution.'}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {pendingPrune ? (
          <div className="space-y-3">
            <div className="rig-well flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
              <div className="text-xs text-muted-foreground">
                Targets staged:{' '}
                <strong className="font-mono-num text-foreground">
                  {pendingPrune.paths.length}
                </strong>
              </div>
              <Badge variant="secondary" className="font-mono-num">
                Estimated recovery: {formatBytes(pendingPrune.estimatedBytes)}
              </Badge>
            </div>

            {pendingPrune.warningNote ? (
              <div className="flex items-start gap-2 rounded-md border border-destructive/35 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{pendingPrune.warningNote}</span>
              </div>
            ) : null}

            <div className="font-mono-num rig-well max-h-36 space-y-1 overflow-y-auto p-2.5 text-[11px] text-muted-foreground">
              {pendingPrune.paths.map((p) => (
                <div key={p} className="truncate" title={p}>
                  {p}
                </div>
              ))}
            </div>

            <div className="rig-well flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div>
                <div className="text-xs font-medium text-foreground">
                  Permanent deletion (bypass Windows Recycle Bin)
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Leave disabled for reversible Recycle Bin recovery.
                </div>
              </div>
              <Switch
                checked={permanent}
                onCheckedChange={setPermanent}
                aria-label="Permanent deletion bypass Recycle Bin"
              />
            </div>

            <AlertDialogFooter className="pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPermanent(false);
                  cancelPrune();
                }}
                disabled={executingPrune}
              >
                Cancel
              </Button>
              {permanent ? (
                <HoldToConfirm
                  label={executingPrune ? 'Executing...' : 'Hold 1.4s to Permanently Delete'}
                  holdingLabel="Keep holding to bypass Recycle Bin..."
                  disabled={executingPrune}
                  onConfirm={() => {
                    setPermanent(false);
                    void confirmPrune(true);
                  }}
                />
              ) : (
                <Button
                  type="button"
                  variant="default"
                  disabled={executingPrune}
                  onClick={() => void confirmPrune(false)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{executingPrune ? 'Executing...' : 'Move to Recycle Bin'}</span>
                </Button>
              )}
            </AlertDialogFooter>
          </div>
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  );
}
