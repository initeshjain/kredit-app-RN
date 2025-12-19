import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getCurrency, setCurrency, Currency } from '../utils/storage';
import { CURRENCY_SYMBOLS } from '../constants/currencies';

interface CurrencyContextType {
  currency: Currency;
  currencySymbol: string;
  setCurrency: (currency: Currency) => Promise<void>;
  loading: boolean;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export const CurrencyProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currency, setCurrencyState] = useState<Currency>('INR');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    loadCurrency();
  }, []);

  const loadCurrency = async (): Promise<void> => {
    try {
      const savedCurrency = await getCurrency();
      setCurrencyState(savedCurrency);
    } catch (error) {
      console.error('Error loading currency:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSetCurrency = async (newCurrency: Currency): Promise<void> => {
    try {
      await setCurrency(newCurrency);
      setCurrencyState(newCurrency);
    } catch (error) {
      console.error('Error setting currency:', error);
    }
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        currencySymbol: CURRENCY_SYMBOLS[currency] || currency, // Fallback to currency code if symbol not found
        setCurrency: handleSetCurrency,
        loading,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = (): CurrencyContextType => {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
};

