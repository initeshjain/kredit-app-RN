export const API_BASE_URL = 'https://kredit-app-backend.onrender.com';
// For physical device, use: 'http://YOUR_PC_IP:8080'

export const ENDPOINTS = {
  TRANSACTIONS: `${API_BASE_URL}/api/transactions`,
  BETWEEN: (user1: string, user2: string) => 
    `${API_BASE_URL}/api/transactions/between/${user1}/${user2}`,
  BALANCE: (user1: string, user2: string) => 
    `${API_BASE_URL}/api/transactions/balance/${user1}/${user2}`,
  SMS_STATUS: (id: string) => 
    `${API_BASE_URL}/api/transactions/${id}/sms-status`,
  DASHBOARD: (userPhone: string) => 
    `${API_BASE_URL}/api/transactions/dashboard/${userPhone}`
} as const;
