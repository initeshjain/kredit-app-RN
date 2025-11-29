import Contacts, { Contact } from 'react-native-contacts';
import { PermissionsAndroid, Platform } from 'react-native';
import { IContact } from '../types';

export const requestContactsPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'android') {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
        {
          title: 'Contacts Permission',
          message: 'This app needs access to your contacts to manage transactions',
          buttonPositive: 'OK',
          buttonNegative: 'Cancel'
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (err) {
      console.error('Permission error:', err);
      return false;
    }
  }
  return true;
};

export const getAllContacts = async (): Promise<IContact[]> => {
  try {
    const hasPermission = await requestContactsPermission();
    
    if (!hasPermission) {
      throw new Error('Contacts permission denied');
    }
    
    const contacts: Contact[] = await Contacts.getAll();
    
    return contacts
      .filter(contact => contact.phoneNumbers && contact.phoneNumbers.length > 0)
      .map(contact => ({
        id: contact.recordID,
        name: contact.displayName || contact.givenName || 'Unknown',
        phoneNumber: contact.phoneNumbers[0].number.replace(/[\s\-\(\)]/g, '')
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    console.error('Error getting contacts:', error);
    return [];
  }
};

export const searchContacts = (
  contacts: IContact[], 
  query: string
): IContact[] => {
  if (!query) return contacts;
  
  const lowerQuery = query.toLowerCase();
  return contacts.filter(contact => 
    contact.name.toLowerCase().includes(lowerQuery) ||
    contact.phoneNumber.includes(query)
  );
};
