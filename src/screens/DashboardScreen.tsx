import React, { useState, useEffect, FC } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ListRenderItem,
  RefreshControl
} from 'react-native';
import { getDashboard } from '../services/api';
import { getAllContacts } from '../services/contacts';
import { IContactWithBalance, IDashboardStats, IContact } from '../types';
import { DashboardScreenNavigationProp } from '../types/navigation';
import { formatCurrency } from '../utils/numberFormatter';
import { useCurrency } from '../contexts/CurrencyContext';
import SettingsIcon from '../components/SettingsIcon';

interface DashboardScreenProps {
  navigation: DashboardScreenNavigationProp;
}

const DashboardScreen: FC<DashboardScreenProps> = ({ navigation }) => {
  const { currency, currencySymbol } = useCurrency();
  const [contacts, setContacts] = useState<IContactWithBalance[]>([]);
  const [deviceContacts, setDeviceContacts] = useState<IContact[]>([]);
  const [stats, setStats] = useState<IDashboardStats>({
    totalToGive: 0,
    totalToReceive: 0,
    finalAmount: 0
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  useEffect(() => {
    loadDeviceContacts();
    loadDashboard();
  }, []);

  // Reload when screen comes into focus or currency changes
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadDashboard();
    });
    return unsubscribe;
  }, [navigation, currency]);

  // Set header right button for settings
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          style={{ marginRight: 15, padding: 4 }}
          activeOpacity={0.7}
        >
          <SettingsIcon size={24} color="#000000" />
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  const loadDeviceContacts = async (): Promise<void> => {
    try {
      const contacts = await getAllContacts();
      setDeviceContacts(contacts);
    } catch (error) {
      console.error('Error loading device contacts:', error);
    }
  };

  const normalizePhone = (phone: string): string => {
    // Remove all non-digit characters except +
    return phone.replace(/[^\d+]/g, '');
  };

  const getContactName = (phone: string): string => {
    const normalizedPhone = normalizePhone(phone);
    const contact = deviceContacts.find(c => {
      const normalizedContactPhone = normalizePhone(c.phoneNumber);
      return normalizedContactPhone === normalizedPhone || 
             normalizedContactPhone.endsWith(normalizedPhone) ||
             normalizedPhone.endsWith(normalizedContactPhone);
    });
    return contact ? contact.name : phone;
  };

  const loadDashboard = async (): Promise<void> => {
    try {
      const data = await getDashboard();
      // Sort contacts by last transaction date (most recent first)
      const sortedContacts = [...data.contacts].sort((a, b) => {
        const dateA = new Date(a.lastTransactionDate).getTime();
        const dateB = new Date(b.lastTransactionDate).getTime();
        return dateB - dateA;
      });
      setContacts(sortedContacts);
      setStats(data.stats);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = (): void => {
    setRefreshing(true);
    loadDashboard();
  };

  const handleContactPress = (contact: IContactWithBalance): void => {
    const contactName = getContactName(contact.phone);
    navigation.navigate('Chat', {
      contactName,
      contactPhone: contact.phone
    });
  };

  const handleAddContact = (): void => {
    navigation.navigate('Contacts');
  };

  const renderContact: ListRenderItem<IContactWithBalance> = ({ item }) => {
    const balanceColor = item.balance > 0 ? '#388e3c' : item.balance < 0 ? '#d32f2f' : '#666';
    const balanceText = item.balance > 0 
      ? `${currencySymbol}${formatCurrency(item.balance, currency)} (They owe you)`
      : item.balance < 0 
      ? `${currencySymbol}${formatCurrency(Math.abs(item.balance), currency)} (You owe them)`
      : `${currencySymbol}0.00 (Settled)`;

    const contactName = getContactName(item.phone);
    const displayName = contactName !== item.phone ? contactName : item.phone;
    const initials = contactName !== item.phone 
      ? contactName.charAt(0).toUpperCase() 
      : item.phone.slice(-2);

    return (
      <TouchableOpacity
        style={styles.contactItem}
        onPress={() => handleContactPress(item)}
      >
        <View style={styles.avatarContainer}>
          <Text style={styles.avatarText}>
            {initials}
          </Text>
        </View>
        <View style={styles.contactInfo}>
          <Text style={styles.contactName}>{displayName}</Text>
          {contactName !== item.phone && (
            <Text style={styles.contactPhone}>{item.phone}</Text>
          )}
          <Text style={[styles.balanceText, { color: balanceColor }]}>
            {balanceText}
          </Text>
          <Text style={styles.transactionCount}>
            {item.transactionCount} transaction{item.transactionCount !== 1 ? 's' : ''}
          </Text>
        </View>
        <View style={styles.arrowContainer}>
          <Text style={styles.arrow}>›</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ffcd1c" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Stats Section */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>To Give</Text>
          <Text style={[styles.statValue, { color: '#d32f2f' }]}>
            {currencySymbol}{formatCurrency(stats.totalToGive, currency)}
          </Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>To Receive</Text>
          <Text style={[styles.statValue, { color: '#388e3c' }]}>
            {currencySymbol}{formatCurrency(stats.totalToReceive, currency)}
          </Text>
        </View>
        <View style={[styles.statCard, styles.finalStatCard]}>
          <Text style={styles.statLabel}>Final Amount</Text>
          <Text style={[
            styles.statValue,
            { color: stats.finalAmount >= 0 ? '#388e3c' : '#d32f2f' }
          ]}>
            {currencySymbol}{formatCurrency(Math.abs(stats.finalAmount), currency)}
          </Text>
          <Text style={styles.finalAmountLabel}>
            {stats.finalAmount >= 0 ? 'You will receive' : 'You need to give'}
          </Text>
        </View>
      </View>

      {/* Contacts List */}
      <FlatList
        data={contacts}
        keyExtractor={(item) => item.phone}
        renderItem={renderContact}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#ffcd1c']}
            tintColor="#ffcd1c"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No transactions yet</Text>
            <Text style={styles.emptySubtext}>
              Tap the + button to add a contact and start tracking
            </Text>
          </View>
        }
      />

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={handleAddContact}
        activeOpacity={0.8}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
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
    alignItems: 'center',
    backgroundColor: '#fffdf5'
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#000000'
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 15,
    backgroundColor: '#fffdf5',
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    gap: 10
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0'
  },
  finalStatCard: {
    borderColor: '#ffcd1c',
    borderWidth: 2
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
    fontWeight: '500'
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold'
  },
  finalAmountLabel: {
    fontSize: 10,
    color: '#666',
    marginTop: 4
  },
  list: {
    flex: 1
  },
  listContent: {
    paddingBottom: 80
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
    color: '#000000',
    marginBottom: 2
  },
  contactPhone: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4
  },
  balanceText: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2
  },
  transactionCount: {
    fontSize: 12,
    color: '#666',
    marginTop: 2
  },
  arrowContainer: {
    marginLeft: 10
  },
  arrow: {
    fontSize: 24,
    color: '#999'
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    marginTop: 50
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 8
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center'
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#ffcd1c',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4
  },
  fabText: {
    fontSize: 32,
    color: '#000000',
    fontWeight: '300',
    lineHeight: 32
  }
});

export default DashboardScreen;

