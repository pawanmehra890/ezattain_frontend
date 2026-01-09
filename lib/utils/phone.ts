/**
 * Helper function to format phone number as XXX-XXX-XXXX
 * @param value - Phone number string (can contain digits and dashes)
 * @returns Formatted phone number string (XXX-XXX-XXXX)
 */
export function formatPhoneNumber(value: string): string {
  const numericValue = value.replace(/\D/g, '').slice(0, 10);
  if (numericValue.length <= 3) {
    return numericValue;
  } else if (numericValue.length <= 6) {
    return `${numericValue.slice(0, 3)}-${numericValue.slice(3)}`;
  } else {
    return `${numericValue.slice(0, 3)}-${numericValue.slice(3, 6)}-${numericValue.slice(6)}`;
  }
}

/**
 * Helper function to remove formatting (dashes) from phone number
 * @param value - Phone number string (can contain digits and dashes)
 * @returns Phone number string with only digits
 */
export function removePhoneFormatting(value: string): string {
  return value.replace(/\D/g, '');
}
