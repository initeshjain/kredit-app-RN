export const API_BASE_URL = 'https://kreditapi.noobgeek.in';
// For physical device, use: 'http://YOUR_PC_IP:8080'

export const ENDPOINTS = {
  TRANSACTIONS: `${API_BASE_URL}/api/transactions`,
  BETWEEN: (user2: string) => 
    `${API_BASE_URL}/api/transactions/between/${user2}`,
  BALANCE: (user2: string) => 
    `${API_BASE_URL}/api/transactions/balance/${user2}`,
  SMS_STATUS: (id: string) => 
    `${API_BASE_URL}/api/transactions/${id}/sms-status`,
  DASHBOARD: `${API_BASE_URL}/api/transactions/dashboard`,
  VERIFY_USER: `${API_BASE_URL}/api/auth/verify`,
  PROFILE: `${API_BASE_URL}/api/auth/profile`
} as const;

// Google AdMob Configuration
// App ID: ca-app-pub-6342595909134126~2421094214
export const AD_UNIT_ID = {
  android: 'ca-app-pub-6342595909134126/6936614797', // Banner Ad Unit ID for Android
  ios: '', // Replace with your iOS Ad Unit ID when available
};
