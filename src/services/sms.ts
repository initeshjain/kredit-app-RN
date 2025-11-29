import { PermissionsAndroid, Platform } from 'react-native';
// @ts-ignore - react-native-get-sms-android doesn't have TypeScript definitions
import SmsAndroid from 'react-native-get-sms-android';

export const requestSmsPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'android') {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.SEND_SMS,
        {
          title: 'SMS Permission',
          message: 'This app needs permission to send transaction notifications via SMS',
          buttonPositive: 'OK',
          buttonNegative: 'Cancel',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (err) {
      console.error('SMS permission error:', err);
      return false;
    }
  }
  return false;
};

export const sendTransactionSMS = async (
  phoneNumber: string,
  amount: number,
  note: string,
  senderName: string
): Promise<boolean> => {
  try {
    const hasPermission = await requestSmsPermission();
    if (!hasPermission) {
      console.warn('SMS permission denied, skipping SMS');
      return false;
    }

    // Clean phone number - remove all non-digit characters
    // The library expects just digits (no + sign)
    let cleanPhone = phoneNumber.replace(/[^\d]/g, '');
    
    // Remove leading 0 if present (for Indian numbers)
    if (cleanPhone.startsWith('0')) {
      cleanPhone = cleanPhone.substring(1);
    }
    
    // If number starts with country code (e.g., 91 for India), keep it
    // Otherwise, if it's a 10-digit number, assume it's Indian and add 91
    if (cleanPhone.length === 10 && !cleanPhone.startsWith('91')) {
      cleanPhone = '91' + cleanPhone;
    }
    
    const message = `You have a transaction of ₹${amount} with ${senderName}. Note: ${note || 'No note'}`;

    console.log('Sending SMS to:', cleanPhone, 'Message:', message);

    return new Promise((resolve) => {
      try {
        // Check if SmsAndroid is available
        if (!SmsAndroid) {
          console.error('SmsAndroid is not available');
          resolve(false);
          return;
        }

        // Log available methods for debugging
        console.log('SmsAndroid available methods:', Object.keys(SmsAndroid || {}));

        // Check for different method names
        if (SmsAndroid.autoSend) {
          console.log('Using autoSend method');
          SmsAndroid.autoSend(
            cleanPhone,
            message,
            (fail: any) => {
              console.error('SMS autoSend failed:', fail);
              resolve(false);
            },
            (success: any) => {
              console.log('SMS autoSend success:', success);
              resolve(true);
            }
          );
        } else if (SmsAndroid.sendSms) {
          console.log('Using sendSms method');
          SmsAndroid.sendSms(
            cleanPhone,
            message,
            (fail: any) => {
              console.error('SMS sendSms failed:', fail);
              resolve(false);
            },
            (success: any) => {
              console.log('SMS sendSms success:', success);
              resolve(true);
            }
          );
        } else if (SmsAndroid.send) {
          console.log('Using send method');
          // The send method expects an object with addressList array
          const addresses = JSON.stringify({
            addressList: [cleanPhone]
          });
          SmsAndroid.send(
            addresses,
            message,
            (fail: any) => {
              console.error('SMS send failed:', fail);
              resolve(false);
            },
            (success: any) => {
              console.log('SMS send success:', success);
              resolve(true);
            }
          );
        } else {
          console.error('No SMS sending method found. Available methods:', Object.keys(SmsAndroid));
          resolve(false);
        }
      } catch (err: any) {
        console.error('SMS send exception:', err);
        console.error('Exception message:', err?.message);
        console.error('Exception stack:', err?.stack);
        resolve(false);
      }
    });
  } catch (error) {
    console.error('SMS service error:', error);
    return false;
  }
};