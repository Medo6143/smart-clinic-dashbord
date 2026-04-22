import { useState } from "react";
import { useTranslation } from "react-i18next";

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
}

export function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
}: PaginationProps) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const from = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, totalItems);

  const getVisiblePages = (): (number | "...")[] => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages: (number | "...")[] = [1];
    if (currentPage > 3) pages.push("...");
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (currentPage < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  };

  return (
    <div className={`flex flex-col sm:flex-row items-center justify-between gap-4 ${isRtl ? "flex-row-reverse" : ""}`}>
      {/* Info */}
      <div className="flex items-center gap-3">
        <p className="text-[10px] font-black text-on-surface/30 uppercase tracking-widest">
          {isRtl
            ? `عرض ${from}–${to} من ${totalItems}`
            : `Showing ${from}–${to} of ${totalItems}`}
        </p>
        {onPageSizeChange && (
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="text-[10px] font-black uppercase tracking-widest bg-surface-container-low border border-outline-variant/10 rounded-lg px-2 py-1.5 outline-none focus:ring-2 focus:ring-primary/20"
          >
            {pageSizeOptions.map((s) => (
              <option key={s} value={s}>
                {s} / {isRtl ? "صفحة" : "page"}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Page buttons */}
      <div className={`flex items-center gap-1.5 ${isRtl ? "flex-row-reverse" : ""}`}>
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="w-9 h-9 flex items-center justify-center rounded-xl bg-surface-container-low text-on-surface/40 hover:text-primary transition-all border border-outline-variant/10 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <span className={`material-symbols-outlined text-sm ${isRtl ? "" : "rotate-180"}`}>chevron_right</span>
        </button>

        {getVisiblePages().map((p, i) =>
          p === "..." ? (
            <span key={`dots-${i}`} className="w-9 h-9 flex items-center justify-center text-on-surface/20 text-xs font-bold">
              ···
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPageChange(p)}
              className={`w-9 h-9 flex items-center justify-center rounded-xl text-xs font-black transition-all ${
                currentPage === p
                  ? "bg-primary text-white shadow-lg shadow-primary/20"
                  : "bg-surface-container-low text-on-surface/50 hover:text-primary border border-outline-variant/10"
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="w-9 h-9 flex items-center justify-center rounded-xl bg-surface-container-low text-on-surface/40 hover:text-primary transition-all border border-outline-variant/10 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <span className={`material-symbols-outlined text-sm ${isRtl ? "" : "rotate-180"}`}>chevron_left</span>
        </button>
      </div>
    </div>
  );
}

/** Client-side pagination helper */
export function usePagination<T>(items: T[], defaultPageSize = 10) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedItems = items.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handlePageChange = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  // Reset to page 1 when items change significantly
  if (safePage !== currentPage) {
    setCurrentPage(safePage);
  }

  return {
    currentPage: safePage,
    pageSize,
    paginatedItems,
    totalItems: items.length,
    totalPages,
    onPageChange: handlePageChange,
    onPageSizeChange: handlePageSizeChange,
  };
}

