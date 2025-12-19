import React, { useEffect, useState, FC } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert
} from 'react-native';
import ReactNativeBiometrics from 'react-native-biometrics';
import { Colors, Spacing, BorderRadius, FontSizes, FontWeights, Shadows } from '../constants/theme';

interface BiometricAuthScreenProps {
  onSuccess: () => void;
  onCancel?: () => void;
}

const BiometricAuthScreen: FC<BiometricAuthScreenProps> = ({ onSuccess, onCancel }) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [biometricType, setBiometricType] = useState<string>('Biometric');

  useEffect(() => {
    checkBiometrics();
  }, []);

  const checkBiometrics = async () => {
    try {
      const rnBiometrics = new ReactNativeBiometrics({ allowDeviceCredentials: true });
      const { available, biometryType } = await rnBiometrics.isSensorAvailable();

      if (!available) {
        setError('Biometric authentication is not available on this device');
        setLoading(false);
        return;
      }

      if (biometryType === 'TouchID') {
        setBiometricType('Touch ID');
      } else if (biometryType === 'FaceID') {
        setBiometricType('Face ID');
      } else if (biometryType === 'Biometrics') {
        setBiometricType('Biometric');
      }

      // Attempt authentication
      await authenticate();
    } catch (err: any) {
      setError(err.message || 'Failed to check biometric availability');
      setLoading(false);
    }
  };

  const authenticate = async () => {
    try {
      setLoading(true);
      setError(null);

      const rnBiometrics = new ReactNativeBiometrics({ allowDeviceCredentials: true });
      const { success, error: authError } = await rnBiometrics.simplePrompt({
        promptMessage: 'Authenticate to access Kredit',
        cancelButtonText: 'Cancel'
      });

      if (success) {
        onSuccess();
      } else {
        if (authError && authError.includes('cancel')) {
          if (onCancel) {
            onCancel();
          }
        } else {
          setError('Authentication failed. Please try again.');
          setLoading(false);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
      setLoading(false);
    }
  };

  const handleRetry = () => {
    authenticate();
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Text style={styles.icon}>🔒</Text>
        </View>
        <Text style={styles.title}>Authenticate</Text>
        <Text style={styles.subtitle}>
          Use {biometricType} to unlock Kredit
        </Text>

        {loading && !error && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        )}

        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={handleRetry}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
            {onCancel && (
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onCancel}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center'
  },
  content: {
    alignItems: 'center',
    padding: Spacing.xl
  },
  iconContainer: {
    marginBottom: Spacing.lg
  },
  icon: {
    fontSize: 64
  },
  title: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.textDark,
    marginBottom: Spacing.sm
  },
  subtitle: {
    fontSize: FontSizes.md,
    color: Colors.textMuted,
    textAlign: 'center',
    marginBottom: Spacing.xl
  },
  loadingContainer: {
    marginTop: Spacing.xl
  },
  errorContainer: {
    marginTop: Spacing.lg,
    alignItems: 'center'
  },
  errorText: {
    fontSize: FontSizes.md,
    color: Colors.error,
    textAlign: 'center',
    marginBottom: Spacing.md
  },
  retryButton: {
    backgroundColor: Colors.buttonPrimary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    ...Shadows.sm
  },
  retryButtonText: {
    color: Colors.white,
    fontSize: FontSizes.md,
    fontWeight: FontWeights.semibold
  },
  cancelButton: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md
  },
  cancelButtonText: {
    color: Colors.textMuted,
    fontSize: FontSizes.md
  }
});

export default BiometricAuthScreen;

