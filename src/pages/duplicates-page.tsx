import { useEffect, useState } from 'react';
import { CopyCheck, FolderOpen, Link2, Play, ShieldCheck, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatBytes, formatDurationMs, formatNumber } from '@/lib/format';
import { desktopApi } from '@/lib/tauri';
import type { KeeperRule } from '@/lib/types';
import { useAppStore } from '@/store/use-app-store';

export function DuplicatesPage() {
  const { selectedRoot, duplicates, duplicatesScanning, runDuplicateCheck, requestPrune } =
    useAppStore();
  const [scanTarget, setScanTarget] = useState(selectedRoot);
  const [minBytes, setMinBytes] = useState(1024 * 1024);
  const [rule, setRule] = useState<KeeperRule>('oldest');
  const [selectedToRemove, setSelectedToRemove] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!duplicates) return;
    const initial = new Set<string>();
    for (const group of duplicates.groups) {
      for (const f of group.files) {
        if (!f.recommendedKeep && !f.isHardlinkAlias) {
          initial.add(f.path);
        }
      }
    }
    setSelectedToRemove(initial);
  }, [duplicates]);

  async function pickScope() {
    const picked = await desktopApi.pickDirectory();
    if (picked) setScanTarget(picked);
  }

  const totalStagedBytes = (duplicates?.groups ?? []).reduce((acc, g) => {
    const removableCount = g.files.filter((f) => selectedToRemove.has(f.path)).length;
    return acc + removableCount * g.sizeBytes;
  }, 0);

  return (
    <div className="space-y-5 pb-8">
      <Card className="glass-panel border-border py-5">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <CardTitle className="font-editorial text-2xl font-normal tracking-tight">
              3-Stage BLAKE3 Duplicate Hunter
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Size bucketing → partial stride sampling → full BLAKE3 streaming verification.
              Automatically separates NTFS hardlinks from true duplicate disk copies.
            </CardDescription>
          </div>
          {duplicates ? (
            <div className="font-mono-num flex items-center gap-2 text-xs">
              <Badge variant="outline">{formatDurationMs(duplicates.elapsedMs)}</Badge>
              <Badge variant="default">
                {formatBytes(duplicates.totalReclaimableBytes)} reclaimable
              </Badge>
            </div>
          ) : null}
        </CardHeader>

        <CardContent className="flex flex-wrap items-center gap-2.5">
          <Button type="button" variant="outline" onClick={() => void pickScope()}>
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="font-mono-num">{scanTarget}</span>
          </Button>

          <Select value={String(minBytes)} onValueChange={(v) => setMinBytes(Number(v))}>
            <SelectTrigger className="font-mono-num h-9 w-[140px] rounded-xl text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="glass-popover">
              <SelectItem value="1024" className="font-mono-num text-xs">
                Min: 1 KB
              </SelectItem>
              <SelectItem value={String(1024 * 1024)} className="font-mono-num text-xs">
                Min: 1 MB
              </SelectItem>
              <SelectItem value={String(10 * 1024 * 1024)} className="font-mono-num text-xs">
                Min: 10 MB
              </SelectItem>
              <SelectItem value={String(100 * 1024 * 1024)} className="font-mono-num text-xs">
                Min: 100 MB
              </SelectItem>
            </SelectContent>
          </Select>

          <Select value={rule} onValueChange={(v) => setRule(v as KeeperRule)}>
            <SelectTrigger className="h-9 w-[195px] rounded-xl text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="glass-popover">
              <SelectItem value="oldest" className="text-xs">
                Auto-Keep: Oldest Copy
              </SelectItem>
              <SelectItem value="newest" className="text-xs">
                Auto-Keep: Newest Copy
              </SelectItem>
              <SelectItem value="shortestPath" className="text-xs">
                Auto-Keep: Shortest Path
              </SelectItem>
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="default"
            disabled={duplicatesScanning}
            onClick={() => void runDuplicateCheck(scanTarget, minBytes, rule)}
          >
            <Play className="h-3.5 w-3.5" />
            <span>{duplicatesScanning ? 'Hashing...' : 'Scan Exact Duplicates'}</span>
          </Button>

          {selectedToRemove.size > 0 ? (
            <Button
              type="button"
              variant="destructive"
              onClick={() =>
                requestPrune({
                  category: 'Duplicate Cleanup',
                  title: `Remove ${selectedToRemove.size} Verified Redundant Copy(s)`,
                  paths: Array.from(selectedToRemove),
                  estimatedBytes: totalStagedBytes,
                  clearContentsOnly: false,
                  warningNote:
                    'Keeper invariant enforced: at least one verified copy in every duplicate group stays untouched.',
                })
              }
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Stage Recycle ({formatBytes(totalStagedBytes)})</span>
            </Button>
          ) : null}
        </CardContent>
      </Card>

      <div className="space-y-3">
        {(duplicates?.groups ?? []).map((group) => (
          <Card key={group.hash} className="glass-panel border-border py-4">
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5 text-xs">
                <div className="font-mono-num flex items-center gap-2">
                  <CopyCheck className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium text-foreground">{group.hash.slice(0, 16)}…</span>
                  <Badge variant="outline">{group.files.length} paths</Badge>
                  <Badge variant="secondary">{group.uniqueInodeCount} FileIds</Badge>
                </div>
                <div className="font-mono-num font-medium text-foreground">
                  Each: {formatBytes(group.sizeBytes)} · Reclaimable:{' '}
                  {formatBytes(group.reclaimableBytes)}
                </div>
              </div>

              <div className="space-y-1.5">
                {group.files.map((member) => {
                  const checked = selectedToRemove.has(member.path);
                  const selectedInGroup = group.files.filter(
                    (m) => m.path !== member.path && selectedToRemove.has(m.path),
                  ).length;
                  const wouldEmptyGroup =
                    !checked && selectedInGroup >= Math.max(1, group.uniqueInodeCount - 1);

                  return (
                    <div
                      key={member.path}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/60 px-3.5 py-2.5 text-xs"
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={
                            member.recommendedKeep || member.isHardlinkAlias || wouldEmptyGroup
                          }
                          onChange={() => {
                            const next = new Set(selectedToRemove);
                            if (checked) next.delete(member.path);
                            else next.add(member.path);
                            setSelectedToRemove(next);
                          }}
                          className="h-4 w-4 accent-foreground"
                        />
                        <span className="font-mono-num truncate text-foreground">
                          {member.path}
                        </span>
                      </label>
                      <div className="flex shrink-0 items-center gap-2">
                        {member.recommendedKeep ? (
                          <Badge variant="secondary">
                            <ShieldCheck className="h-3 w-3" />
                            <span>Protected Keeper</span>
                          </Badge>
                        ) : member.isHardlinkAlias ? (
                          <Badge variant="outline">
                            <Link2 className="h-3 w-3" />
                            <span>NTFS Hardlink Alias</span>
                          </Badge>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void desktopApi.revealPath(member.path)}
                        >
                          Reveal
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ))}

        {!duplicates || duplicates.groups.length === 0 ? (
          <Card className="glass-panel border-border py-12 text-center text-xs text-muted-foreground">
            {duplicates
              ? `Scanned ${formatNumber(duplicates.totalFilesScanned)} files — zero exact duplicates above threshold.`
              : 'Pick a workspace folder or drive and start the 3-stage BLAKE3 deduplication scan.'}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
