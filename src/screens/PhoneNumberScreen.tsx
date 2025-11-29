import React, { useState, FC } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView
} from 'react-native';
import { setUserPhone } from '../utils/storage';

interface PhoneNumberScreenProps {
  onPhoneSet: (phone: string) => void;
}

const PhoneNumberScreen: FC<PhoneNumberScreenProps> = ({ onPhoneSet }) => {
  const [phone, setPhone] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const validatePhone = (phoneNumber: string): boolean => {
    // Basic validation: should start with + and have at least 10 digits
    const phoneRegex = /^\+[1-9]\d{9,14}$/;
    return phoneRegex.test(phoneNumber);
  };

  const handleSubmit = async (): Promise<void> => {
    const trimmedPhone = phone.trim();
    
    if (!trimmedPhone) {
      Alert.alert('Error', 'Please enter your mobile number');
      return;
    }

    if (!validatePhone(trimmedPhone)) {
      Alert.alert(
        'Invalid Format',
        'Please enter a valid mobile number starting with + (e.g., +919876543210)'
      );
      return;
    }

    setLoading(true);
    const success = await setUserPhone(trimmedPhone);
    setLoading(false);

    if (success) {
      onPhoneSet(trimmedPhone);
    } else {
      Alert.alert('Error', 'Failed to save phone number. Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          <Text style={styles.title}>Welcome to Kredit</Text>
          <Text style={styles.subtitle}>
            Please enter your mobile number to get started
          </Text>

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Enter mobile number (e.g., +919876543210)"
              placeholderTextColor="#999999"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoFocus={true}
              editable={!loading}
            />
          </View>

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? 'Saving...' : 'Continue'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.hint}>
            Your phone number will be used to identify your transactions
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fffdf5',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  content: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000000',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#666666',
    textAlign: 'center',
    marginBottom: 30,
  },
  inputContainer: {
    marginBottom: 20,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    color: '#000000',
  },
  button: {
    backgroundColor: '#ffcd1c',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 20,
  },
  buttonDisabled: {
    backgroundColor: '#aaa',
  },
  buttonText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  hint: {
    fontSize: 12,
    color: '#999999',
    textAlign: 'center',
  },
});

export default PhoneNumberScreen;

