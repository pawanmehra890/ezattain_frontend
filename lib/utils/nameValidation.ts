/**
 * Filters out numbers from name input
 * Allows letters, spaces, hyphens, apostrophes, and other common name characters
 * @param value - The input value
 * @returns The filtered value without numbers
 */
export function filterNumbersFromName(value: string): string {
  // Remove all digits (0-9)
  return value.replace(/[0-9]/g, '');
}
