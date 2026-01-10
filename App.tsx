import React, { useState, useEffect, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { View, ActivityIndicator, StyleSheet, StatusBar, Platform, AppState, AppStateStatus } from 'react-native';
import mobileAds from 'react-native-google-mobile-ads';
import { Colors } from './src/constants/theme';
import DashboardScreen from './src/screens/DashboardScreen';
import ContactListScreen from './src/screens/ContactListScreen';
import ChatScreen from './src/screens/ChatScreen';
import LoginScreen from './src/screens/LoginScreen';
import OTPScreen from './src/screens/OTPScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AddEditTransactionScreen from './src/screens/AddEditTransactionScreen';
import PasscodeScreen from './src/screens/PasscodeScreen';
import BiometricAuthScreen from './src/screens/BiometricAuthScreen';
import EditProfileScreen from './src/screens/EditProfileScreen';
import { isAuthenticated, getBiometricEnabled } from './src/utils/storage';
import { RootStackParamList } from './src/types/navigation';
import { CurrencyProvider } from './src/contexts/CurrencyContext';
import { startOfflineSync, stopOfflineSync } from './src/services/offlineSync';

const Stack = createStackNavigator<RootStackParamList>();

type AuthState = 'checking' | 'login' | 'otp' | 'biometric' | 'authenticated';

const App: React.FC = () => {
  const [authState, setAuthState] = useState<AuthState>('checking');
  const [otpPhone, setOtpPhone] = useState<string>('');
  const [otpEmail, setOtpEmail] = useState<string>('');
  const appState = useRef(AppState.currentState);
  const [biometricRequired, setBiometricRequired] = useState<boolean>(false);

  useEffect(() => {
    checkAuth();
    
    // Start offline sync service
    startOfflineSync();
    
    mobileAds()
      .initialize()
      .then(adapterStatuses => {
        console.log('Google Mobile Ads initialized', adapterStatuses);
      })
      .catch(error => {
        console.error('Failed to initialize Google Mobile Ads', error);
      });
    
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    
    return () => {
      subscription.remove();
      stopOfflineSync();
    };
  }, []);

  const handleAppStateChange = async (nextAppState: AppStateStatus) => {
    if (
      appState.current.match(/inactive|background/) &&
      nextAppState === 'active' &&
      authState === 'authenticated'
    ) {
      // App has come to the foreground, check if biometric is required
      const biometricEnabled = await getBiometricEnabled();
      if (biometricEnabled) {
        setBiometricRequired(true);
        setAuthState('biometric');
      }
    }
    appState.current = nextAppState;
  };

  const checkAuth = async (): Promise<void> => {
    try {
      const authenticated = await isAuthenticated();
      if (authenticated) {
        const biometricEnabled = await getBiometricEnabled();
        if (biometricEnabled) {
          setBiometricRequired(true);
          setAuthState('biometric');
        } else {
          setAuthState('authenticated');
        }
      } else {
        setAuthState('login');
      }
    } catch (error) {
      console.error('Error checking auth:', error);
      setAuthState('login');
    }
  };

  const handleOTPSent = (phone: string, email: string): void => {
    setOtpPhone(phone);
    setOtpEmail(email);
    setAuthState('otp');
  };

  const handleOTPVerified = (): void => {
    // Small delay to ensure tokens are saved and component unmounts cleanly
    setTimeout(() => {
      setAuthState('authenticated');
    }, 150);
  };

  const handleBackToLogin = (): void => {
    setAuthState('login');
    setOtpPhone('');
    setOtpEmail('');
  };

  const handleBiometricSuccess = (): void => {
    setBiometricRequired(false);
    setAuthState('authenticated');
  };

  const handleBiometricCancel = (): void => {
    // If user cancels biometric, they can't access the app
    // Keep showing biometric screen or log them out
    // For now, we'll keep showing it
  };

  if (authState === 'checking') {
    return (
      <>
        <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.loadingIndicator} />
        </View>
      </>
    );
  }

  if (authState === 'login') {
    return (
      <>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <LoginScreen onOTPSent={handleOTPSent} />
      </>
    );
  }

  if (authState === 'otp') {
    return (
      <>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <OTPScreen
          phone={otpPhone}
          email={otpEmail}
          onVerified={handleOTPVerified}
          onBack={handleBackToLogin}
        />
      </>
    );
  }

  if (authState === 'biometric') {
    return (
      <>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <BiometricAuthScreen
          onSuccess={handleBiometricSuccess}
          onCancel={handleBiometricCancel}
        />
      </>
    );
  }

  return (
    <CurrencyProvider>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />
      <NavigationContainer
        theme={{
          dark: false,
          colors: {
            primary: Colors.primary,
            background: Colors.background,
            card: Colors.card,
            text: Colors.textDark,
            border: Colors.border,
            notification: Colors.info,
          },
          fonts: {
            regular: {
              fontFamily: 'System',
              fontWeight: 'normal',
            },
            medium: {
              fontFamily: 'System',
              fontWeight: '500',
            },
            bold: {
              fontFamily: 'System',
              fontWeight: 'bold',
            },
            heavy: {
              fontFamily: 'System',
              fontWeight: '800',
            },
          },
        }}
      >
        <Stack.Navigator
          initialRouteName="Dashboard"
          screenOptions={{
            headerStyle: {
              backgroundColor: Colors.headerBackground,
              elevation: 0,
              shadowOpacity: 0,
            },
            headerShadowVisible: false,
            headerTintColor: Colors.headerText,
            headerTitleStyle: {
              fontWeight: 'bold',
              color: Colors.headerText,
            },
          }}
        >
          <Stack.Screen 
            name="Dashboard" 
            component={DashboardScreen}
            options={{ 
              title: 'KREDIT',
              headerTitleStyle: {
                fontWeight: '900',
                fontSize: 24,
                letterSpacing: 1.5,
                color: Colors.headerText,
              },
            }}
          />
          <Stack.Screen 
            name="Contacts" 
            component={ContactListScreen}
            options={{ title: 'Search Contacts' }}
          />
          <Stack.Screen 
            name="Chat" 
            component={ChatScreen}
          />
          <Stack.Screen 
            name="Settings" 
            component={SettingsScreen}
            options={{ title: 'Settings' }}
          />
          <Stack.Screen 
            name="AddEditTransaction" 
            component={AddEditTransactionScreen}
            options={{ title: 'Transaction' }}
          />
          <Stack.Screen 
            name="Passcode" 
            component={PasscodeScreen}
            options={{ title: 'Passcode', presentation: 'modal' }}
          />
          <Stack.Screen 
            name="EditProfile" 
            component={EditProfileScreen}
            options={{ title: 'Edit Profile' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </CurrencyProvider>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.primary,
  },
});

export default App;
