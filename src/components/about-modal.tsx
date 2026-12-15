import { ExternalLink, ShieldCheck, Cpu } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { desktopApi } from '../lib/tauri';
import { useAppStore } from '../store/use-app-store';

export function AboutModal() {
  const { aboutOpen, setAboutOpen } = useAppStore();

  return (
    <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
      <DialogContent className="w-[min(92vw,460px)]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <img
              src="/rustydisk-logo.svg"
              alt="RustyDisk Logo"
              className="h-12 w-12 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1.5"
            />
            <div>
              <DialogTitle className="flex items-center gap-2">
                <span>RustyDisk</span>
                <Badge tone="accent" className="font-mono-num">
                  v1.0.0
                </Badge>
              </DialogTitle>
              <DialogDescription>
                Independent open-source Windows storage intelligence, developer vault & telemetry suite.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3 space-y-2">
            <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <Cpu className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>Clean-Room Native Architecture</span>
            </div>
            <p>
              Engineered in Rust + Tauri 2 with batched Win32{' '}
              <code className="font-mono-num text-[var(--text-primary)]">NtQueryDirectoryFile</code> traversal,
              3-stage BLAKE3 deduplication, DXGI VRAM accounting, and strict read-only scan defaults.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="safe">
              <ShieldCheck className="h-3 w-3" />
              MIT OR Apache-2.0
            </Badge>
            <Badge tone="telemetry">Local-Only Telemetry</Badge>
            <Badge tone="neutral">Microsoft Store & Desktop Ready</Badge>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void desktopApi.openExternal('https://github.com/rustydisk/RustyDisk')}
              >
                <ExternalLink className="h-3 w-3" />
                <span>GitHub Repository</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  void desktopApi.openExternal('https://github.com/rustydisk/RustyDisk/blob/main/LICENSE')
                }
              >
                <ExternalLink className="h-3 w-3" />
                <span>MIT / Apache License</span>
              </Button>
            </div>
            <Button variant="primary" size="sm" onClick={() => setAboutOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
