import AsyncStorage from '@react-native-async-storage/async-storage';

const USER_PHONE_KEY = '@kredit_user_phone';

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

