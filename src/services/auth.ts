import axios, { AxiosResponse } from 'axios';
import { API_BASE_URL } from '../config';
import { setTokens, clearTokens, setUserPhone } from '../utils/storage';

export interface ILoginResponse {
  message: string;
  phone: string;
  email: string;
}

export interface IVerifyOTPResponse {
  message: string;
  accessToken: string;
  refreshToken: string;
  user: {
    phone: string;
    email: string;
  };
}

export interface IRefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
}

export const requestOTP = async (phone: string, email: string): Promise<ILoginResponse> => {
  try {
    const response: AxiosResponse<ILoginResponse> = await axios.post(
      `${API_BASE_URL}/api/auth/login`,
      { phone, email }
    );
    return response.data;
  } catch (error) {
    console.error('Error requesting OTP:', error);
    throw error;
  }
};

export const verifyOTP = async (phone: string, otp: string): Promise<IVerifyOTPResponse> => {
  try {
    const response: AxiosResponse<IVerifyOTPResponse> = await axios.post(
      `${API_BASE_URL}/api/auth/verify-otp`,
      { phone, otp }
    );
    
    // Save tokens and user phone to storage
    await setTokens(response.data.accessToken, response.data.refreshToken);
    await setUserPhone(response.data.user.phone);
    
    return response.data;
  } catch (error) {
    console.error('Error verifying OTP:', error);
    throw error;
  }
};

export const refreshToken = async (refreshTokenValue: string): Promise<IRefreshTokenResponse> => {
  try {
    const response: AxiosResponse<IRefreshTokenResponse> = await axios.post(
      `${API_BASE_URL}/api/auth/refresh-token`,
      { refreshToken: refreshTokenValue }
    );
    
    // Update tokens in storage
    await setTokens(response.data.accessToken, response.data.refreshToken);
    
    return response.data;
  } catch (error) {
    console.error('Error refreshing token:', error);
    // Clear tokens on refresh failure
    await clearTokens();
    throw error;
  }
};

export const logout = async (): Promise<void> => {
  await clearTokens();
};

export interface IUserProfile {
  phone: string;
  email: string;
  name: string;
}

export const getProfile = async (): Promise<IUserProfile> => {
  try {
    const { getAccessToken } = await import('../utils/storage');
    const token = await getAccessToken();
    
    const response: AxiosResponse<IUserProfile> = await axios.get(
      `${API_BASE_URL}/api/auth/profile`,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );
    
    return response.data;
  } catch (error) {
    console.error('Error getting profile:', error);
    throw error;
  }
};

export const updateProfile = async (name: string): Promise<IUserProfile> => {
  try {
    const { getAccessToken } = await import('../utils/storage');
    const token = await getAccessToken();
    
    const response: AxiosResponse<IUserProfile> = await axios.put(
      `${API_BASE_URL}/api/auth/profile`,
      { name },
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );
    
    return response.data;
  } catch (error) {
    console.error('Error updating profile:', error);
    throw error;
  }
};

