import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import DashboardScreen from './src/screens/DashboardScreen';
import ContactListScreen from './src/screens/ContactListScreen';
import ChatScreen from './src/screens/ChatScreen';
import LoginScreen from './src/screens/LoginScreen';
import OTPScreen from './src/screens/OTPScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { isAuthenticated } from './src/utils/storage';
import { RootStackParamList } from './src/types/navigation';
import { CurrencyProvider } from './src/contexts/CurrencyContext';

const Stack = createStackNavigator<RootStackParamList>();

type AuthState = 'checking' | 'login' | 'otp' | 'authenticated';

const App: React.FC = () => {
  const [authState, setAuthState] = useState<AuthState>('checking');
  const [otpPhone, setOtpPhone] = useState<string>('');
  const [otpEmail, setOtpEmail] = useState<string>('');

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async (): Promise<void> => {
    try {
      const authenticated = await isAuthenticated();
      setAuthState(authenticated ? 'authenticated' : 'login');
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

  if (authState === 'checking') {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ffcd1c" />
      </View>
    );
  }

  if (authState === 'login') {
    return <LoginScreen onOTPSent={handleOTPSent} />;
  }

  if (authState === 'otp') {
    return (
      <OTPScreen
        phone={otpPhone}
        email={otpEmail}
        onVerified={handleOTPVerified}
        onBack={handleBackToLogin}
      />
    );
  }

  return (
    <CurrencyProvider>
      <NavigationContainer
        theme={{
          dark: false,
          colors: {
            primary: '#ffcd1c',
            background: '#fffdf5',
            card: '#fffdf5',
            text: '#000000',
            border: '#e0e0e0',
            notification: '#ffcd1c',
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
              backgroundColor: '#ffcd1c',
            },
            headerTintColor: '#000000',
            headerTitleStyle: {
              fontWeight: 'bold',
              color: '#000000',
            },
          }}
        >
          <Stack.Screen 
            name="Dashboard" 
            component={DashboardScreen}
            options={{ title: 'Kredit' }}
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
    backgroundColor: '#fffdf5',
  },
});

export default App;
