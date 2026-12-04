// Shared browse toolbar (optional result count + sort select) used by the
// category pages and the whole-inventory browser. `.sort-select` comes from
// src/index.css; the remaining toolbar styles come from
// src/pages/category/CategoryPage.css, imported by both consuming pages.
// Sort options live in src/utils/productSort.ts (shared with the pages).
import { SORT_OPTIONS, type SortOption } from '../../utils/productSort';

interface BrowseFiltersProps {
  sort: SortOption;
  onSortChange: (sort: SortOption) => void;
  resultCount?: string;
}

export function BrowseFilters({
  sort,
  onSortChange,
  resultCount,
}: BrowseFiltersProps) {
  return (
    <div className="category-filters">
      {resultCount ? <p className="category-result-count">{resultCount}</p> : null}

      <select
        className="sort-select"
        value={sort}
        onChange={e => onSortChange(e.target.value as SortOption)}
        aria-label="Ordenar productos"
      >
        {SORT_OPTIONS.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  );
}

export default BrowseFilters;
