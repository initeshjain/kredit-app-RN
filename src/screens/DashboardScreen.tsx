import React, { useState, useEffect, FC } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ListRenderItem,
  RefreshControl,
  TextInput
} from 'react-native';
import { getDashboard } from '../services/api';
import { getAllContacts } from '../services/contacts';
import { IContactWithBalance, IDashboardStats, IContact } from '../types';
import { DashboardScreenNavigationProp } from '../types/navigation';
import { formatCurrency } from '../utils/numberFormatter';
import { useCurrency } from '../contexts/CurrencyContext';
import SettingsIcon from '../components/SettingsIcon';
import UserIcon from '../components/UserIcon';
import EyeIcon from '../components/EyeIcon';
import AdBanner from '../components/AdBanner';
import ScribbleArrow from '../components/ScribbleArrow';
import { Colors, Spacing, BorderRadius, FontSizes, FontWeights, Shadows } from '../constants/theme';
import { getStoredDashboard, storeDashboard } from '../services/localStorage';
import { isOnline } from '../services/offlineSync';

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
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filteredContacts, setFilteredContacts] = useState<IContactWithBalance[]>([]);
  const [balanceVisible, setBalanceVisible] = useState<boolean>(true);
  const [showAd, setShowAd] = useState<boolean>(false);
  const [showScribbleArrow, setShowScribbleArrow] = useState<boolean>(false);
  const [adVisible, setAdVisible] = useState<boolean>(false);
  const [adShownThisSession, setAdShownThisSession] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(false);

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

  // Update filtered contacts when contacts or search query changes
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredContacts(contacts);
    } else {
      const filtered = contacts.filter(contact => {
        const contactName = getContactName(contact.phone);
        const searchLower = searchQuery.toLowerCase();
        return (
          contactName.toLowerCase().includes(searchLower) ||
          contact.phone.includes(searchLower)
        );
      });
      setFilteredContacts(filtered);
    }
    
    const hasNoTransactions = contacts.length === 0 || !contacts.some(c => c.transactionCount > 0);
    setShowScribbleArrow(hasNoTransactions && !searchQuery.trim());
  }, [contacts, searchQuery, deviceContacts]);

  // Set header right buttons for user profile and settings
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 15 }}>
          <TouchableOpacity
            onPress={() => navigation.navigate('EditProfile')}
            style={{ marginRight: 12, padding: 4 }}
            activeOpacity={0.7}
          >
            <UserIcon size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Settings')}
            style={{ padding: 4 }}
            activeOpacity={0.7}
          >
            <SettingsIcon size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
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
      // FIRST: Load from local storage immediately for instant display
      const localDashboard = await getStoredDashboard();
      
      // Show local data immediately if available
      if (localDashboard) {
        const sortedContacts = [...localDashboard.contacts].sort((a, b) => {
          const dateA = new Date(a.lastTransactionDate).getTime();
          const dateB = new Date(b.lastTransactionDate).getTime();
          return dateB - dateA;
        });
        setContacts(sortedContacts);
        setFilteredContacts(sortedContacts);
        setStats(localDashboard.stats);
        
        const hasTransactions = localDashboard.contacts.length > 0 && localDashboard.contacts.some(c => c.transactionCount > 0);
        setShowAd(hasTransactions);
        
        const hasNoTransactions = localDashboard.contacts.length === 0 || !localDashboard.contacts.some(c => c.transactionCount > 0);
        setShowScribbleArrow(hasNoTransactions);
        
        // Set loading to false early so user sees data immediately
        setLoading(false);
      }
      
      // Check if online
      const online = await isOnline();
      setIsOffline(!online);
      
      if (online) {
        try {
          // Fetch from server
          const data = await getDashboard();
          
          // Store in local storage
          await storeDashboard(data, { lastSync: Date.now() });
          
          // Update with server data
          const sortedContacts = [...data.contacts].sort((a, b) => {
            const dateA = new Date(a.lastTransactionDate).getTime();
            const dateB = new Date(b.lastTransactionDate).getTime();
            return dateB - dateA;
          });
          setContacts(sortedContacts);
          setFilteredContacts(sortedContacts);
          setStats(data.stats);
          
          const hasTransactions = data.contacts.length > 0 && data.contacts.some(c => c.transactionCount > 0);
          setShowAd(hasTransactions);
          
          const hasNoTransactions = data.contacts.length === 0 || !data.contacts.some(c => c.transactionCount > 0);
          setShowScribbleArrow(hasNoTransactions);
          
          if (hasTransactions && !loading && !adShownThisSession) {
            setAdVisible(true);
            setAdShownThisSession(true);
          }
        } catch (error: any) {
          console.error('Failed to load dashboard:', error);
          // If network error, keep using local data
          if (!error.response || error.isNetworkError || error.code === 'ERR_NETWORK') {
            setIsOffline(true);
            // Local data already displayed above, so do nothing
          } else {
            // For other errors, still keep local data visible
            setIsOffline(true);
            if (!localDashboard) {
              // No local data, show empty state
              setContacts([]);
              setFilteredContacts([]);
              setStats({
                totalToGive: 0,
                totalToReceive: 0,
                finalAmount: 0
              });
            }
          }
        }
      } else {
        // Offline - use local data (already displayed above)
        setIsOffline(true);
        if (!localDashboard) {
          // No local data, show empty state
          setContacts([]);
          setFilteredContacts([]);
          setStats({
            totalToGive: 0,
            totalToReceive: 0,
            finalAmount: 0
          });
        }
      }
    } catch (error) {
      console.error('Failed to load dashboard:', error);
      // Fallback to local data
      const localDashboard = await getStoredDashboard();
      if (localDashboard) {
        const sortedContacts = [...localDashboard.contacts].sort((a, b) => {
          const dateA = new Date(a.lastTransactionDate).getTime();
          const dateB = new Date(b.lastTransactionDate).getTime();
          return dateB - dateA;
        });
        setContacts(sortedContacts);
        setFilteredContacts(sortedContacts);
        setStats(localDashboard.stats);
      }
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

  const handleSearch = (query: string): void => {
    setSearchQuery(query);
  };

  const renderContact: ListRenderItem<IContactWithBalance> = ({ item }) => {
    const balanceColor = item.balance > 0 ? Colors.received : item.balance < 0 ? Colors.sent : Colors.settled;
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
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  const displayBalance = balanceVisible 
    ? `${stats.finalAmount < 0 ? '-' : ''}${currencySymbol}${formatCurrency(Math.abs(stats.finalAmount), currency)}`
    : '••••••';
  
  const displayToGive = balanceVisible
    ? `-${currencySymbol}${formatCurrency(stats.totalToGive, currency)}`
    : '••••';
  
  const displayToReceive = balanceVisible
    ? `${currencySymbol}${formatCurrency(stats.totalToReceive, currency)}`
    : '••••';

  return (
    <View style={styles.container}>
      {/* Balance Header Section */}
      <View style={styles.balanceHeader}>
        <View style={styles.balanceHeaderContent}>
          <Text style={styles.balanceLabel}>Current Balance</Text>
          <View style={styles.balanceRow}>
            <Text style={styles.balanceAmount}>{displayBalance}</Text>
            <TouchableOpacity
              onPress={() => setBalanceVisible(!balanceVisible)}
              style={styles.eyeButton}
              activeOpacity={0.7}
            >
              <EyeIcon size={24} color="#FFFFFF" visible={balanceVisible} />
            </TouchableOpacity>
          </View>
        </View>
        
        {/* To Give and To Receive */}
        <View style={styles.balanceDetails}>
          <View style={styles.balanceDetailItem}>
            <Text style={styles.balanceDetailLabel}>To Give</Text>
            <Text style={styles.balanceDetailValue}>
              {displayToGive}
            </Text>
          </View>
          <View style={styles.balanceDetailItem}>
            <Text style={styles.balanceDetailLabel}>To Receive</Text>
            <Text style={styles.balanceDetailValue}>
              {displayToReceive}
            </Text>
          </View>
        </View>
      </View>

      {/* White Content Section - Overlaps Blue Header */}
      <View style={styles.whiteContentSection}>
        {/* Search Field */}
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search contacts..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={handleSearch}
          />
        </View>

        {/* Contacts List */}
        <FlatList
          data={filteredContacts}
          keyExtractor={(item) => item.phone}
          renderItem={renderContact}
          style={styles.list}
          contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#3B82F6']}
            tintColor="#3B82F6"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              {searchQuery ? 'No contacts found' : 'No transactions yet'}
            </Text>
            <Text style={styles.emptySubtext}>
              {searchQuery 
                ? 'Try a different search term'
                : 'Tap the + button to add a contact and start tracking'}
            </Text>
          </View>
        }
        />
      </View>

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={handleAddContact}
        activeOpacity={0.8}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      {/* Scribble Arrow - Show when no transactions */}
      {showScribbleArrow && !searchQuery && (
        <ScribbleArrow color={Colors.primary} size={160} />
      )}

      {/* Ad Overlay - Show as modal when there are transactions */}
      <AdBanner
        visible={adVisible}
        onClose={() => setAdVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background
  },
  loadingText: {
    marginTop: 10,
    fontSize: FontSizes.lg,
    color: Colors.textDark
  },
  balanceHeader: {
    backgroundColor: Colors.primary,
    paddingTop: Spacing.xl,
    paddingBottom: 44,
    marginBottom: 0,
    paddingHorizontal: Spacing.xl,
  },
  whiteContentSection: {
    flex: 1,
    backgroundColor: Colors.background,
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    marginTop: -32,
    paddingTop: 32,
  },
  balanceHeaderContent: {
    marginBottom: 24,
  },
  balanceLabel: {
    fontSize: FontSizes.md,
    color: Colors.headerText,
    opacity: 0.9,
    marginBottom: Spacing.sm,
    fontWeight: FontWeights.medium,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceAmount: {
    fontSize: 36,
    fontWeight: FontWeights.bold,
    color: Colors.headerText,
    flex: 1,
  },
  eyeButton: {
    padding: 8,
    marginLeft: 12,
  },
  balanceDetails: {
    flexDirection: 'row',
    gap: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
  },
  balanceDetailItem: {
    flex: 1,
  },
  balanceDetailLabel: {
    fontSize: FontSizes.sm,
    color: Colors.headerText,
    opacity: 0.8,
    marginBottom: 6,
    fontWeight: FontWeights.medium,
  },
  balanceDetailValue: {
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.bold,
    color: Colors.headerText,
  },
  searchContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xl,
    backgroundColor: Colors.background
  },
  searchInput: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    fontSize: FontSizes.lg,
    color: Colors.textDark,
    ...Shadows.sm
  },
  list: {
    flex: 1
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 0,
    paddingBottom: 90,
    gap: 12
  },
  contactItem: {
    flexDirection: 'row',
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    ...Shadows.sm
  },
  avatarContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.info,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.lg
  },
  avatarText: {
    color: Colors.white,
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.bold
  },
  contactInfo: {
    flex: 1
  },
  contactName: {
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.semibold,
    color: Colors.textDark,
    marginBottom: Spacing.xs
  },
  contactPhone: {
    fontSize: FontSizes.sm,
    color: Colors.textMuted,
    marginBottom: 6
  },
  balanceText: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2
  },
  transactionCount: {
    fontSize: FontSizes.sm,
    color: Colors.textMuted,
    marginTop: 2
  },
  arrowContainer: {
    marginLeft: Spacing.md
  },
  arrow: {
    fontSize: FontSizes.xxl,
    color: Colors.textLight
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    marginTop: 50
  },
  emptyText: {
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.semibold,
    color: Colors.textDark,
    marginBottom: Spacing.sm
  },
  emptySubtext: {
    fontSize: FontSizes.md,
    color: Colors.textMuted,
    textAlign: 'center'
  },
  fab: {
    position: 'absolute',
    right: Spacing.xl,
    bottom: Spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.lg
  },
  fabText: {
    fontSize: 32,
    color: Colors.white,
    fontWeight: '300',
    lineHeight: 32
  },
  offlineBanner: {
    backgroundColor: Colors.info,
    padding: Spacing.sm,
    alignItems: 'center'
  },
  offlineText: {
    color: Colors.white,
    fontSize: FontSizes.sm,
    fontWeight: FontWeights.medium
  }
});

export default DashboardScreen;

