import React, { useState, useEffect, FC } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ListRenderItem,
  Alert
} from 'react-native';
import { getAllContacts, searchContacts } from '../services/contacts';
import { pingServer } from '../services/api';
import { IContact } from '../types';
import { ContactsScreenNavigationProp } from '../types/navigation';

interface ContactListScreenProps {
  navigation: ContactsScreenNavigationProp;
}

const ContactListScreen: FC<ContactListScreenProps> = ({ navigation }) => {
  const [contacts, setContacts] = useState<IContact[]>([]);
  const [filteredContacts, setFilteredContacts] = useState<IContact[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [pinging, setPinging] = useState<boolean>(false);

  useEffect(() => {
    loadContacts();
  }, []);

  const loadContacts = async (): Promise<void> => {
    try {
      const contactList = await getAllContacts();
      setContacts(contactList);
      setFilteredContacts(contactList);
    } catch (error) {
      console.error('Failed to load contacts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (query: string): void => {
    setSearchQuery(query);
    const filtered = searchContacts(contacts, query);
    setFilteredContacts(filtered);
  };

  const handleContactPress = (contact: IContact): void => {
    navigation.navigate('Chat', { 
      contactName: contact.name,
      contactPhone: contact.phoneNumber
    });
  };

  // Navigate back to Dashboard when screen is focused
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      // Screen is focused, do nothing
    });
    return unsubscribe;
  }, [navigation]);

  const handlePing = async (): Promise<void> => {
    setPinging(true);
    try {
      await pingServer();
      Alert.alert('Success', 'Server is reachable!');
    } catch (error) {
      Alert.alert('Error', 'Failed to reach server');
    } finally {
      setPinging(false);
    }
  };

  const renderContact: ListRenderItem<IContact> = ({ item }) => (
    <TouchableOpacity
      style={styles.contactItem}
      onPress={() => handleContactPress(item)}
    >
      <View style={styles.avatarContainer}>
        <Text style={styles.avatarText}>
          {item.name.charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={styles.contactInfo}>
        <Text style={styles.contactName}>{item.name}</Text>
        <Text style={styles.contactPhone}>{item.phoneNumber}</Text>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#25D366" />
        <Text style={styles.loadingText}>Loading contacts...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search contacts..."
          placeholderTextColor="#999999"
          value={searchQuery}
          onChangeText={handleSearch}
        />
        <TouchableOpacity
          style={styles.pingButton}
          onPress={handlePing}
          disabled={pinging}
        >
          {pinging ? (
            <ActivityIndicator size="small" color="#000000" />
          ) : (
            <Text style={styles.pingButtonText}>Ping</Text>
          )}
        </TouchableOpacity>
      </View>
      
      <FlatList
        data={filteredContacts}
        keyExtractor={(item) => item.id}
        renderItem={renderContact}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No contacts found</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fffdf5'
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#000000'
  },
  searchContainer: {
    padding: 10,
    backgroundColor: '#fffdf5',
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 8,
    fontSize: 16,
    color: '#000000',
    flex: 1
  },
  pingButton: {
    backgroundColor: '#ffcd1c',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    minWidth: 60,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pingButtonText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '600'
  },
  contactItem: {
    flexDirection: 'row',
    padding: 15,
    backgroundColor: '#fffdf5',
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center'
  },
  avatarContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#ffcd1c',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold'
  },
  contactInfo: {
    flex: 1
  },
  contactName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000'
  },
  contactPhone: {
    fontSize: 14,
    color: '#000000',
    marginTop: 4
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center'
  },
  emptyText: {
    fontSize: 16,
    color: '#000000'
  }
});

export default ContactListScreen;
