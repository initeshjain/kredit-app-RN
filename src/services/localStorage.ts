import AsyncStorage from '@react-native-async-storage/async-storage';
import { ITransaction, IContactWithBalance, IDashboardStats, IDashboardResponse } from '../types';

const TRANSACTIONS_PREFIX = '@kredit_transactions_';
const TRANSACTIONS_META_PREFIX = '@kredit_transactions_meta_';

interface TransactionMeta {
  lastSync: number;
  totalCount: number;
  hasMore: boolean;
}

// Get storage key for a user pair
const getStorageKey = (user1: string, user2: string): string => {
  // Sort phone numbers to ensure consistent key
  const phones = [user1, user2].sort();
  return `${TRANSACTIONS_PREFIX}${phones[0]}_${phones[1]}`;
};

const getMetaKey = (user1: string, user2: string): string => {
  const phones = [user1, user2].sort();
  return `${TRANSACTIONS_META_PREFIX}${phones[0]}_${phones[1]}`;
};

// Store transactions locally
export const storeTransactions = async (
  user1: string,
  user2: string,
  transactions: ITransaction[],
  meta?: Partial<TransactionMeta>
): Promise<void> => {
  try {
    const key = getStorageKey(user1, user2);
    const metaKey = getMetaKey(user1, user2);
    
    // Get existing transactions
    const existing = await getStoredTransactions(user1, user2);
    
    // Merge transactions (avoid duplicates by _id)
    const transactionMap = new Map<string, ITransaction>();
    
    // Add existing transactions
    existing.forEach(tx => {
      transactionMap.set(tx._id.toString(), tx);
    });
    
    // Add/update new transactions
    transactions.forEach(tx => {
      transactionMap.set(tx._id.toString(), tx);
    });
    
    // Convert back to array and sort by transactionDate
    const merged = Array.from(transactionMap.values()).sort((a, b) => {
      return new Date(a.transactionDate).getTime() - new Date(b.transactionDate).getTime();
    });
    
    await AsyncStorage.setItem(key, JSON.stringify(merged));
    
    // Store metadata
    if (meta) {
      const existingMeta = await getTransactionMeta(user1, user2);
      const updatedMeta: TransactionMeta = {
        lastSync: meta.lastSync || Date.now(),
        totalCount: meta.totalCount !== undefined ? meta.totalCount : existingMeta?.totalCount || merged.length,
        hasMore: meta.hasMore !== undefined ? meta.hasMore : existingMeta?.hasMore || false
      };
      await AsyncStorage.setItem(metaKey, JSON.stringify(updatedMeta));
    }
  } catch (error) {
    console.error('Error storing transactions:', error);
  }
};

// Get stored transactions
export const getStoredTransactions = async (
  user1: string,
  user2: string
): Promise<ITransaction[]> => {
  try {
    const key = getStorageKey(user1, user2);
    const data = await AsyncStorage.getItem(key);
    if (!data) return [];
    return JSON.parse(data);
  } catch (error) {
    console.error('Error getting stored transactions:', error);
    return [];
  }
};

// Get transaction metadata
export const getTransactionMeta = async (
  user1: string,
  user2: string
): Promise<TransactionMeta | null> => {
  try {
    const metaKey = getMetaKey(user1, user2);
    const data = await AsyncStorage.getItem(metaKey);
    if (!data) return null;
    return JSON.parse(data);
  } catch (error) {
    console.error('Error getting transaction meta:', error);
    return null;
  }
};

// Add a single transaction to local storage
export const addTransactionToStorage = async (
  user1: string,
  user2: string,
  transaction: ITransaction
): Promise<void> => {
  try {
    const existing = await getStoredTransactions(user1, user2);
    const updated = [...existing, transaction].sort((a, b) => {
      return new Date(a.transactionDate).getTime() - new Date(b.transactionDate).getTime();
    });
    await storeTransactions(user1, user2, updated);
  } catch (error) {
    console.error('Error adding transaction to storage:', error);
  }
};

// Update a transaction in local storage
export const updateTransactionInStorage = async (
  user1: string,
  user2: string,
  transactionId: string,
  updateData: Partial<ITransaction>
): Promise<void> => {
  try {
    const existing = await getStoredTransactions(user1, user2);
    const updated = existing.map(tx => {
      if (tx._id.toString() === transactionId) {
        return { ...tx, ...updateData };
      }
      return tx;
    });
    await storeTransactions(user1, user2, updated);
  } catch (error) {
    console.error('Error updating transaction in storage:', error);
  }
};

// Clear stored transactions for a user pair
export const clearStoredTransactions = async (
  user1: string,
  user2: string
): Promise<void> => {
  try {
    const key = getStorageKey(user1, user2);
    const metaKey = getMetaKey(user1, user2);
    await AsyncStorage.multiRemove([key, metaKey]);
  } catch (error) {
    console.error('Error clearing stored transactions:', error);
  }
};

// Dashboard storage
const DASHBOARD_KEY = '@kredit_dashboard';
const DASHBOARD_META_KEY = '@kredit_dashboard_meta';

interface DashboardMeta {
  lastSync: number;
}

// Store dashboard data locally
export const storeDashboard = async (
  dashboardData: IDashboardResponse,
  meta?: Partial<DashboardMeta>
): Promise<void> => {
  try {
    await AsyncStorage.setItem(DASHBOARD_KEY, JSON.stringify(dashboardData));
    
    if (meta) {
      const existingMeta = await getDashboardMeta();
      const updatedMeta: DashboardMeta = {
        lastSync: meta.lastSync || Date.now()
      };
      await AsyncStorage.setItem(DASHBOARD_META_KEY, JSON.stringify(updatedMeta));
    }
  } catch (error) {
    console.error('Error storing dashboard:', error);
  }
};

// Get stored dashboard data
export const getStoredDashboard = async (): Promise<IDashboardResponse | null> => {
  try {
    const data = await AsyncStorage.getItem(DASHBOARD_KEY);
    if (!data) return null;
    return JSON.parse(data);
  } catch (error) {
    console.error('Error getting stored dashboard:', error);
    return null;
  }
};

// Get dashboard metadata
export const getDashboardMeta = async (): Promise<DashboardMeta | null> => {
  try {
    const data = await AsyncStorage.getItem(DASHBOARD_META_KEY);
    if (!data) return null;
    return JSON.parse(data);
  } catch (error) {
    console.error('Error getting dashboard meta:', error);
    return null;
  }
};
