import { useEffect, useMemo, useState } from 'react';
import { Check, MapPin, Search, X } from 'lucide-react';
import {
  DISTRICTS,
  UGANDA_REGIONS,
  UGANDA_REGIONS_AND_DISTRICTS,
  getDistrictsForRegion,
  getRegionForDistrict,
  safeArray,
  type District,
  type UgandaRegion,
} from '../shared/types';

interface SingleLocationSelectorProps {
  value: District;
  onChange: (district: District) => void;
  idPrefix?: string;
  regionLabel?: string;
  districtLabel?: string;
  inputBgClass?: string;
  disabled?: boolean;
}

export function SingleLocationSelector({
  value,
  onChange,
  idPrefix = 'loc',
  regionLabel = 'Region *',
  districtLabel = 'District *',
  inputBgClass = 'bg-[var(--theme-surface)]',
  disabled = false,
}: SingleLocationSelectorProps) {
  const [region, setRegion] = useState<UgandaRegion>(() => getRegionForDistrict(value));

  useEffect(() => {
    setRegion(getRegionForDistrict(value));
  }, [value]);

  const regionDistricts = useMemo(() => getDistrictsForRegion(region), [region]);

  const handleRegionChange = (nextRegion: UgandaRegion) => {
    setRegion(nextRegion);
    const list = getDistrictsForRegion(nextRegion);
    if ((list as readonly string[]).includes(value)) return;
    const defaultPick =
      nextRegion === 'Central' && (list as readonly string[]).includes('Kampala')
        ? ('Kampala' as District)
        : list[0];
    if (defaultPick) {
      onChange(defaultPick);
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label
          htmlFor={`${idPrefix}-region`}
          className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
        >
          {regionLabel}
        </label>
        <select
          id={`${idPrefix}-region`}
          value={region}
          disabled={disabled}
          onChange={(e) => handleRegionChange(e.target.value as UgandaRegion)}
          className={`w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] ${inputBgClass} px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)] disabled:opacity-60`}
        >
          {UGANDA_REGIONS.map((r) => (
            <option key={r} value={r}>
              {r} Region
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-district`}
          className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
        >
          {districtLabel}
        </label>
        <select
          id={`${idPrefix}-district`}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value as District)}
          className={`w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] ${inputBgClass} px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)] disabled:opacity-60`}
        >
          {safeArray(regionDistricts).map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

interface MultiDistrictLocationSelectorProps {
  selectedDistricts: District[];
  onChange: (nextDistricts: District[]) => void;
  primaryDistrict?: District;
  minSelected?: number;
}

export function MultiDistrictLocationSelector({
  selectedDistricts,
  onChange,
  primaryDistrict = 'Kampala',
  minSelected = 1,
}: MultiDistrictLocationSelectorProps) {
  const [activeRegion, setActiveRegion] = useState<'all' | UgandaRegion>(() =>
    getRegionForDistrict(primaryDistrict)
  );
  const [searchTerm, setSearchTerm] = useState('');

  const selectedSet = useMemo(() => new Set(safeArray<District>(selectedDistricts)), [selectedDistricts]);

  const countsByRegion = useMemo(() => {
    const counts: Record<UgandaRegion, number> = {
      Central: 0,
      Eastern: 0,
      Northern: 0,
      Western: 0,
    };
    for (const r of UGANDA_REGIONS) {
      counts[r] = UGANDA_REGIONS_AND_DISTRICTS[r].filter((d) => selectedSet.has(d)).length;
    }
    return counts;
  }, [selectedSet]);

  const visibleEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list: { district: District; region: UgandaRegion }[] = [];
    const regionsToShow = activeRegion === 'all' ? UGANDA_REGIONS : [activeRegion];

    for (const r of regionsToShow) {
      for (const d of UGANDA_REGIONS_AND_DISTRICTS[r]) {
        if (!q || d.toLowerCase().includes(q) || r.toLowerCase().includes(q)) {
          list.push({ district: d, region: r });
        }
      }
    }
    return list;
  }, [activeRegion, searchTerm]);

  const toggleDistrict = (d: District) => {
    const current = safeArray<District>(selectedDistricts);
    if (selectedSet.has(d)) {
      if (current.length <= minSelected) return;
      onChange(current.filter((item) => item !== d));
    } else {
      onChange([...current, d]);
    }
  };

  const selectAllInRegion = (region: UgandaRegion) => {
    const next = new Set(safeArray<District>(selectedDistricts));
    for (const d of UGANDA_REGIONS_AND_DISTRICTS[region]) {
      next.add(d);
    }
    onChange(Array.from(next));
  };

  const clearRegion = (region: UgandaRegion) => {
    const regionSet = new Set<string>(UGANDA_REGIONS_AND_DISTRICTS[region]);
    const remaining = safeArray<District>(selectedDistricts).filter((d) => !regionSet.has(d));
    if (remaining.length < minSelected) {
      const fallback = primaryDistrict && !regionSet.has(primaryDistrict) ? primaryDistrict : DISTRICTS[0];
      onChange(remaining.length > 0 ? remaining : [fallback]);
      return;
    }
    onChange(remaining);
  };

  const selectAllUganda = () => {
    onChange([...DISTRICTS]);
  };

  const resetToPrimary = () => {
    onChange([primaryDistrict || 'Kampala']);
  };

  const isAllUganda = selectedSet.size === DISTRICTS.length;

  return (
    <div className="space-y-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] p-4">
      {/* Top Coverage Bar + Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-xs">
          <MapPin className="w-4 h-4 text-[var(--theme-accent)] shrink-0" aria-hidden="true" />
          <span className="font-bold text-[var(--theme-primary)]">
            {isAllUganda
              ? `Serving All Uganda (${DISTRICTS.length} districts)`
              : `${selectedSet.size} of ${DISTRICTS.length} districts selected`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isAllUganda && (
            <button
              type="button"
              onClick={selectAllUganda}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--theme-accent)] bg-[var(--theme-accent-tint)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-accent-text)] text-xs font-bold transition-colors cursor-pointer"
            >
              Serve All Uganda ({DISTRICTS.length})
            </button>
          )}
          {selectedSet.size > 1 && (
            <button
              type="button"
              onClick={resetToPrimary}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-ink-muted)] text-xs font-semibold transition-colors cursor-pointer"
            >
              Only {primaryDistrict}
            </button>
          )}
        </div>
      </div>

      {/* Region Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveRegion('all')}
          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
            activeRegion === 'all'
              ? 'bg-[var(--theme-accent-btn)] text-white border-[var(--theme-accent-btn)]'
              : 'bg-[var(--theme-surface)] text-[var(--theme-primary)] border-[var(--theme-border)] hover:bg-[var(--theme-card-subtle)]'
          }`}
        >
          All Regions ({selectedSet.size}/{DISTRICTS.length})
        </button>

        {UGANDA_REGIONS.map((region) => {
          const total = UGANDA_REGIONS_AND_DISTRICTS[region].length;
          const count = countsByRegion[region];
          const active = activeRegion === region;
          return (
            <button
              key={region}
              type="button"
              onClick={() => setActiveRegion(region)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--theme-accent-btn)] text-white border-[var(--theme-accent-btn)]'
                  : 'bg-[var(--theme-surface)] text-[var(--theme-primary)] border-[var(--theme-border)] hover:bg-[var(--theme-card-subtle)]'
              }`}
            >
              {region} ({count}/{total})
            </button>
          );
        })}
      </div>

      {/* Search + Active Region Bulk Controls */}
      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[var(--theme-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search any Ugandan district..."
            aria-label="Search Ugandan districts"
            className="w-full min-h-[42px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] pl-9 pr-3 py-2 text-xs text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
          />
        </div>

        {activeRegion !== 'all' && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => selectAllInRegion(activeRegion)}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] text-xs font-bold text-[var(--theme-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Select All {activeRegion}
            </button>
            {countsByRegion[activeRegion] > 0 && (
              <button
                type="button"
                onClick={() => clearRegion(activeRegion)}
                className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] text-xs font-semibold text-[var(--theme-ink-muted)] transition-colors cursor-pointer whitespace-nowrap"
              >
                Clear {activeRegion}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable District Multi-Select Grid */}
      {visibleEntries.length === 0 ? (
        <p className="text-xs text-[var(--theme-ink-muted)] py-4 text-center">
          No Ugandan district matched “{searchTerm}”.
        </p>
      ) : (
        <div className="max-h-64 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {visibleEntries.map(({ district, region }) => {
            const selected = selectedSet.has(district);
            return (
              <button
                key={district}
                type="button"
                onClick={() => toggleDistrict(district)}
                aria-pressed={selected}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  selected
                    ? 'border-[var(--theme-accent)] bg-[var(--theme-card-subtle)] text-[var(--theme-primary)]'
                    : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-ink)] hover:bg-[var(--theme-card-subtle)]/50'
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-xs font-bold truncate">{district}</span>
                  {activeRegion === 'all' && (
                    <span className="block text-[10px] text-[var(--theme-ink-muted)] truncate">
                      {region}
                    </span>
                  )}
                </span>
                {selected && (
                  <Check
                    className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Summary */}
      <div className="pt-2 border-t border-[var(--theme-border)] text-xs text-[var(--theme-ink-muted)] space-y-2">
        {selectedSet.size <= 12 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--theme-primary)] mr-1">Selected:</span>
            {safeArray<District>(selectedDistricts).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => toggleDistrict(d)}
                disabled={selectedSet.size <= minSelected}
                title={
                  selectedSet.size <= minSelected
                    ? 'At least 1 district is required'
                    : `Remove ${d}`
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[11px] font-semibold text-[var(--theme-ink)] hover:border-[var(--theme-accent)] disabled:opacity-70 cursor-pointer"
              >
                <span>{d}</span>
                {selectedSet.size > minSelected && <X className="w-3 h-3" aria-hidden="true" />}
              </button>
            ))}
          </div>
        ) : (
          <p>
            <span className="font-semibold text-[var(--theme-primary)]">Coverage by region:</span>{' '}
            {UGANDA_REGIONS.map(
              (r) => `${r} (${countsByRegion[r]}/${UGANDA_REGIONS_AND_DISTRICTS[r].length})`
            ).join(' · ')}
          </p>
        )}
      </div>
    </div>
  );
}
