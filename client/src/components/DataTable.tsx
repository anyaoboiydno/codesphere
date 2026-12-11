/**
 * Інтерактивна таблиця: сортування за клікабельними заголовками та посторінкове
 * «Показати ще». Використовується на дашборді, сторінці результатів і в адмін-панелі.
 */
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './ui';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /** Якщо задано — колонка сортується за цим значенням */
  sortValue?: (row: T) => string | number | null;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  empty?: ReactNode;
  pageSize?: number;
  initialSort?: { key: string; dir: 'asc' | 'desc' };
}

export function DataTable<T>({ columns, rows, rowKey, empty, pageSize = 12, initialSort }: DataTableProps<T>) {
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(initialSort ?? null);
  const [visible, setVisible] = useState(pageSize);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((item) => item.key === sort.key);
    const getValue = column?.sortValue;
    if (!getValue) return rows;
    const factor = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const left = getValue(a);
      const right = getValue(b);
      if (left === right) return 0;
      if (left === null) return 1; // порожні значення завжди внизу
      if (right === null) return -1;
      return (left < right ? -1 : 1) * factor;
    });
  }, [rows, columns, sort]);

  const toggleSort = (key: string): void => {
    setSort((current) => (current && current.key === key ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  };

  if (rows.length === 0) return <>{empty ?? null}</>;

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
              {columns.map((column) => {
                const active = sort?.key === column.key;
                return (
                  <th key={column.key} scope="col" aria-sort={active ? (sort?.dir === 'asc' ? 'ascending' : 'descending') : undefined} className={`px-4 py-3 font-bold ${column.className ?? ''}`}>
                    {column.sortValue ? (
                      <button type="button" onClick={() => toggleSort(column.key)} className={`inline-flex items-center gap-1 uppercase tracking-wider transition hover:text-slate-800 ${active ? 'text-brand-600' : ''}`}>
                        {column.header}
                        <span aria-hidden="true" className="text-[10px]">{active ? (sort?.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.slice(0, visible).map((row) => (
              <tr key={rowKey(row)} className="transition hover:bg-slate-50/70">
                {columns.map((column) => (
                  <td key={column.key} className={`px-4 py-3 align-middle ${column.className ?? ''}`}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sorted.length > visible ? (
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
          <span>Показано {visible} із {sorted.length}</span>
          <button type="button" onClick={() => setVisible((count) => count + pageSize)} className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700">
            Показати ще <Icon name="chevron-right" className="h-4 w-4 rotate-90" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
