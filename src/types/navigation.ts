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
