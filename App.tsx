import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import DashboardScreen from './src/screens/DashboardScreen';
import ContactListScreen from './src/screens/ContactListScreen';
import ChatScreen from './src/screens/ChatScreen';
import PhoneNumberScreen from './src/screens/PhoneNumberScreen';
import { getUserPhone } from './src/utils/storage';
import { RootStackParamList } from './src/types/navigation';

const Stack = createStackNavigator<RootStackParamList>();

const App: React.FC = () => {
  const [userPhone, setUserPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    checkUserPhone();
  }, []);

  const checkUserPhone = async (): Promise<void> => {
    try {
      const phone = await getUserPhone();
      setUserPhone(phone);
    } catch (error) {
      console.error('Error checking user phone:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSet = (phone: string): void => {
    setUserPhone(phone);
  };

  if (loading) {
    return null; // Or a loading screen
  }

  if (!userPhone) {
    return <PhoneNumberScreen onPhoneSet={handlePhoneSet} />;
  }

  return (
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
          options={{ title: 'Kredit - Contacts' }}
        />
        <Stack.Screen 
          name="Chat" 
          component={ChatScreen}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default App;
