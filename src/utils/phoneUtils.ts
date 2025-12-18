/**
 * Removes country code from phone number for local SMS
 * Country codes can be 1-3 digits (e.g., +1 for USA, +91 for India, +123 for some countries)
 * 
 * @param phoneNumber - Phone number with or without country code (e.g., +919876543210 or 9876543210)
 * @returns Local phone number without country code
 */
export const removeCountryCode = (phoneNumber: string): string => {
  // Remove all non-digit characters first
  let cleanPhone = phoneNumber.replace(/[^\d]/g, '');

  // Remove leading 0 if present (common in some countries like India: 09876543210)
  if (cleanPhone.startsWith('0')) {
    cleanPhone = cleanPhone.substring(1);
  }

  // Common country codes to detect and remove
  // USA/Canada: +1 (1 digit)
  // India: +91 (2 digits)
  // UK: +44 (2 digits)
  // Many others: 1-3 digits
  
  // If the number starts with a known country code, remove it
  // We'll check for common patterns:
  
  // 1-digit country codes (USA, Canada): +1
  if (cleanPhone.length >= 11 && cleanPhone.startsWith('1') && cleanPhone.length === 11) {
    // USA/Canada: 10 digits after +1
    return cleanPhone.substring(1);
  }
  
  // 2-digit country codes (India, UK, etc.)
  const twoDigitCountryCodes = ['91', '44', '86', '81', '49', '33', '39', '34', '61', '7'];
  for (const code of twoDigitCountryCodes) {
    if (cleanPhone.startsWith(code) && cleanPhone.length >= 12) {
      // Remove 2-digit country code
      return cleanPhone.substring(code.length);
    }
  }
  
  // 3-digit country codes (less common)
  // If number is very long (15+ digits), likely has 3-digit country code
  if (cleanPhone.length >= 13) {
    // Try removing first 3 digits as country code
    const without3Digits = cleanPhone.substring(3);
    // If result is reasonable length (7-12 digits), assume it was a country code
    if (without3Digits.length >= 7 && without3Digits.length <= 12) {
      return without3Digits;
    }
  }
  
  // If we can't detect country code, return as-is
  // This handles cases where contacts are already in local format
  return cleanPhone;
};

