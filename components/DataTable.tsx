"use client";

import { useMemo, useRef } from "react";
import { FixedSizeList, ListChildComponentProps } from "react-window";

export interface DataTableColumn {
  key: string;
  label: string;
  width?: number;
}

interface DataTableProps {
  columns: DataTableColumn[];
  rows: Record<string, string>[];
  emptyLabel?: string;
  rowHeight?: number;
  maxBodyHeight?: number;
  renderCell?: (row: Record<string, string>, col: DataTableColumn) => React.ReactNode;
  rowClassName?: (row: Record<string, string>, index: number) => string;
}

const DEFAULT_COL_WIDTH = 180;

/**
 * Virtualizes rows once the dataset is large, so a 10k-row CSV stays
 * smooth in the browser instead of rendering every <tr> up front.
 * Header stays visually "sticky" because it shares the same horizontal
 * scroll container as the virtualized row list.
 */
export default function DataTable({
  columns,
  rows,
  emptyLabel = "No rows to show.",
  rowHeight = 44,
  maxBodyHeight = 420,
  renderCell,
  rowClassName,
}: DataTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const totalWidth = useMemo(
    () => columns.reduce((sum, c) => sum + (c.width ?? DEFAULT_COL_WIDTH), 0),
    [columns]
  );

  const shouldVirtualize = rows.length > 60;
  const bodyHeight = Math.min(maxBodyHeight, Math.max(rows.length * rowHeight, rowHeight));

  const Row = ({ index, style }: ListChildComponentProps) => {
    const row = rows[index];
    return (
      <div
        style={{ ...style, width: totalWidth }}
        className={[
          "flex items-center border-b border-border text-sm",
          index % 2 === 0 ? "bg-surface" : "bg-surface-2/50",
          rowClassName?.(row, index) ?? "",
        ].join(" ")}
      >
        {columns.map((col) => (
          <div
            key={col.key}
            style={{ width: col.width ?? DEFAULT_COL_WIDTH }}
            className="shrink-0 truncate px-3 py-2 font-mono text-[13px] text-ink"
            title={row[col.key] ?? ""}
          >
            {renderCell ? renderCell(row, col) : row[col.key] || (
              <span className="text-muted">—</span>
            )}
          </div>
        ))}
      </div>
    );
  };

  if (rows.length === 0) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-border bg-surface py-16 text-sm text-muted">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className="data-scroll overflow-x-auto rounded-xl border border-border bg-surface"
    >
      {/* header */}
      <div
        style={{ width: totalWidth }}
        className="sticky top-0 z-10 flex border-b border-border bg-surface-2"
      >
        {columns.map((col) => (
          <div
            key={col.key}
            style={{ width: col.width ?? DEFAULT_COL_WIDTH }}
            className="shrink-0 truncate px-3 py-2.5 font-display text-xs font-semibold uppercase tracking-wide text-muted"
            title={col.label}
          >
            {col.label}
          </div>
        ))}
      </div>

      {/* body */}
      {shouldVirtualize ? (
        <FixedSizeList
          height={bodyHeight}
          itemCount={rows.length}
          itemSize={rowHeight}
          width={totalWidth}
        >
          {Row}
        </FixedSizeList>
      ) : (
        <div style={{ width: totalWidth }}>
          {rows.map((_, i) => (
            <Row key={i} index={i} style={{}} data={undefined} />
          ))}
        </div>
      )}
    </div>
  );
}
