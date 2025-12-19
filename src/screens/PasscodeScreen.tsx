import React, { useState, useEffect, useRef, FC } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { PasscodeScreenNavigationProp, PasscodeScreenRouteProp } from '../types/navigation';
import { getPasscode, setPasscode as savePasscodeToStorage, hasPasscode } from '../utils/storage';
import { Colors, Spacing, BorderRadius, FontSizes, FontWeights, Shadows } from '../constants/theme';

interface PasscodeScreenProps {
  navigation: PasscodeScreenNavigationProp;
  route: PasscodeScreenRouteProp;
}

const PasscodeScreen: FC<PasscodeScreenProps> = ({ navigation, route }) => {
  const { mode, onSuccess } = route.params;
  const isSetup = mode === 'setup';
  const isVerify = mode === 'verify';
  const isUpdate = mode === 'update';

  const [passcode, setPasscode] = useState<string>('');
  const [confirmPasscode, setConfirmPasscode] = useState<string>('');
  const [firstPasscode, setFirstPasscode] = useState<string>(''); // Store first passcode for comparison
  const [step, setStep] = useState<'old' | 'new' | 'confirm'>(
    isUpdate ? 'old' : 'new'
  );
  const [loading, setLoading] = useState<boolean>(false);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    // Auto-focus the input when screen opens or step changes
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, [step]);

  useEffect(() => {
    // Also focus when component mounts
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 200);
    return () => clearTimeout(timer);
  }, []);

  const verifyPasscode = async (code: string) => {
    if (code.length !== 4) {
      Alert.alert('Error', 'Passcode must be 4 digits');
      return;
    }

    setLoading(true);
    try {
      const storedPasscode = await getPasscode();
      if (storedPasscode === code) {
        setLoading(false);
        // Let onSuccess handle all navigation - don't call goBack() here
        onSuccess();
      } else {
        Alert.alert('Error', 'Incorrect passcode');
        setPasscode('');
        setLoading(false);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to verify passcode');
      setLoading(false);
    }
  };

  const savePasscode = async (passcodeToSave: string) => {
    setLoading(true);
    try {
      const success = await savePasscodeToStorage(passcodeToSave);
      if (!success) {
        Alert.alert('Error', `Failed to ${isUpdate ? 'update' : 'set'} passcode`);
        setLoading(false);
        return;
      }

      // Verify the passcode was actually saved
      const saved = await hasPasscode();
      if (!saved) {
        Alert.alert('Error', `Failed to ${isUpdate ? 'update' : 'set'} passcode. Please try again.`);
        setLoading(false);
        return;
      }

      Alert.alert('Success', isUpdate ? 'Passcode updated successfully' : 'Passcode set successfully', [
        {
          text: 'OK',
          onPress: () => {
            onSuccess();
            navigation.goBack();
          }
        }
      ]);
    } catch (error) {
      console.error('Error saving passcode:', error);
      Alert.alert('Error', `Failed to ${isUpdate ? 'update' : 'set'} passcode`);
      setLoading(false);
    }
  };

  const handleComplete = async (text: string) => {
    if (text.length !== 4) {
      return;
    }

    // Verify mode - just verify the passcode
    if (isVerify) {
      await verifyPasscode(text);
      return;
    }

    // Update mode - old passcode step
    if (isUpdate && step === 'old') {
      verifyOldPasscode(text);
      return;
    }

    // Setup/Update mode - new passcode step
    if (step === 'new') {
      setFirstPasscode(text); // Store the first passcode
      setPasscode('');
      setConfirmPasscode('');
      setStep('confirm');
      return;
    }

    // Setup/Update mode - confirm step
    if (step === 'confirm') {
      if (text !== firstPasscode) {
        Alert.alert('Error', 'Passcodes do not match');
        setFirstPasscode('');
        setPasscode('');
        setConfirmPasscode('');
        setStep('new');
        return;
      }

      // Passcodes match - save it
      savePasscode(text);
    }
  };

  const verifyOldPasscode = async (code: string) => {
    setLoading(true);
    try {
      const storedPasscode = await getPasscode();
      if (storedPasscode === code) {
        setPasscode('');
        setConfirmPasscode('');
        setFirstPasscode('');
        setStep('new');
      } else {
        Alert.alert('Error', 'Incorrect passcode');
        setPasscode('');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to verify passcode');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasscode = () => {
    Alert.alert(
      'Forgot Passcode?',
      'You will need to log in again to reset your passcode.',
      [
        {
          text: 'Cancel',
          style: 'cancel'
        },
        {
          text: 'Log In',
          onPress: () => {
            onSuccess(); // This will trigger logout/relogin flow
            navigation.goBack();
          }
        }
      ]
    );
  };

  const getTitle = () => {
    if (isVerify) return 'Enter Passcode';
    if (isSetup) {
      if (step === 'new') return 'Set Passcode';
      return 'Confirm Passcode';
    }
    if (isUpdate) {
      if (step === 'old') return 'Enter Old Passcode';
      if (step === 'new') return 'Enter New Passcode';
      return 'Confirm New Passcode';
    }
    return 'Passcode';
  };

  const getSubtitle = () => {
    if (isVerify) return 'Enter your 4-digit passcode';
    if (isSetup) {
      if (step === 'new') return 'Enter a 4-digit passcode';
      return 'Re-enter your passcode to confirm';
    }
    if (isUpdate) {
      if (step === 'old') return 'Enter your current passcode';
      if (step === 'new') return 'Enter your new 4-digit passcode';
      return 'Re-enter your new passcode to confirm';
    }
    return '';
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>{getTitle()}</Text>
          <Text style={styles.subtitle}>{getSubtitle()}</Text>
        </View>

        <View style={styles.inputContainer}>
          <TextInput
            ref={inputRef}
            style={styles.passcodeInput}
            placeholder="••••"
            placeholderTextColor={Colors.textLight}
            keyboardType="numeric"
            secureTextEntry
            maxLength={4}
            value={
              isVerify
                ? passcode
                : step === 'confirm'
                ? confirmPasscode
                : passcode
            }
            onChangeText={(text) => {
              if (step === 'confirm') {
                setConfirmPasscode(text);
                if (text.length === 4) {
                  handleComplete(text);
                }
              } else {
                setPasscode(text);
                if (text.length === 4) {
                  handleComplete(text);
                }
              }
            }}
            editable={!loading}
          />
        </View>

        {isUpdate && step === 'old' && (
          <TouchableOpacity
            style={styles.forgotButton}
            onPress={handleForgotPasscode}
          >
            <Text style={styles.forgotButtonText}>Forgot Passcode?</Text>
          </TouchableOpacity>
        )}

        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={Colors.primary} />
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background
  },
  content: {
    flex: 1,
    justifyContent: 'flex-start',
    padding: Spacing.xl,
    paddingTop: Spacing.xxxl * 2
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xxl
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
    textAlign: 'center'
  },
  inputContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xl
  },
  passcodeInput: {
    fontSize: FontSizes.xxxl,
    fontWeight: FontWeights.bold,
    color: Colors.textDark,
    textAlign: 'center',
    letterSpacing: 20,
    width: 200,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.border,
    ...Shadows.sm
  },
  forgotButton: {
    marginTop: Spacing.lg,
    alignItems: 'center'
  },
  forgotButtonText: {
    fontSize: FontSizes.md,
    color: Colors.primary,
    fontWeight: FontWeights.medium
  },
  loadingContainer: {
    marginTop: Spacing.lg,
    alignItems: 'center'
  }
});

export default PasscodeScreen;
