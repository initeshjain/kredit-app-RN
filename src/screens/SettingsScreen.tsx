import React, { useState, useEffect, FC } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator
} from 'react-native';
import { useCurrency } from '../contexts/CurrencyContext';
import { Currency } from '../utils/storage';
import { SettingsScreenNavigationProp } from '../types/navigation';
import { CURRENCIES } from '../constants/currencies';

interface SettingsScreenProps {
  navigation: SettingsScreenNavigationProp;
}

const SettingsScreen: FC<SettingsScreenProps> = ({ navigation }) => {
  const { currency, setCurrency, loading } = useCurrency();
  const [saving, setSaving] = useState<boolean>(false);

  const handleCurrencyChange = async (newCurrency: Currency): Promise<void> => {
    if (newCurrency === currency || saving) {
      return;
    }

    setSaving(true);
    try {
      await setCurrency(newCurrency);
    } catch (error) {
      console.error('Error changing currency:', error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ffcd1c" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Currency</Text>
        <Text style={styles.sectionDescription}>
          Select your preferred currency. All amounts will be displayed in the selected currency.
        </Text>

        <View style={styles.currencyList}>
          {CURRENCIES.map((curr) => (
            <TouchableOpacity
              key={curr.code}
              style={[
                styles.currencyItem,
                currency === curr.code && styles.currencyItemSelected
              ]}
              onPress={() => handleCurrencyChange(curr.code)}
              disabled={saving}
            >
              <View style={styles.currencyInfo}>
                <Text style={styles.currencySymbol}>{curr.symbol}</Text>
                <View style={styles.currencyDetails}>
                  <Text style={styles.currencyName}>{curr.name}</Text>
                  <Text style={styles.currencyCode}>{curr.code}</Text>
                </View>
              </View>
              {currency === curr.code && (
                <View style={styles.checkmark}>
                  <Text style={styles.checkmarkText}>✓</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fffdf5',
  },
  content: {
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fffdf5',
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000000',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 20,
    lineHeight: 20,
  },
  currencyList: {
    gap: 12,
  },
  currencyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e0e0e0',
  },
  currencyItemSelected: {
    borderColor: '#ffcd1c',
    backgroundColor: '#fffef0',
  },
  currencyInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  currencySymbol: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000000',
    marginRight: 16,
    minWidth: 40,
  },
  currencyDetails: {
    flex: 1,
  },
  currencyName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 4,
  },
  currencyCode: {
    fontSize: 14,
    color: '#666666',
  },
  checkmark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ffcd1c',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  checkmarkText: {
    color: '#000000',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default SettingsScreen;

