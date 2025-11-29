import axios, { AxiosResponse } from 'axios';
import { ENDPOINTS, API_BASE_URL } from '../config';
import { 
  ITransaction, 
  ICreateTransactionDTO, 
  ISmsStatus, 
  IBalanceResponse,
  IDashboardResponse
} from '../types';

export const getTransactionsBetween = async (
  user1: string, 
  user2: string
): Promise<ITransaction[]> => {
  try {
    const response: AxiosResponse<ITransaction[]> = await axios.get(
      ENDPOINTS.BETWEEN(user1, user2)
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching transactions:', error);
    throw error;
  }
};

export const createTransaction = async (
  transactionData: ICreateTransactionDTO
): Promise<ITransaction> => {
  try {
    const response: AxiosResponse<ITransaction> = await axios.post(
      ENDPOINTS.TRANSACTIONS,
      transactionData
    );
    return response.data;
  } catch (error) {
    console.error('Error creating transaction:', error);
    throw error;
  }
};

export const updateSmsStatus = async (
  transactionId: string, 
  smsStatus: ISmsStatus
): Promise<ITransaction> => {
  try {
    const response: AxiosResponse<ITransaction> = await axios.patch(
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
  user1: string, 
  user2: string
): Promise<number> => {
  try {
    const response: AxiosResponse<IBalanceResponse> = await axios.get(
      ENDPOINTS.BALANCE(user1, user2)
    );
    return response.data.balance;
  } catch (error) {
    console.error('Error fetching balance:', error);
    throw error;
  }
};

export const pingServer = async (): Promise<boolean> => {
  try {
    const response: AxiosResponse = await axios.get(API_BASE_URL);
    return response.status === 200;
  } catch (error) {
    console.error('Error pinging server:', error);
    throw error;
  }
};

export const getDashboard = async (userPhone: string): Promise<IDashboardResponse> => {
  try {
    const response: AxiosResponse<IDashboardResponse> = await axios.get(
      ENDPOINTS.DASHBOARD(userPhone)
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching dashboard:', error);
    throw error;
  }
};