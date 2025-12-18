import AsyncStorage from '@react-native-async-storage/async-storage';

const USER_PHONE_KEY = '@kredit_user_phone';
const ACCESS_TOKEN_KEY = '@kredit_access_token';
const REFRESH_TOKEN_KEY = '@kredit_refresh_token';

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
  return token !== null;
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

// Clear all user data
export const clearAll = async (): Promise<void> => {
  await Promise.all([clearTokens(), clearUserPhone()]);
};

