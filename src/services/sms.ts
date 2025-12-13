import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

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

  let cleanPhone = phoneNumber.replace(/[^\d]/g, '');

  if (cleanPhone.startsWith('0')) {
    cleanPhone = cleanPhone.substring(1);
  }

  if (cleanPhone.length === 10 && !cleanPhone.startsWith('91')) {
    cleanPhone = `91${cleanPhone}`;
  }

  return await sendSmsAuto(cleanPhone, message);
};
