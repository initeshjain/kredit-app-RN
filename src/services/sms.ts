import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { removeCountryCode } from '../utils/phoneUtils';

const { SmsSender } = NativeModules;

export const requestSmsPermission = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') {
    return false;
  }

  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.SEND_SMS
  );

  return granted === PermissionsAndroid.RESULTS.GRANTED;
};

const sendSmsAuto = async (
  phone: string,
  message: string
): Promise<boolean> => {
  if (Platform.OS !== 'android') {
    return false;
  }

  if (!SmsSender || typeof SmsSender.sendSms !== 'function') {
    return false;
  }

  try {
    return await SmsSender.sendSms(phone, message);
  } catch {
    return false;
  }
};

export const sendTransactionSMS = async (
  phoneNumber: string,
  message: string
): Promise<boolean> => {
  if (Platform.OS !== 'android') {
    return false;
  }

  const hasPermission = await requestSmsPermission();
  if (!hasPermission) {
    return false;
  }

  // Remove country code properly (handles +1, +91, +123, etc.)
  // This ensures USA numbers (+1) and India numbers (+91) are handled correctly
  const localPhone = removeCountryCode(phoneNumber);

  // Use the local phone number for SMS (no country code needed for local SMS)
  return await sendSmsAuto(localPhone, message);
};
