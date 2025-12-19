import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';

export type RootStackParamList = {
  Dashboard: undefined;
  Contacts: undefined;
  Chat: {
    contactName: string;
    contactPhone: string;
  };
  Settings: undefined;
  AddEditTransaction: {
    contactName: string;
    contactPhone: string;
    isReceive: boolean;
    transaction?: {
      _id: string;
      amount: number;
      note: string;
      transactionDate?: string;
    };
  };
  Passcode: {
    mode: 'setup' | 'verify' | 'update';
    onSuccess: () => void;
  };
  EditProfile: undefined;
};

export type DashboardScreenNavigationProp = StackNavigationProp<
  RootStackParamList,
  'Dashboard'
>;

export type ContactsScreenNavigationProp = StackNavigationProp<
  RootStackParamList,
  'Contacts'
>;

export type ChatScreenNavigationProp = StackNavigationProp<
  RootStackParamList,
  'Chat'
>;

export type ChatScreenRouteProp = RouteProp<RootStackParamList, 'Chat'>;

export type SettingsScreenNavigationProp = StackNavigationProp<
  RootStackParamList,
  'Settings'
>;

export type AddEditTransactionScreenNavigationProp = StackNavigationProp<
  RootStackParamList,
  'AddEditTransaction'
>;

export type AddEditTransactionScreenRouteProp = RouteProp<RootStackParamList, 'AddEditTransaction'>;

export type PasscodeScreenNavigationProp = StackNavigationProp<
  RootStackParamList,
  'Passcode'
>;

export type PasscodeScreenRouteProp = RouteProp<RootStackParamList, 'Passcode'>;

export type EditProfileScreenNavigationProp = StackNavigationProp<
  RootStackParamList,
  'EditProfile'
>;
