import React, { useState, FC } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { requestOTP } from '../services/auth';
import { Colors, Spacing, BorderRadius, FontSizes, FontWeights } from '../constants/theme';

interface LoginScreenProps {
  onOTPSent: (phone: string, email: string) => void;
}

const LoginScreen: FC<LoginScreenProps> = ({ onOTPSent }) => {
  const [countryCode, setCountryCode] = useState<string>('+91');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const validatePhone = (phoneNumber: string): boolean => {
    // Basic validation: should have 10 digits
    const phoneRegex = /^\d{10}$/;
    return phoneRegex.test(phoneNumber);
  };

  const validateEmail = (emailAddress: string): boolean => {
    const emailRegex = /^\S+@\S+\.\S+$/;
    return emailRegex.test(emailAddress);
  };

  const handleSubmit = async (): Promise<void> => {
    const trimmedPhone = phone.trim();
    const trimmedCountryCode = countryCode.trim();
    const trimmedEmail = email.trim().toLowerCase();
    
    if (!trimmedPhone) {
      Alert.alert('Error', 'Please enter your mobile number');
      return;
    }

    if (!trimmedCountryCode) {
      Alert.alert('Error', 'Please enter country code');
      return;
    }

    if (!trimmedEmail) {
      Alert.alert('Error', 'Please enter your email address');
      return;
    }

    if (!validatePhone(trimmedPhone)) {
      Alert.alert(
        'Invalid Format',
        'Please enter a valid 10-digit mobile number'
      );
      return;
    }

    if (!validateEmail(trimmedEmail)) {
      Alert.alert('Invalid Format', 'Please enter a valid email address');
      return;
    }

    // Combine country code and phone
    const fullPhone = trimmedCountryCode + trimmedPhone;

    setLoading(true);
    try {
      await requestOTP(fullPhone, trimmedEmail);
      onOTPSent(fullPhone, trimmedEmail);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      enableOnAndroid={true}
      enableAutomaticScroll={true}
      extraScrollHeight={20}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.content}>
        <Text style={styles.title}>Welcome to Kredit</Text>
        <Text style={styles.subtitle}>
          Please enter your mobile number and email to get started
        </Text>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Mobile Number</Text>
          <View style={styles.phoneRow}>
            <TextInput
              style={[styles.input, styles.countryCodeInput]}
              placeholder="+91"
              placeholderTextColor={Colors.textLight}
              value={countryCode}
              onChangeText={setCountryCode}
              keyboardType="phone-pad"
              editable={!loading}
              returnKeyType="next"
            />
            <TextInput
              style={[styles.input, styles.phoneInput]}
              placeholder="9876543210"
              placeholderTextColor={Colors.textLight}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoFocus={true}
              editable={!loading}
              maxLength={10}
              returnKeyType="next"
            />
          </View>
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your email (e.g., user@example.com)"
            placeholderTextColor={Colors.textLight}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading}
            returnKeyType="done"
            blurOnSubmit={true}
          />
        </View>

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? 'Sending OTP...' : 'Send OTP'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.hint}>
          Made with ❤️ by Nitesh <Text style={styles.author}>@initeshjain</Text>
        </Text>
      </View>
    </KeyboardAwareScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  title: {
    fontSize: FontSizes.xxxl,
    fontWeight: FontWeights.bold,
    color: Colors.textDark,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: FontSizes.lg,
    color: Colors.textMuted,
    textAlign: 'center',
    marginBottom: 30,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: FontSizes.md,
    fontWeight: FontWeights.semibold,
    color: Colors.textDark,
    marginBottom: Spacing.sm,
  },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: 15,
    fontSize: FontSizes.lg,
    color: Colors.textDark,
  },
  phoneRow: {
    flexDirection: 'row',
    gap: 10,
  },
  countryCodeInput: {
    flex: 0.3,
    textAlign: 'center',
  },
  phoneInput: {
    flex: 0.7,
  },
  button: {
    backgroundColor: Colors.buttonPrimary,
    padding: 15,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  buttonDisabled: {
    backgroundColor: Colors.buttonDisabled,
  },
  buttonText: {
    color: Colors.white,
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.bold,
  },
  hint: {
    fontSize: FontSizes.sm,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  author: {
    color: Colors.textDark,
    fontWeight: FontWeights.bold,
  },
});

export default LoginScreen;

