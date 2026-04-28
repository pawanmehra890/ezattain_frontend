import React from 'react';

export type SortOrder = 'ASC' | 'DESC';

interface SortableHeaderProps {
  label: string;
  field: string;
  currentSortBy: string;
  currentSortOrder: SortOrder;
  onSort: (field: string, order: SortOrder) => void;
  className?: string;
}

export const SortableHeader: React.FC<SortableHeaderProps> = ({
  label, field, currentSortBy, currentSortOrder, onSort, className = '',
}) => {
  if (!field) {
    return <th className={`px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider ${className}`}>{label}</th>;
  }
  const isActive = currentSortBy === field;
  const nextOrder: SortOrder = isActive && currentSortOrder === 'ASC' ? 'DESC' : 'ASC';
  return (
    <th
      onClick={() => onSort(field, nextOrder)}
      className={`px-4 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer select-none whitespace-nowrap group ${isActive ? 'text-[#ff2d78]' : 'text-gray-500 dark:text-gray-400 hover:text-[#ff2d78]'} ${className}`}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <span className={`transition-opacity ${isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-50'}`}>
          {isActive && currentSortOrder === 'ASC' ? (
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
            </svg>
          ) : (
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          )}
        </span>
      </span>
    </th>
  );
};
