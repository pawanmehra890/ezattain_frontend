/**
 * Generates a secure random password
 * @param length - Length of the password (default: 12)
 * @param options - Password generation options
 * @returns A secure random password string
 */
export function generateSecurePassword(
  length: number = 12,
  options: {
    includeUppercase?: boolean;
    includeLowercase?: boolean;
    includeNumbers?: boolean;
    includeSymbols?: boolean;
  } = {}
): string {
  const {
    includeUppercase = true,
    includeLowercase = true,
    includeNumbers = true,
    includeSymbols = true,
  } = options;

  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';

  let charset = '';
  if (includeUppercase) charset += uppercase;
  if (includeLowercase) charset += lowercase;
  if (includeNumbers) charset += numbers;
  if (includeSymbols) charset += symbols;

  // Ensure at least one character from each selected category
  let password = '';
  if (includeUppercase) {
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
  }
  if (includeLowercase) {
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
  }
  if (includeNumbers) {
    password += numbers[Math.floor(Math.random() * numbers.length)];
  }
  if (includeSymbols) {
    password += symbols[Math.floor(Math.random() * symbols.length)];
  }

  // Fill the rest randomly
  for (let i = password.length; i < length; i++) {
    password += charset[Math.floor(Math.random() * charset.length)];
  }

  // Shuffle the password to avoid predictable patterns
  return password
    .split('')
    .sort(() => Math.random() - 0.5)
    .join('');
}

export const ACTIVATION_PASSWORD_SPECIAL_CHARS = '!@#$%^&*()_+-=[]{}|;:,.<>?';

export const ACTIVATION_PASSWORD_REQUIREMENTS = [
  'Password must be at least 8 characters long',
  'Password must contain at least one uppercase letter (A-Z)',
  'Password must contain at least one lowercase letter (a-z)',
  `Password must contain at least one special character (${ACTIVATION_PASSWORD_SPECIAL_CHARS})`,
] as const;

/**
 * Password policy for company signup activation.
 */
export function validateActivationPassword(password: string): {
  isValid: boolean;
  message: string;
  errors: string[];
} {
  const errors: string[] = [];

  if (!password) {
    return {
      isValid: false,
      message: 'Password is required',
      errors: ['Password is required'],
    };
  }

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter (A-Z)');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter (a-z)');
  }

  if (!/[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(password)) {
    errors.push(`Password must contain at least one special character (${ACTIVATION_PASSWORD_SPECIAL_CHARS})`);
  }

  if (errors.length > 0) {
    return {
      isValid: false,
      message: errors.join('. '),
      errors,
    };
  }

  return {
    isValid: true,
    message: 'Password meets all requirements.',
    errors: [],
  };
}

/**
 * Validates password strength - requires complex password
 * @param password - Password to validate
 * @returns Object with validation result and message
 */
export function validatePasswordStrength(password: string): {
  isValid: boolean;
  strength: 'weak' | 'medium' | 'strong';
  message: string;
  errors: string[];
} {
  const errors: string[] = [];

  if (!password) {
    return {
      isValid: false,
      strength: 'weak',
      message: 'Password is required',
      errors: ['Password is required'],
    };
  }

  // Minimum length check
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }

  // Uppercase check
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter (A-Z)');
  }

  // Lowercase check
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter (a-z)');
  }

  // Numbers check
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number (0-9)');
  }

  // Symbols check
  if (!/[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(password)) {
    errors.push('Password must contain at least one special character (!@#$%^&*()_+-=[]{}|;:,.<>?)');
  }

  // If there are any errors, password is invalid
  if (errors.length > 0) {
    return {
      isValid: false,
      strength: 'weak',
      message: errors.join('. '),
      errors,
    };
  }

  // All requirements met - determine strength
  let strength = 0;
  if (password.length >= 12) strength++;
  if (password.length >= 16) strength++;
  if (/[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]{2,}/.test(password)) strength++; // Multiple symbols

  if (strength >= 2) {
    return {
      isValid: true,
      strength: 'strong',
      message: 'Password strength is strong.',
      errors: [],
    };
  } else {
    return {
      isValid: true,
      strength: 'medium',
      message: 'Password meets all requirements.',
      errors: [],
    };
  }
}
