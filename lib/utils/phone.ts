/**
 * Helper function to format phone number.
 * Preserves international numbers starting with '+' and formats standard 10-digit US/Canada numbers.
 * @param value - Phone number string
 * @returns Formatted phone number string
 */
export function formatPhoneNumber(value: string): string {
  if (!value) return '';
  const clean = value.trim();

  // If it starts with '+', it's an international number - return as is
  if (clean.startsWith('+')) {
    return clean;
  }

  const numericValue = clean.replace(/\D/g, '');
  
  // If numeric length is greater than 10, treat as a potential international number and return clean
  if (numericValue.length > 10) {
    return clean;
  }

  const slicedNumeric = numericValue.slice(0, 10);
  if (slicedNumeric.length <= 3) {
    return slicedNumeric;
  } else if (slicedNumeric.length <= 6) {
    return `${slicedNumeric.slice(0, 3)} ${slicedNumeric.slice(3)}`;
  } else {
    return `${slicedNumeric.slice(0, 3)} ${slicedNumeric.slice(3, 6)} ${slicedNumeric.slice(6)}`;
  }
}

/**
 * Helper function to remove formatting (dashes, spaces, etc.) from phone number.
 * Preserves a leading '+' for international codes if present.
 * @param value - Phone number string
 * @returns Phone number string with only digits, optionally prefixed with '+'
 */
export function removePhoneFormatting(value: string): string {
  if (!value) return '';
  const clean = value.trim();
  if (clean.startsWith('+')) {
    return '+' + clean.replace(/\D/g, '');
  }
  return clean.replace(/\D/g, '');
}

