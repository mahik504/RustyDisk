import { useEffect, useState } from 'react';
import { CopyCheck, FolderOpen, Link2, Play, ShieldCheck, Trash2 } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/card';
import { formatBytes, formatDurationMs, formatNumber } from '../lib/format';
import { desktopApi } from '../lib/tauri';
import type { KeeperRule } from '../lib/types';
import { useAppStore } from '../store/use-app-store';

export function DuplicatesPage() {
  const { selectedRoot, duplicates, duplicatesScanning, runDuplicateCheck, requestPrune } =
    useAppStore();
  const [scanTarget, setScanTarget] = useState(selectedRoot);
  const [minBytes, setMinBytes] = useState(1024 * 1024);
  const [rule, setRule] = useState<KeeperRule>('oldest');
  const [selectedToRemove, setSelectedToRemove] = useState<Set<string>>(new Set());

  useEffect(() => {
    // Auto-select non-keeper unique-inode members whenever new duplicate results arrive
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
    <div className="space-y-4 pb-6">
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
              3-Stage BLAKE3 Duplicate Hunter
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Size bucketing → parallel partial sampling → full BLAKE3 streaming verification. Automatically separates NTFS hardlinks from true duplicate disk copies.
            </p>
          </div>
          {duplicates ? (
            <div className="flex items-center gap-2 font-mono-num text-xs">
              <Badge tone="telemetry">{formatDurationMs(duplicates.elapsedMs)}</Badge>
              <Badge tone="accent">{formatBytes(duplicates.totalReclaimableBytes)} reclaimable</Badge>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => void pickScope()}>
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="font-mono-num">{scanTarget}</span>
          </Button>

          <select
            value={minBytes}
            onChange={(e) => setMinBytes(Number(e.target.value))}
            className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono-num text-[var(--text-primary)]"
          >
            <option value={1024}>Min: 1 KB</option>
            <option value={1024 * 1024}>Min: 1 MB</option>
            <option value={10 * 1024 * 1024}>Min: 10 MB</option>
            <option value={100 * 1024 * 1024}>Min: 100 MB</option>
          </select>

          <select
            value={rule}
            onChange={(e) => setRule(e.target.value as KeeperRule)}
            className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
          >
            <option value="oldest">Auto-Keep: Oldest Copy</option>
            <option value="newest">Auto-Keep: Newest Copy</option>
            <option value="shortestPath">Auto-Keep: Shortest Path</option>
          </select>

          <Button
            variant="primary"
            disabled={duplicatesScanning}
            onClick={() => void runDuplicateCheck(scanTarget, minBytes, rule)}
          >
            <Play className="h-3.5 w-3.5" />
            <span>{duplicatesScanning ? 'Hashing...' : 'Scan Exact Duplicates'}</span>
          </Button>

          {selectedToRemove.size > 0 ? (
            <Button
              variant="danger"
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
        </div>
      </GlassCard>

      <div className="space-y-3">
        {(duplicates?.groups ?? []).map((group) => (
          <GlassCard key={group.hash} className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2 text-xs">
              <div className="flex items-center gap-2 font-mono-num">
                <CopyCheck className="h-4 w-4 text-[var(--accent-primary)]" />
                <span className="font-semibold text-[var(--text-primary)]">
                  {group.hash.slice(0, 16)}…
                </span>
                <Badge tone="neutral">{group.files.length} paths</Badge>
                <Badge tone="telemetry">{group.uniqueInodeCount} distinct FileIds</Badge>
              </div>
              <div className="font-mono-num text-[var(--accent-primary)] font-semibold">
                Each: {formatBytes(group.sizeBytes)} · Reclaimable: {formatBytes(group.reclaimableBytes)}
              </div>
            </div>

            <div className="space-y-1.5">
              {group.files.map((member) => {
                const checked = selectedToRemove.has(member.path);
                // Prevent selecting ALL remaining non-hardlink members in a group!
                const selectedInGroup = group.files.filter(
                  (m) => m.path !== member.path && selectedToRemove.has(m.path),
                ).length;
                const wouldEmptyGroup =
                  !checked && selectedInGroup >= Math.max(1, group.uniqueInodeCount - 1);

                return (
                  <div
                    key={member.path}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)]/70 bg-[var(--bg-canvas)]/60 px-3 py-2 text-xs"
                  >
                    <label className="flex min-w-0 flex-1 items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={member.recommendedKeep || member.isHardlinkAlias || wouldEmptyGroup}
                        onChange={() => {
                          const next = new Set(selectedToRemove);
                          if (checked) next.delete(member.path);
                          else next.add(member.path);
                          setSelectedToRemove(next);
                        }}
                        className="accent-[var(--accent-primary)]"
                      />
                      <span className="truncate font-mono-num text-[var(--text-primary)]">
                        {member.path}
                      </span>
                    </label>
                    <div className="flex items-center gap-2 shrink-0">
                      {member.recommendedKeep ? (
                        <Badge tone="safe">
                          <ShieldCheck className="h-3 w-3" />
                          Protected Keeper
                        </Badge>
                      ) : member.isHardlinkAlias ? (
                        <Badge tone="telemetry">
                          <Link2 className="h-3 w-3" />
                          NTFS Hardlink Alias
                        </Badge>
                      ) : null}
                      <Button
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
          </GlassCard>
        ))}

        {!duplicates || duplicates.groups.length === 0 ? (
          <GlassCard className="py-10 text-center text-xs text-[var(--text-secondary)]">
            {duplicates
              ? `Scanned ${formatNumber(duplicates.totalFilesScanned)} files — zero exact duplicates above threshold.`
              : 'Pick a workspace folder or drive and start the 3-stage BLAKE3 deduplication scan.'}
          </GlassCard>
        ) : null}
      </div>
    </div>
  );
}
