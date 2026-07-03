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

/**
 * Capitalizes the first character of a name field value.
 */
export function capitalizeFirstChar(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Normalizes person name input: removes digits and capitalizes the first character.
 */
export function formatPersonNameInput(value: string): string {
  return capitalizeFirstChar(filterNumbersFromName(value));
}
