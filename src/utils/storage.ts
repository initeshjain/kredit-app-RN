import AsyncStorage from '@react-native-async-storage/async-storage';
import { ENDPOINTS } from '../config';
import { apiClient } from '../services/api';

const USER_PHONE_KEY = '@kredit_user_phone';
const ACCESS_TOKEN_KEY = '@kredit_access_token';
const REFRESH_TOKEN_KEY = '@kredit_refresh_token';
const CURRENCY_KEY = '@kredit_currency';
const PASSCODE_KEY = '@kredit_passcode';
const BIOMETRIC_ENABLED_KEY = '@kredit_biometric_enabled';
const AD_SHOWN_KEY = '@kredit_ad_shown';

// Token management
export const getAccessToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
  } catch (error) {
    console.error('Error getting access token:', error);
    return null;
  }
};

export const getRefreshToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
  } catch (error) {
    console.error('Error getting refresh token:', error);
    return null;
  }
};

export const setTokens = async (accessToken: string, refreshToken: string): Promise<boolean> => {
  try {
    await AsyncStorage.multiSet([
      [ACCESS_TOKEN_KEY, accessToken],
      [REFRESH_TOKEN_KEY, refreshToken]
    ]);
    return true;
  } catch (error) {
    console.error('Error setting tokens:', error);
    return false;
  }
};

export const clearTokens = async (): Promise<void> => {
  try {
    await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]);
  } catch (error) {
    console.error('Error clearing tokens:', error);
  }
};

export const isAuthenticated = async (): Promise<boolean> => {
  const token = await getAccessToken();
  if (!token) {
    return false;
  }
  
  // Verify user exists in database by calling backend
  // Use apiClient instead of plain axios so token refresh interceptor handles expired tokens
  try {
    const response = await apiClient.get(ENDPOINTS.VERIFY_USER, {
      timeout: 5000 // 5 second timeout
    });
    
    return response.data?.valid === true;
  } catch (error: any) {
    // If verification fails after refresh attempt (401, 404, etc.), 
    // user doesn't exist or refresh token is also invalid
    console.error('User verification failed:', error.response?.status, error.message);
    // Clear invalid tokens
    await clearTokens();
    await clearUserPhone();
    return false;
  }
};

// User phone management (kept for backward compatibility)
export const getUserPhone = async (): Promise<string | null> => {
  try {
    const phone = await AsyncStorage.getItem(USER_PHONE_KEY);
    return phone;
  } catch (error) {
    console.error('Error getting user phone:', error);
    return null;
  }
};

export const setUserPhone = async (phone: string): Promise<boolean> => {
  try {
    await AsyncStorage.setItem(USER_PHONE_KEY, phone);
    return true;
  } catch (error) {
    console.error('Error setting user phone:', error);
    return false;
  }
};

export const clearUserPhone = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(USER_PHONE_KEY);
  } catch (error) {
    console.error('Error clearing user phone:', error);
  }
};

