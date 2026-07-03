export const COUNTRY_CODES = [
  { code: '+1', flag: '🇺🇸', name: 'United States' },
  { code: '+1', flag: '🇨🇦', name: 'Canada' },
  { code: '+91', flag: '🇮🇳', name: 'India' },
  { code: '+44', flag: '🇬🇧', name: 'United Kingdom' },
  { code: '+61', flag: '🇦🇺', name: 'Australia' },
  { code: '+971', flag: '🇦🇪', name: 'United Arab Emirates' },
  { code: '+55', flag: '🇧🇷', name: 'Brazil' },
  { code: '+86', flag: '🇨🇳', name: 'China' },
  { code: '+33', flag: '🇫🇷', name: 'France' },
  { code: '+49', flag: '🇩🇪', name: 'Germany' },
  { code: '+39', flag: '🇮🇹', name: 'Italy' },
  { code: '+81', flag: '🇯🇵', name: 'Japan' },
  { code: '+52', flag: '🇲🇽', name: 'Mexico' },
  { code: '+7', flag: '🇷🇺', name: 'Russia' },
  { code: '+27', flag: '🇿🇦', name: 'South Africa' },
  { code: '+34', flag: '🇪🇸', name: 'Spain' },
  { code: '+41', flag: '🇨🇭', name: 'Switzerland' },
  { code: '+90', flag: '🇹🇷', name: 'Turkey' },
  { code: '+54', flag: '🇦🇷', name: 'Argentina' },
  { code: '+43', flag: '🇦🇹', name: 'Austria' },
  { code: '+32', flag: '🇧🇪', name: 'Belgium' },
  { code: '+56', flag: '🇨🇱', name: 'Chile' },
  { code: '+57', flag: '🇨🇴', name: 'Colombia' },
  { code: '+45', flag: '🇩🇰', name: 'Denmark' },
  { code: '+20', flag: '🇪🇬', name: 'Egypt' },
  { code: '+358', flag: '🇫🇮', name: 'Finland' },
  { code: '+30', flag: '🇬🇷', name: 'Greece' },
  { code: '+852', flag: '🇭🇰', name: 'Hong Kong' },
  { code: '+62', flag: '🇮🇩', name: 'Indonesia' },
  { code: '+353', flag: '🇮🇪', name: 'Ireland' },
  { code: '+972', flag: '🇮🇱', name: 'Israel' },
  { code: '+60', flag: '🇲🇾', name: 'Malaysia' },
  { code: '+31', flag: '🇳🇱', name: 'Netherlands' },
  { code: '+64', flag: '🇳🇿', name: 'New Zealand' },
  { code: '+47', flag: '🇳🇴', name: 'Norway' },
  { code: '+63', flag: '🇵🇭', name: 'Philippines' },
  { code: '+48', flag: '🇵🇱', name: 'Poland' },
  { code: '+351', flag: '🇵🇹', name: 'Portugal' },
  { code: '+65', flag: '🇸🇬', name: 'Singapore' },
  { code: '+82', flag: '🇰🇷', name: 'South Korea' },
  { code: '+46', flag: '🇸🇪', name: 'Sweden' },
  { code: '+66', flag: '🇹🇭', name: 'Thailand' },
  { code: '+380', flag: '🇺🇦', name: 'Ukraine' },
  { code: '+84', flag: '🇻🇳', name: 'Vietnam' },
];

export const parsePhoneWithCountryCode = (fullPhone: string, countryCode?: string) => {
  if (countryCode) {
    return {
      code: countryCode,
      number: fullPhone.replace(/\D/g, ''),
    };
  }

  const clean = fullPhone.trim();
  if (clean.startsWith('+')) {
    const commonCodes = ['+1', '+91', '+44', '+61', '+971'];
    for (const code of commonCodes) {
      if (clean.startsWith(code)) {
        return {
          code,
          number: clean.slice(code.length).replace(/\D/g, ''),
        };
      }
    }
    const match = clean.match(/^\+(\d{1,3})/);
    if (match) {
      return {
        code: `+${match[1]}`,
        number: clean.slice(match[0].length).replace(/\D/g, ''),
      };
    }
  }

  return {
    code: '+1',
    number: clean.replace(/\D/g, ''),
  };
};
