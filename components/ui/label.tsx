import React from 'react';
import cx from 'clsx';

export function Label({ children, className = '', ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label {...props} className={cx('text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1', className)}>
      {children}
    </label>
  );
}
