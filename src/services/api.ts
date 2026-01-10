import axios, { AxiosResponse, AxiosError } from 'axios';
import { ENDPOINTS, API_BASE_URL } from '../config';
import { 
  ITransaction, 
  ICreateTransactionDTO,
  IUpdateTransactionDTO, 
  ISmsStatus, 
  IBalanceResponse,
  IDashboardResponse
} from '../types';
import { getAccessToken, getRefreshToken } from '../utils/storage';
import { refreshToken } from './auth';

// Create axios instance with interceptors
const apiClient = axios.create({
  baseURL: API_BASE_URL,
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  async (config) => {
    const token = await getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
apiClient.interceptors.response.use(
  (response) => {
    // If response includes new tokens, update them
    if (response.data.accessToken && response.data.refreshToken) {
      const { setTokens } = require('../utils/storage');
      setTokens(response.data.accessToken, response.data.refreshToken);
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as any;

    // If 401 and not already retried, try to refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshTokenValue = await getRefreshToken();
        if (refreshTokenValue) {
          const { accessToken } = await refreshToken(refreshTokenValue);
          
          // Retry original request with new token
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return apiClient(originalRequest);
        }
      } catch (refreshError: any) {
        // Refresh failed - only clear tokens if it's an auth error (401/403), not a network error
        // Don't clear tokens on network errors to allow offline usage
        if (refreshError?.response?.status === 401 || refreshError?.response?.status === 403) {
          const { clearAll } = require('../utils/storage');
          await clearAll();
        }
        return Promise.reject(refreshError);
      }
    }

    // Mark network errors for offline handling
    if (!error.response && (error.code === 'ERR_NETWORK' || error.message?.includes('Network'))) {
      (error as any).isNetworkError = true;
    }

    return Promise.reject(error);
  }
);

export interface ITransactionsResponse {
  transactions: ITransaction[];
  pagination: {
    total: number;
    limit: number;
    skip: number;
    hasMore: boolean;
  };
}

export const getTransactionsBetween = async (
  user2: string,
  limit: number = 20,
  skip: number = 0,
  sort: 'asc' | 'desc' = 'asc'
): Promise<ITransactionsResponse> => {
  try {
    const response: AxiosResponse<ITransactionsResponse> = await apiClient.get(
      ENDPOINTS.BETWEEN(user2),
      {
        params: {
          limit,
          skip,
          sort
        }
      }
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching transactions:', error);
    throw error;
  }
};

export const createTransaction = async (
  receiver: string,
  amount: number,
  transactionDate: Date,
  note?: string,
  isReceive?: boolean
): Promise<ITransaction> => {
  try {
    const transactionData: Omit<ICreateTransactionDTO, 'sender'> & { isReceive?: boolean } = {
      receiver,
      amount,
      transactionDate,
      note: note || '',
      isReceive: isReceive || false
    };
    const response: AxiosResponse<ITransaction> = await apiClient.post(
      ENDPOINTS.TRANSACTIONS,
      transactionData
    );
    return response.data;
  } catch (error) {
    console.error('Error creating transaction:', error);
    throw error;
  }
};

export const updateTransaction = async (
  transactionId: string,
  updateData: IUpdateTransactionDTO
): Promise<ITransaction> => {
  try {
    const response: AxiosResponse<ITransaction> = await apiClient.put(
      `${ENDPOINTS.TRANSACTIONS}/${transactionId}`,
      updateData
    );
    return response.data;
  } catch (error) {
    console.error('Error updating transaction:', error);
    throw error;
  }
};

export const updateSmsStatus = async (
  transactionId: string, 
  smsStatus: ISmsStatus
): Promise<ITransaction> => {
  try {
    const response: AxiosResponse<ITransaction> = await apiClient.patch(
      ENDPOINTS.SMS_STATUS(transactionId),
      smsStatus
    );
    return response.data;
  } catch (error) {
    console.error('Error updating SMS status:', error);
    throw error;
  }
};

export const getBalance = async (
  user2: string
): Promise<number> => {
  try {
    const response: AxiosResponse<IBalanceResponse> = await apiClient.get(
      ENDPOINTS.BALANCE(user2)
    );
    return response.data.balance;
  } catch (error) {
    console.error('Error fetching balance:', error);
    throw error;
  }
};

export const pingServer = async (): Promise<boolean> => {
  try {
    const response: AxiosResponse = await apiClient.get('/');
    return response.status === 200;
  } catch (error) {
    console.error('Error pinging server:', error);
    throw error;
  }
};

export const getDashboard = async (): Promise<IDashboardResponse> => {
  try {
    const response: AxiosResponse<IDashboardResponse> = await apiClient.get(
      ENDPOINTS.DASHBOARD
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching dashboard:', error);
    throw error;
  }
};

// Export apiClient so it can be used in other files (e.g., storage.ts for isAuthenticated)
export { apiClient };