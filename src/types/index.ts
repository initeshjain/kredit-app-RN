export interface ITransaction {
    _id: string;
    sender: string;
    receiver: string;
    amount: number;
    transactionDate: string;
    note: string;
    smsStatus: {
      sent: boolean;
      sentAt?: string;
      error?: string;
    };
    createdAt: string;
    updatedAt: string;
  }
  
  export interface IContact {
    id: string;
    name: string;
    phoneNumber: string;
  }
  
  export interface ICreateTransactionDTO {
    sender: string;
    receiver: string;
    amount: number;
    transactionDate: Date;
    note?: string;
  }

  export interface IUpdateTransactionDTO {
    amount?: number;
    transactionDate?: Date;
    note?: string;
  }
  
  export interface ISmsStatus {
    sent: boolean;
    sentAt?: Date;
    error?: string;
  }
  
  export interface IBalanceResponse {
    balance: number;
  }

  export interface IContactWithBalance {
    phone: string;
    balance: number;
    transactionCount: number;
    lastTransactionDate: string;
  }

  export interface IDashboardStats {
    totalToGive: number;
    totalToReceive: number;
    finalAmount: number;
  }

  export interface IDashboardResponse {
    contacts: IContactWithBalance[];
    stats: IDashboardStats;
  }
  