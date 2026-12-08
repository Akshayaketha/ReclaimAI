import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { useReclaim } from '../services/store';
import { ItemVisual } from './ItemVisual';

const CATEGORIES = [
  'All',
  'Electronics',
  'Bags & Sleeves',
  'Wallets & IDs',
  'Keys & Access',
  'Drinkware',
  'Books & Notes',
  'Accessories',
  'Other',
];

export const ItemsCatalogView: React.FC<{ mode: 'lost' | 'found' }> = ({ mode }) => {
  const {
    reports,
    matches,
    globalSearchQuery,
    setView,
    setSelectedMatchId,
    runManualMatchScan,
    showToast,
  } = useReclaim();

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'matched' | 'verified' | 'recovered'>('all');
  const [scanningId, setScanningId] = useState<string | null>(null);

  const items = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (r.type !== mode) return false;
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.itemName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        (r.brand || '').toLowerCase().includes(q) ||
        (r.color || '').toLowerCase().includes(q)
      );
    });
  }, [reports, mode, categoryFilter, statusFilter, globalSearchQuery]);

  const handleRunScan = async (reportId: string) => {
    setScanningId(reportId);
    try {
      const res = await runManualMatchScan(reportId);
      if (res.error) {
        showToast({ title: 'Scan note', description: res.error, variant: 'warning' });
      } else if (res.createdMatches.length > 0) {
        setSelectedMatchId(res.createdMatches[0].id);
        showToast({
          title: 'Potential matches found',
          description: `Identified ${res.createdMatches.length} ranked candidate(s).`,
          variant: 'success',
        });
        setView('matching');
      } else {
        showToast({
          title: 'Scan completed',
          description: 'No new high-confidence candidates above existing matches.',
          variant: 'info',
        });
      }
    } finally {
      setScanningId(null);
    }
  };

  const title = mode === 'lost' ? 'Lost Items' : 'Found Items';
  const subtitle =
    mode === 'lost'
      ? 'Track belongings reported missing across campus and launch AI candidate scans.'
      : 'Browse items turned in by finders across campus buildings and security desks.';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAF0] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#202433]">{title}</h1>
          <p className="mt-1 text-sm text-[#777D8C]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setView(mode === 'lost' ? 'report-lost' : 'report-found')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#6558D3] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5548C2]"
        >
          <Plus className="h-4 w-4" />
          Report {mode === 'lost' ? 'Lost' : 'Found'} Item
        </button>
      </div>

      {/* Clean Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAEAF0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-[#777D8C]" htmlFor={`cat-${mode}`}>
            Category
          </label>
          <select
            id={`cat-${mode}`}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-[#EAEAF0] bg-[#F8F8F6] px-3 py-1.5 text-xs font-medium text-[#202433] focus:border-[#6558D3] focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <label className="ml-2 text-xs font-semibold text-[#777D8C]" htmlFor={`status-${mode}`}>
            Status
          </label>
          <select
            id={`status-${mode}`}
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as 'all' | 'open' | 'matched' | 'verified' | 'recovered'
              )
            }
            className="rounded-lg border border-[#EAEAF0] bg-[#F8F8F6] px-3 py-1.5 text-xs font-medium text-[#202433] focus:border-[#6558D3] focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="matched">Matched</option>
            <option value="verified">Verified</option>
            <option value="recovered">Recovered</option>
          </select>
        </div>

        <span className="font-mono text-xs text-[#777D8C] tabular-nums">
          {items.length} {items.length === 1 ? 'report' : 'reports'}
        </span>
      </div>

      {/* Items Grid */}
      {items.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const linkedMatch = matches.find(
              (m) => m.lostReportId === item.id || m.foundReportId === item.id
            );
            const statusStyle =
              item.status === 'recovered'
                ? 'bg-[#EAF7F2] text-[#259B72]'
                : item.status === 'verified'
                ? 'bg-[#F1F0FA] text-[#6558D3]'
                : item.status === 'matched'
                ? 'bg-[#FDF6EA] text-[#B7781E]'
                : 'bg-[#F8F8F6] text-[#777D8C]';

            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white transition hover:border-[#A99CEB]/70"
              >
                <div className="relative h-44 w-full border-b border-[#EAEAF0]">
                  <ItemVisual
                    src={item.imageUrl}
                    alt={item.itemName}
                    category={item.category}
                    className="h-full w-full"
                  />
                  <span
                    className={`absolute top-3 right-3 rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize shadow-xs ${statusStyle}`}
                  >
                    {item.status}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#777D8C]">
                    <span className="font-semibold text-[#6558D3]">{item.category}</span>
                    {item.color && <span>{item.color}</span>}
                  </div>
                  <h2 className="mt-1 font-display text-base font-semibold text-[#202433]">
                    {item.itemName}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#777D8C]">
                    {item.description}
                  </p>

                  <div className="mt-4 space-y-1.5 border-t border-[#EAEAF0] pt-3 text-xs text-[#777D8C]">
                    <p className="flex items-center gap-1.5 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#777D8C]" />
                      <span className="truncate">{item.location}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[#777D8C]" />
                      <span className="font-mono text-[11px] tabular-nums">
                        {item.dateTime.replace('T', ' ')}
                      </span>
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-2 pt-1">
                    {linkedMatch ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMatchId(linkedMatch.id);
                          setView('matching');
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F1F0FA] px-3 py-2 text-xs font-semibold text-[#6558D3] transition hover:bg-[#E7E5F8]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Inspect Match ({linkedMatch.confidence}%)
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRunScan(item.id)}
                        disabled={scanningId === item.id || item.status === 'recovered'}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#EAEAF0] bg-white px-3 py-2 text-xs font-semibold text-[#202433] transition hover:bg-[#F8F8F6] disabled:opacity-50"
                      >
                        {scanningId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6558D3]" />
                        ) : (
                          <Search className="h-3.5 w-3.5 text-[#6558D3]" />
                        )}
                        Run AI Match
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#EAEAF0] bg-white px-6 py-16 text-center">
          <p className="font-display text-base font-semibold text-[#202433]">
            No {mode} items match your current filters
          </p>
          <p className="mt-1 text-xs text-[#777D8C]">
            Adjust the category/status filter or submit a new {mode} item report.
          </p>
        </div>
      )}
    </div>
  );
};
