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
import { Currency, hasPasscode, getBiometricEnabled, setBiometricEnabled } from '../utils/storage';
import { SettingsScreenNavigationProp } from '../types/navigation';
import { CURRENCIES } from '../constants/currencies';
import { Alert, Switch } from 'react-native';
import { Colors, Spacing, BorderRadius, FontSizes, FontWeights, Shadows } from '../constants/theme';
import ReactNativeBiometrics from 'react-native-biometrics';

interface SettingsScreenProps {
  navigation: SettingsScreenNavigationProp;
}

const SettingsScreen: FC<SettingsScreenProps> = ({ navigation }) => {
  const { currency, setCurrency, loading } = useCurrency();
  const [saving, setSaving] = useState<boolean>(false);
  const [passcodeSet, setPasscodeSet] = useState<boolean>(false);
  const [biometricEnabled, setBiometricEnabledState] = useState<boolean>(false);
  const [biometricAvailable, setBiometricAvailable] = useState<boolean>(false);

  useEffect(() => {
    checkPasscodeStatus();
    checkBiometricStatus();
    
    // Refresh passcode status when screen comes into focus
    const unsubscribe = navigation.addListener('focus', () => {
      checkPasscodeStatus();
    });
    
    return unsubscribe;
  }, [navigation]);

  const checkPasscodeStatus = async () => {
    const hasPass = await hasPasscode();
    setPasscodeSet(hasPass);
  };

  const checkBiometricStatus = async () => {
    try {
      const enabled = await getBiometricEnabled();
      setBiometricEnabledState(enabled);
      
      const rnBiometrics = new ReactNativeBiometrics({ allowDeviceCredentials: true });
      const { available } = await rnBiometrics.isSensorAvailable();
      setBiometricAvailable(available);
    } catch (error) {
      console.error('Error checking biometric status:', error);
      setBiometricAvailable(false);
    }
  };

  const handleBiometricToggle = async (value: boolean) => {
    if (value) {
      // Enable biometric - verify it works first
      try {
        const rnBiometrics = new ReactNativeBiometrics({ allowDeviceCredentials: true });
        const { available } = await rnBiometrics.isSensorAvailable();
        
        if (!available) {
          Alert.alert('Not Available', 'Biometric authentication is not available on this device');
          return;
        }

        // Test authentication
        const { success } = await rnBiometrics.simplePrompt({
          promptMessage: 'Enable biometric authentication',
          cancelButtonText: 'Cancel'
        });

        if (success) {
          await setBiometricEnabled(true);
          setBiometricEnabledState(true);
        }
      } catch (error: any) {
        Alert.alert('Error', error.message || 'Failed to enable biometric authentication');
      }
    } else {
      // Disable biometric
      await setBiometricEnabled(false);
      setBiometricEnabledState(false);
    }
  };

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

  const handlePasscodePress = () => {
    if (passcodeSet) {
      navigation.navigate('Passcode', {
        mode: 'update',
        onSuccess: () => {
          checkPasscodeStatus();
        }
      });
    } else {
      navigation.navigate('Passcode', {
        mode: 'setup',
        onSuccess: () => {
          checkPasscodeStatus();
        }
      });
    }
  };


  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Security</Text>
        <Text style={styles.sectionDescription}>
          Manage your security settings.
        </Text>

        <TouchableOpacity
          style={styles.passcodeItem}
          onPress={handlePasscodePress}
        >
          <View style={styles.passcodeInfo}>
            <Text style={styles.passcodeLabel}>
              {passcodeSet ? 'Update Passcode' : 'Set Passcode'}
            </Text>
            <Text style={styles.passcodeStatus}>
              {passcodeSet ? 'Passcode is set' : 'No passcode set'}
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>

        {biometricAvailable && (
          <View style={styles.biometricItem}>
            <View style={styles.biometricInfo}>
              <Text style={styles.passcodeLabel}>Biometric Authentication</Text>
              <Text style={styles.passcodeStatus}>
                Use fingerprint or face ID to unlock app
              </Text>
            </View>
            <Switch
              value={biometricEnabled}
              onValueChange={handleBiometricToggle}
              trackColor={{ false: Colors.border, true: Colors.primary }}
              thumbColor={Colors.white}
            />
          </View>
        )}
      </View>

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
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  section: {
    marginBottom: Spacing.xxxl,
  },
  sectionTitle: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.textDark,
    marginBottom: Spacing.sm,
  },
  sectionDescription: {
    fontSize: FontSizes.md,
    color: Colors.textMuted,
    marginBottom: Spacing.lg,
    lineHeight: 20,
  },
  passcodeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.sm,
    ...Shadows.sm
  },
  passcodeInfo: {
    flex: 1,
  },
  passcodeLabel: {
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.semibold,
    color: Colors.textDark,
    marginBottom: Spacing.xs,
  },
  passcodeStatus: {
    fontSize: FontSizes.sm,
    color: Colors.textMuted,
  },
  chevron: {
    fontSize: FontSizes.xxl,
    color: Colors.textMuted,
    marginLeft: Spacing.md,
  },
  biometricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: Spacing.sm,
    ...Shadows.sm
  },
  biometricInfo: {
    flex: 1,
    marginRight: Spacing.md
  },
  currencyList: {
    gap: 12,
  },
  currencyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.border,
    ...Shadows.sm
  },
  currencyItemSelected: {
    borderColor: Colors.primary,
  },
  currencyInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  currencySymbol: {
    fontSize: FontSizes.xxxl,
    fontWeight: FontWeights.bold,
    color: Colors.textDark,
    marginRight: Spacing.lg,
    minWidth: 40,
  },
  currencyDetails: {
    flex: 1,
  },
  currencyName: {
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.semibold,
    color: Colors.textDark,
    marginBottom: Spacing.xs,
  },
  currencyCode: {
    fontSize: FontSizes.md,
    color: Colors.textMuted,
  },
  checkmark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: Spacing.md,
  },
  checkmarkText: {
    color: Colors.white,
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.bold,
  },
});

export default SettingsScreen;

