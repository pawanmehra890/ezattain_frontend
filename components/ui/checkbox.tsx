import React from 'react';
import cx from 'clsx';

interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'checked' | 'onChange'> {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

export function Checkbox({ checked, onCheckedChange, className = '', ...props }: CheckboxProps) {
  return (
    <input
      type="checkbox"
      {...props}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      className={cx(
        'h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:ring-offset-gray-800',
        className
      )}
    />
  );
}
