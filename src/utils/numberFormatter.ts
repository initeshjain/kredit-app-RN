import { Currency } from './storage';

/**
 * Formats a number with comma separators
 * @param num - The number to format
 * @param decimals - Number of decimal places (default: 0)
 * @param currency - Currency type to determine numbering system (default: 'INR')
 * @returns Formatted number string (e.g., 1000 -> "1,000" for USD, "1,000" for INR; 142322 -> "142,322" for USD, "1,42,322" for INR)
 */
export const formatNumber = (num: number, decimals: number = 0, currency: Currency = 'INR'): string => {
  if (isNaN(num)) {
    return '0';
  }

  // Round to specified decimal places
  const rounded = decimals > 0 
    ? Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals)
    : Math.round(num);

  // Split into integer and decimal parts
  const parts = rounded.toString().split('.');
  const integerPart = parts[0];
  const decimalPart = parts[1] || '';

  let formattedInteger: string;

  if (currency === 'INR') {
    // Indian numbering system: first 3 digits from right, then groups of 2
    formattedInteger = '';
    const digits = integerPart.split('').reverse();
    
    for (let i = 0; i < digits.length; i++) {
      if (i === 3) {
        // After first 3 digits, add comma
        formattedInteger = ',' + formattedInteger;
      } else if (i > 3 && (i - 3) % 2 === 0) {
        // After that, add comma every 2 digits
        formattedInteger = ',' + formattedInteger;
      }
      formattedInteger = digits[i] + formattedInteger;
    }
  } else {
    // Standard numbering system: groups of 3 from right
    formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // Combine with decimal part if needed
  if (decimals > 0) {
    const paddedDecimal = decimalPart.padEnd(decimals, '0').slice(0, decimals);
    return paddedDecimal ? `${formattedInteger}.${paddedDecimal}` : formattedInteger;
  }

  return formattedInteger;
};

/**
 * Formats a currency amount with comma separators and 2 decimal places
 * @param amount - The amount to format
 * @param currency - Currency type to determine numbering system (default: 'INR')
 * @returns Formatted currency string (e.g., 1000 -> "1,000.00" for USD, "1,000.00" for INR; 142322 -> "142,322.00" for USD, "1,42,322.00" for INR)
 */
export const formatCurrency = (amount: number, currency: Currency = 'INR'): string => {
  return formatNumber(amount, 2, currency);
};

