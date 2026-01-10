import AsyncStorage from '@react-native-async-storage/async-storage';
import { createTransaction, updateTransaction } from './api';
import { ITransaction, ICreateTransactionDTO, IUpdateTransactionDTO } from '../types';

const PENDING_TRANSACTIONS_KEY = '@kredit_pending_transactions';
const PENDING_UPDATES_KEY = '@kredit_pending_updates';

interface PendingTransaction {
  id: string;
  type: 'create' | 'update';
  data: {
    receiver?: string;
    amount?: number;
    transactionDate?: Date;
    note?: string;
    isReceive?: boolean;
    transactionId?: string;
    updateData?: IUpdateTransactionDTO;
  };
  timestamp: number;
  retries: number;
}

// Check if device is online by making a simple request
// This is a fallback - we'll primarily rely on error handling
export const isOnline = async (): Promise<boolean> => {
  // We'll determine online status based on API call success/failure
  // This is a simple check - in production you might want to use NetInfo
  return true; // Assume online, let API calls fail if offline
};

// Get pending transactions
export const getPendingTransactions = async (): Promise<PendingTransaction[]> => {
  try {
    const data = await AsyncStorage.getItem(PENDING_TRANSACTIONS_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch (error) {
    console.error('Error getting pending transactions:', error);
    return [];
  }
};

// Add transaction to pending queue
export const addPendingTransaction = async (transaction: PendingTransaction): Promise<void> => {
  try {
    const pending = await getPendingTransactions();
    pending.push(transaction);
    await AsyncStorage.setItem(PENDING_TRANSACTIONS_KEY, JSON.stringify(pending));
  } catch (error) {
    console.error('Error adding pending transaction:', error);
  }
};

// Remove transaction from pending queue
export const removePendingTransaction = async (id: string): Promise<void> => {
  try {
    const pending = await getPendingTransactions();
    const filtered = pending.filter(t => t.id !== id);
    await AsyncStorage.setItem(PENDING_TRANSACTIONS_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error('Error removing pending transaction:', error);
  }
};

// Sync pending transactions when online
export const syncPendingTransactions = async (): Promise<void> => {
  const online = await isOnline();
  if (!online) {
    console.log('Device is offline, skipping sync');
    return;
  }

  const pending = await getPendingTransactions();
  if (pending.length === 0) {
    return;
  }

  console.log(`Syncing ${pending.length} pending transactions...`);

  for (const transaction of pending) {
    try {
      if (transaction.type === 'create' && transaction.data.receiver) {
        await createTransaction(
          transaction.data.receiver,
          transaction.data.amount!,
          new Date(transaction.data.transactionDate!),
          transaction.data.note || '',
          transaction.data.isReceive || false
        );
        await removePendingTransaction(transaction.id);
        console.log(`Synced transaction: ${transaction.id}`);
      } else if (transaction.type === 'update' && transaction.data.transactionId && transaction.data.updateData) {
        await updateTransaction(transaction.data.transactionId, transaction.data.updateData);
        await removePendingTransaction(transaction.id);
        console.log(`Synced update: ${transaction.id}`);
      }
    } catch (error) {
      console.error(`Error syncing transaction ${transaction.id}:`, error);
      // Increment retry count
      transaction.retries = (transaction.retries || 0) + 1;
      
      // If retries exceed 5, remove from queue (likely invalid data)
      if (transaction.retries >= 5) {
        console.warn(`Removing transaction ${transaction.id} after ${transaction.retries} failed attempts`);
        await removePendingTransaction(transaction.id);
      } else {
        // Update the transaction in storage with new retry count
        const allPending = await getPendingTransactions();
        const index = allPending.findIndex(t => t.id === transaction.id);
        if (index !== -1) {
          allPending[index] = transaction;
          await AsyncStorage.setItem(PENDING_TRANSACTIONS_KEY, JSON.stringify(allPending));
        }
      }
    }
  }
};

// Listen for network state changes and sync when online
let syncInterval: NodeJS.Timeout | null = null;

export const startOfflineSync = (): void => {
  // Sync immediately
  syncPendingTransactions();
  
  // Set up periodic sync (every 30 seconds)
  if (syncInterval) {
    clearInterval(syncInterval);
  }
  
  syncInterval = setInterval(() => {
    syncPendingTransactions();
  }, 30000); // 30 seconds
};

export const stopOfflineSync = (): void => {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }
};

