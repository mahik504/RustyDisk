import { ExternalLink, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { desktopApi } from '@/lib/tauri';
import { useAppStore } from '@/store/use-app-store';

export function AboutModal() {
  const { aboutOpen, setAboutOpen } = useAppStore();

  return (
    <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
      <DialogContent className="os-window max-w-md border-border p-6">
        <DialogHeader className="text-left">
          <div className="flex items-center gap-3">
            <img
              src="/rustydisk-logo.svg"
              alt="RustyDisk Logo"
              className="h-11 w-11 rounded-[12px]"
            />
            <div>
              <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
                RustyDisk
              </DialogTitle>
              <DialogDescription className="font-mono-num text-xs text-muted-foreground">
                Version 3.0.0 · Clean-Room Rust Engine
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3 text-xs leading-relaxed text-muted-foreground">
          <p>
            RustyDisk is an independent open-source Windows storage intelligence, deduplication,
            and developer artifact cockpit powered by parallel NTFS/MFT scanning, staged BLAKE3
            hashing, and Recycle-Bin-first safeguards.
          </p>

          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline">MIT OR Apache-2.0</Badge>
            <Badge variant="outline">Zero Telemetry</Badge>
            <Badge variant="outline">Offline First</Badge>
          </div>

          <Separator />

          <div className="flex items-center gap-2 rounded-xl border border-border bg-background/60 p-3 text-xs text-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-foreground" />
            <span>
              Destructive operations enforce canonical path checks, reparse/junction guards, and
              Recycle Bin recovery by default.
            </span>
          </div>
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
          <div className="flex gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void desktopApi.openExternal('https://github.com/rustydisk/RustyDisk')}
            >
              <span>GitHub</span>
              <ExternalLink className="h-3 w-3" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                void desktopApi.openExternal(
                  'https://github.com/rustydisk/RustyDisk/blob/main/LICENSE',
                )
              }
            >
              <span>License</span>
              <ExternalLink className="h-3 w-3" />
            </Button>
          </div>

          <Button type="button" variant="default" size="sm" onClick={() => setAboutOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