// Currency management
export type Currency =
| 'AED' | 'AFN' | 'ALL' | 'AMD' | 'ANG' | 'AOA' | 'ARS' | 'AUD'
| 'AWG' | 'AZN' | 'BAM' | 'BBD' | 'BDT' | 'BGN' | 'BHD' | 'BIF'
| 'BMD' | 'BND' | 'BOB' | 'BRL' | 'BSD' | 'BTN' | 'BWP' | 'BYN'
| 'BZD' | 'CAD' | 'CDF' | 'CHF' | 'CLP' | 'CNY' | 'COP' | 'CRC'
| 'CUP' | 'CVE' | 'CZK' | 'DJF' | 'DKK' | 'DOP' | 'DZD' | 'EGP'
| 'ERN' | 'ETB' | 'EUR' | 'FJD' | 'FKP' | 'FOK' | 'GBP' | 'GEL'
| 'GGP' | 'GHS' | 'GIP' | 'GMD' | 'GNF' | 'GTQ' | 'GYD' | 'HKD'
| 'HNL' | 'HRK' | 'HTG' | 'HUF' | 'IDR' | 'ILS' | 'IMP' | 'INR'
| 'IQD' | 'IRR' | 'ISK' | 'JEP' | 'JMD' | 'JOD' | 'JPY' | 'KES'
| 'KGS' | 'KHR' | 'KID' | 'KMF' | 'KRW' | 'KWD' | 'KYD' | 'KZT'
| 'LAK' | 'LBP' | 'LKR' | 'LRD' | 'LSL' | 'LYD' | 'MAD' | 'MDL'
| 'MGA' | 'MKD' | 'MMK' | 'MNT' | 'MOP' | 'MRU' | 'MUR' | 'MVR'
| 'MWK' | 'MXN' | 'MYR' | 'MZN' | 'NAD' | 'NGN' | 'NIO' | 'NOK'
| 'NPR' | 'NZD' | 'OMR' | 'PAB' | 'PEN' | 'PGK' | 'PHP' | 'PKR'
| 'PLN' | 'PYG' | 'QAR' | 'RON' | 'RSD' | 'RUB' | 'RWF' | 'SAR'
| 'SBD' | 'SCR' | 'SDG' | 'SEK' | 'SGD' | 'SHP' | 'SLE' | 'SOS'
| 'SRD' | 'SSP' | 'STN' | 'SYP' | 'SZL' | 'THB' | 'TJS' | 'TMT'
| 'TND' | 'TOP' | 'TRY' | 'TTD' | 'TVD' | 'TWD' | 'TZS' | 'UAH'
| 'UGX' | 'USD' | 'UYU' | 'UZS' | 'VES' | 'VND' | 'VUV' | 'WST'
| 'XAF' | 'XCD' | 'XOF' | 'XPF' | 'YER' | 'ZAR' | 'ZMW' | 'ZWL';

export const getCurrency = async (): Promise<Currency> => {
  try {
    const currency = await AsyncStorage.getItem(CURRENCY_KEY);
    return (currency as Currency) || 'INR'; // Default to INR
  } catch (error) {
    console.error('Error getting currency:', error);
    return 'INR';
  }
};

export const setCurrency = async (currency: Currency): Promise<boolean> => {
  try {
    await AsyncStorage.setItem(CURRENCY_KEY, currency);
    return true;
  } catch (error) {
    console.error('Error setting currency:', error);
    return false;
  }
};

// Passcode management
export const getPasscode = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(PASSCODE_KEY);
  } catch (error) {
    console.error('Error getting passcode:', error);
    return null;
  }
};

export const setPasscode = async (passcode: string): Promise<boolean> => {
  try {
    await AsyncStorage.setItem(PASSCODE_KEY, passcode);
    return true;
  } catch (error) {
    console.error('Error setting passcode:', error);
    return false;
  }
};

export const clearPasscode = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(PASSCODE_KEY);
  } catch (error) {
    console.error('Error clearing passcode:', error);
  }
};

export const hasPasscode = async (): Promise<boolean> => {
  const passcode = await getPasscode();
  return passcode !== null && passcode.length > 0;
};

// Biometric authentication management
export const getBiometricEnabled = async (): Promise<boolean> => {
  try {
    const enabled = await AsyncStorage.getItem(BIOMETRIC_ENABLED_KEY);
    return enabled === 'true';
  } catch (error) {
    console.error('Error getting biometric enabled:', error);
    return false;
  }
};

export const setBiometricEnabled = async (enabled: boolean): Promise<boolean> => {
  try {
    await AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, enabled.toString());
    return true;
  } catch (error) {
    console.error('Error setting biometric enabled:', error);
    return false;
  }
};

export const hasAdBeenShown = async (): Promise<boolean> => {
  try {
    const value = await AsyncStorage.getItem(AD_SHOWN_KEY);
    return value === 'true';
  } catch (error) {
    console.error('Error checking ad shown status:', error);
    return false;
  }
};

export const setAdShown = async (): Promise<boolean> => {
  try {
    await AsyncStorage.setItem(AD_SHOWN_KEY, 'true');
    return true;
  } catch (error) {
    console.error('Error setting ad shown status:', error);
    return false;
  }
};

// Clear all user data
export const clearAll = async (): Promise<void> => {
  await Promise.all([clearTokens(), clearUserPhone()]);
};

