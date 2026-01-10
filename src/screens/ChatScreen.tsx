import React, { useState, useEffect, useRef, FC } from 'react';
import {
  View,
  Text,
  SectionList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SectionListRenderItem
} from 'react-native';
import {
  getTransactionsBetween,
  updateSmsStatus
} from '../services/api';
import { ITransaction } from '../types';
import { ChatScreenNavigationProp, ChatScreenRouteProp } from '../types/navigation';
import { formatNumber } from '../utils/numberFormatter';
import { useCurrency } from '../contexts/CurrencyContext';
import { getUserPhone, hasPasscode } from '../utils/storage';
import { Colors, Spacing, BorderRadius, FontSizes, FontWeights, Shadows } from '../constants/theme';
import EditIcon from '../components/EditIcon';
import {
  getStoredTransactions,
  storeTransactions,
  addTransactionToStorage,
  updateTransactionInStorage
} from '../services/localStorage';
import { isOnline } from '../services/offlineSync';

interface ChatScreenProps {
  navigation: ChatScreenNavigationProp;
  route: ChatScreenRouteProp;
}

const ChatScreen: FC<ChatScreenProps> = ({ route, navigation }) => {
  const { currency, currencySymbol } = useCurrency();
  const { contactName, contactPhone } = route.params;
  const [transactions, setTransactions] = useState<ITransaction[]>([]);
  const [groupedTransactions, setGroupedTransactions] = useState<Array<{title: string; data: ITransaction[]}>>([]);
  const [balance, setBalance] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [userPhone, setUserPhone] = useState<string | null>(null);
  const listRef = useRef<SectionList<ITransaction>>(null);
  const skipRef = useRef<number>(0);
  const initialLoadRef = useRef<boolean>(true);


  useEffect(() => {
    navigation.setOptions({ title: contactName });
    const init = async () => {
      const phone = await getUserPhone();
      setUserPhone(phone);
      if (phone) {
        await loadTransactions(phone, true);
      }
    };
    init();
  }, [contactName, navigation]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      if (userPhone) {
        // Reload from server when screen comes into focus
        skipRef.current = 0;
        initialLoadRef.current = true;
        loadTransactions(userPhone, true);
      }
    });
    return unsubscribe;
  }, [navigation, userPhone]);

  // Scroll to bottom when groupedTransactions change (after initial load)
  useEffect(() => {
    if (groupedTransactions.length > 0 && !loading && initialLoadRef.current) {
      initialLoadRef.current = false;
      setTimeout(() => {
      scrollToBottom();
      }, 300);
    }
  }, [groupedTransactions.length, loading]);


  const formatDateHeader = (date: Date): string => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const dateToCheck = new Date(date);
    dateToCheck.setHours(0, 0, 0, 0);

    if (dateToCheck.getTime() === today.getTime()) {
      return 'Today';
    } else if (dateToCheck.getTime() === yesterday.getTime()) {
      return 'Yesterday';
    } else {
      return dateToCheck.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: dateToCheck.getFullYear() !== today.getFullYear() ? 'numeric' : undefined
      });
    }
  };

  const groupTransactionsByDate = (txs: ITransaction[]): Array<{title: string; data: ITransaction[]}> => {
    const grouped: {[key: string]: ITransaction[]} = {};

    txs.forEach(tx => {
      const displayDate = new Date(tx.transactionDate);
      const dateKey = displayDate.toISOString().split('T')[0]; // YYYY-MM-DD
      
      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }
      grouped[dateKey].push(tx);
    });

    // Convert to array and sort by date (oldest first, newest last - ascending)
    // Within each date, transactions are already in ascending order from backend
    return Object.keys(grouped)
      .sort((a, b) => a.localeCompare(b)) // Sort dates ascending (oldest first)
      .map(dateKey => ({
        title: formatDateHeader(new Date(dateKey)),
        data: grouped[dateKey]
      }));
  };

  const scrollToBottom = () => {
    if (listRef.current && groupedTransactions.length > 0) {
      // Scroll to the last section (newest transactions)
      const lastSectionIndex = groupedTransactions.length - 1;
      const lastItemIndex = groupedTransactions[lastSectionIndex].data.length - 1;
      
      setTimeout(() => {
        try {
          listRef.current?.scrollToLocation({
            sectionIndex: lastSectionIndex,
            itemIndex: lastItemIndex,
            animated: true,
            viewOffset: 0,
            viewPosition: 1 // 1 = bottom of viewport
          });
        } catch (error) {
          // If scrollToLocation fails, try scrolling to the last item
          console.log('Scroll to location failed, trying alternative method');
        }
      }, 300);
    }
  };

  const loadTransactions = async (userPhoneValue: string, reset: boolean = false) => {
    if (reset) {
      setLoading(true);
      skipRef.current = 0;
      setHasMore(true);
    }

    try {
      // FIRST: Load from local storage immediately for instant display
      const localTransactions = await getStoredTransactions(userPhoneValue, contactPhone);
      
      // Show local data immediately if available (preserves data on first load and when offline)
      if (localTransactions.length > 0) {
        setTransactions(localTransactions);
        const grouped = groupTransactionsByDate(localTransactions);
        setGroupedTransactions(grouped);
        calculateBalance(localTransactions);
        // Set loading to false early so user sees data immediately
        if (reset) {
          setLoading(false);
        }
      }
      
      // Check if online
      const online = await isOnline();
      setIsOffline(!online);

      let currentTransactions: ITransaction[] = localTransactions;

      if (online) {
        try {
          // Fetch from server with pagination
          const limit = 20;
          const skip = reset ? 0 : skipRef.current;
          
          const response = await getTransactionsBetween(contactPhone, limit, skip, 'asc');
          
          if (reset) {
            // Replace all transactions with server data
            currentTransactions = response.transactions;
            await storeTransactions(userPhoneValue, contactPhone, currentTransactions, {
              lastSync: Date.now(),
              totalCount: response.pagination.total,
              hasMore: response.pagination.hasMore
            });
          } else {
            // Append older transactions (for pagination)
            const merged = [...response.transactions, ...transactions];
            // Remove duplicates
            currentTransactions = merged.filter((tx, index, self) =>
              index === self.findIndex(t => t._id === tx._id)
            );
            await storeTransactions(userPhoneValue, contactPhone, currentTransactions);
          }
          
          setHasMore(response.pagination.hasMore);
          skipRef.current = skip + limit;
          
          // Update state with server data (this will update the UI with latest data)
          setTransactions(currentTransactions);
          const grouped = groupTransactionsByDate(currentTransactions);
          setGroupedTransactions(grouped);
          calculateBalance(currentTransactions);
        } catch (error: any) {
          console.error('Error fetching transactions:', error);
          // If network error, keep using local data that was already displayed
          if (!error.response || error.isNetworkError || error.code === 'ERR_NETWORK') {
            setIsOffline(true);
            // If we have local data, it's already displayed, so do nothing
            // If no local data, ensure empty state is shown
            if (localTransactions.length === 0) {
              setTransactions([]);
              setGroupedTransactions([]);
              calculateBalance([]);
            }
          } else {
            // For other errors, still keep local data visible
            setIsOffline(true);
            if (localTransactions.length === 0) {
              setTransactions([]);
              setGroupedTransactions([]);
              calculateBalance([]);
            }
            // Don't throw - keep local data visible
          }
        }
      } else {
        // Offline - use local data (already displayed above)
        setIsOffline(true);
        // If no local data, show empty state
        if (localTransactions.length === 0) {
          setTransactions([]);
          setGroupedTransactions([]);
          calculateBalance([]);
        }
      }
    } catch (error) {
      console.error('Error loading transactions:', error);
      // Fallback to local data
      if (userPhoneValue) {
        const localTransactions = await getStoredTransactions(userPhoneValue, contactPhone);
        setTransactions(localTransactions);
        const grouped = groupTransactionsByDate(localTransactions);
        setGroupedTransactions(grouped);
        calculateBalance(localTransactions);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const loadMoreTransactions = async () => {
    if (!hasMore || loadingMore || !userPhone || isOffline) {
      return;
    }

    setLoadingMore(true);
    try {
      const limit = 20;
      const skip = skipRef.current;
      
      const response = await getTransactionsBetween(contactPhone, limit, skip, 'asc');
      
      // Prepend older transactions (they come in ascending order, oldest first)
      const merged = [...transactions, ...response.transactions];
      // Remove duplicates
      const unique = merged.filter((tx, index, self) =>
        index === self.findIndex(t => t._id === tx._id)
      );
      
      setTransactions(unique);
      await storeTransactions(userPhone, contactPhone, unique);
      
      setHasMore(response.pagination.hasMore);
      skipRef.current = skip + limit;
      
      // Update grouped transactions
      const grouped = groupTransactionsByDate(unique);
      setGroupedTransactions(grouped);
    } catch (error) {
      console.error('Error loading more transactions:', error);
    } finally {
      setLoadingMore(false);
    }
  };

  // Normalize phone numbers for comparison - extract just the phone number (last 10 digits)
  const normalizePhoneForComparison = (phone: string | null | undefined): string => {
    if (!phone) return '';
    // Remove all non-digit characters
    let normalized = phone.replace(/\D/g, '');
    // Remove leading 0 if present
    if (normalized.startsWith('0')) {
      normalized = normalized.substring(1);
    }
    // Extract last 10 digits (phone number without country code)
    // This handles cases like: +919876543210 -> 9876543210
    if (normalized.length > 10) {
      normalized = normalized.slice(-10);
    }
    return normalized;
  };

  const calculateBalance = (txs: ITransaction[]) => {
    if (txs.length === 0 || !userPhone) {
      setBalance(0);
      return;
    }

    const normalizedUserPhone = normalizePhoneForComparison(userPhone);
    
    const bal = txs.reduce((total, tx) => {
      const normalizedSender = normalizePhoneForComparison(tx.sender || '');
      if (normalizedSender === normalizedUserPhone) {
        return total + tx.amount; // User sent money (they owe)
      } else {
        return total - tx.amount; // User received money (they are owed)
      }
    }, 0);
    setBalance(bal);
  };

  const handleEdit = async (transaction: ITransaction) => {
    try {
      const hasPasscodeSet = await hasPasscode();
      
      if (hasPasscodeSet) {
                navigation.navigate('Passcode', {
                  mode: 'verify',
                  onSuccess: () => {
                    // Use replace to prevent passcode screen from staying in history
                    navigation.replace('AddEditTransaction', {
                      contactName,
                      contactPhone,
                      isReceive: false,
                      transaction: {
                        _id: transaction._id,
                        amount: transaction.amount,
                        note: transaction.note,
                        transactionDate: transaction.transactionDate
                      }
                    });
                  }
                });
    } else {
        Alert.alert(
          'Set Passcode',
          'You need to set a passcode to edit transactions. Would you like to set one now?',
          [
            {
              text: 'Cancel',
              style: 'cancel'
            },
            {
              text: 'Set Passcode',
              onPress: () => {
                navigation.navigate('Passcode', {
                  mode: 'setup',
                  onSuccess: async () => {
                    // After setting passcode, verify it was saved and then navigate
                    const passcodeSaved = await hasPasscode();
                    if (passcodeSaved) {
                      // Use replace to prevent passcode screen from staying in history
                      navigation.replace('AddEditTransaction', {
                        contactName,
                        contactPhone,
                        isReceive: false,
                        transaction: {
                          _id: transaction._id,
                          amount: transaction.amount,
                          note: transaction.note,
                          transactionDate: transaction.transactionDate
                        }
                      });
                    }
                  }
                });
              }
            }
          ]
        );
      }
    } catch (error) {
      console.error('Error checking passcode:', error);
      Alert.alert('Error', 'Failed to check passcode status');
    }
  };

  const handleAddTransaction = async (isReceive: boolean) => {
    navigation.navigate('AddEditTransaction', {
      contactName,
      contactPhone,
      isReceive
    });
  };

  const renderTransaction: SectionListRenderItem<ITransaction> = ({ item }) => {
    // Normalize phone numbers for comparison (handles country code variations)
    const normalizedSender = normalizePhoneForComparison(item.sender);
    const normalizedContactPhone = normalizePhoneForComparison(contactPhone);
    const normalizedUserPhone = normalizePhoneForComparison(userPhone);
    
    // If contact is sender, user received (show on left/received side)
    // If user is sender, user sent (show on right/sent side)
    const contactIsSender = normalizedSender && normalizedContactPhone && normalizedSender === normalizedContactPhone;
    const userIsSender = normalizedSender && normalizedUserPhone && normalizedSender === normalizedUserPhone;
    
    // Determine which side to show
    // If user is sender → right side (sent)
    // If contact is sender → left side (received)
    const iSent = userIsSender;

    // Use transactionDate (required field)
    const displayDate = new Date(item.transactionDate);

    return (
      <View style={iSent ? styles.rightBubbleContainer : styles.leftBubbleContainer}>
        <View style={iSent ? styles.rightBubbleWrapper : styles.leftBubbleWrapper}>
          <TouchableOpacity
            style={iSent ? styles.rightBubble : styles.leftBubble}
            activeOpacity={0.7}
          >
            <View style={styles.bubbleContent}>
              <View style={styles.amountRow}>
                <Text style={[
                  styles.arrow,
                  iSent ? { color: Colors.white } : { color: Colors.received }
                ]}>
                  {iSent ? '↑' : '↓'}
                </Text>
        <Text style={iSent ? styles.sentAmount : styles.receivedAmount}>
                  {currencySymbol}{formatNumber(item.amount, 0, currency)}
        </Text>
                <Text style={[styles.time, iSent && { color: Colors.white, opacity: 0.8 }]}>
                  {displayDate.toLocaleTimeString('en-IN', { 
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                  })}
        </Text>
              </View>
              {item.note ? (
                <Text style={[styles.note, iSent && { color: Colors.white, opacity: 0.9 }]}>
                  {item.note}
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.editButton,
              iSent ? styles.editButtonRight : styles.editButtonLeft
            ]}
            onPress={() => handleEdit(item)}
            activeOpacity={0.7}
          >
            <EditIcon
              size={16}
              color={Colors.textMuted}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.loadingIndicator} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      enabled={Platform.OS === 'ios'}
    >
      <View style={styles.header}>
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Current Balance</Text>
          <View style={styles.balanceRow}>
        <Text style={[
              styles.balanceAmount,
              { 
                color: balance > 0 ? Colors.received : balance < 0 ? Colors.sent : Colors.settled 
              }
            ]}>
              {currencySymbol}{formatNumber(Math.abs(balance), 0, currency)}
            </Text>
            <Text style={styles.balanceStatus}>
              {balance > 0 && 'They owe you'}
              {balance < 0 && 'You owe them'}
              {balance === 0 && 'All settled'}
        </Text>
          </View>
        </View>
      </View>

      <SectionList
        ref={listRef}
        sections={groupedTransactions}
        keyExtractor={(item) => item._id}
        renderItem={renderTransaction}
        renderSectionHeader={({ section: { title } }) => (
          <View style={styles.dateHeader}>
            <Text style={styles.dateHeaderText}>{title}</Text>
          </View>
        )}
        style={styles.transactionList}
        contentContainerStyle={styles.transactionListContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        onScroll={({ nativeEvent }) => {
          // Load more when scrolling near the top (older transactions)
          const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
          const scrollPosition = contentOffset.y;
          // If scrolled to within 200px of top and has more to load
          if (scrollPosition < 200 && hasMore && !loadingMore && !isOffline) {
            loadMoreTransactions();
          }
        }}
        scrollEventThrottle={400}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No transactions yet</Text>
          </View>
        }
        ListHeaderComponent={
          loadingMore ? (
            <View style={styles.loadMoreContainer}>
              <ActivityIndicator size="small" color={Colors.loadingIndicator} />
              <Text style={styles.loadMoreText}>Loading older transactions...</Text>
            </View>
          ) : hasMore && !isOffline ? (
            <TouchableOpacity
              style={styles.loadMoreButton}
              onPress={loadMoreTransactions}
              disabled={loadingMore}
            >
              <Text style={styles.loadMoreButtonText}>Load Older Transactions</Text>
            </TouchableOpacity>
          ) : null
        }
        inverted={false}
      />

      <View style={styles.buttonContainer}>
          <TouchableOpacity
          style={styles.receiveButton}
          onPress={() => handleAddTransaction(true)}
        >
              <Text style={styles.receiveButtonText}>
                ↓ Receive
              </Text>
          </TouchableOpacity>
          <TouchableOpacity
          style={styles.sendButton}
          onPress={() => handleAddTransaction(false)}
        >
              <Text style={styles.sendButtonText}>
                ↑ Send
              </Text>
          </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
  header: {
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    ...Shadows.sm
  },
  balanceCard: {
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    ...Shadows.sm
  },
  balanceLabel: {
    fontSize: FontSizes.sm,
    color: Colors.textMuted,
    marginBottom: Spacing.xs,
    fontWeight: FontWeights.medium
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm
  },
  balanceAmount: {
    fontSize: FontSizes.xxxl,
    fontWeight: FontWeights.bold
  },
  balanceStatus: {
    fontSize: FontSizes.sm,
    color: Colors.textMuted,
    fontWeight: FontWeights.medium
  },
  transactionList: {
    flex: 1,
    flexGrow: 1,
    backgroundColor: Colors.background
  },
  transactionListContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
    flexGrow: 1
  },
  rightBubbleContainer: {
    alignItems: 'flex-end',
    marginBottom: Spacing.sm,
    paddingRight: Spacing.xs
  },
  leftBubbleContainer: {
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
    paddingLeft: Spacing.xs
  },
  rightBubbleWrapper: {
    position: 'relative',
    maxWidth: '80%'
  },
  leftBubbleWrapper: {
    position: 'relative',
    maxWidth: '80%'
  },
  rightBubble: {
    backgroundColor: Colors.primary,
    borderTopRightRadius: BorderRadius.sm,
    borderTopLeftRadius: BorderRadius.lg,
    borderBottomLeftRadius: BorderRadius.lg,
    borderBottomRightRadius: BorderRadius.lg,
    ...Shadows.sm
  },
  leftBubble: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.sm,
    borderTopRightRadius: BorderRadius.lg,
    borderBottomLeftRadius: BorderRadius.lg,
    borderBottomRightRadius: BorderRadius.lg,
    ...Shadows.sm
  },
  bubbleContent: {
    padding: Spacing.md,
  },
  rightBubbleContent: {
    // Additional styling for right bubble if needed
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs
  },
  arrow: {
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.bold,
    marginRight: Spacing.xs
  },
  sentAmount: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.white,
    marginRight: Spacing.sm
  },
  receivedAmount: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.received,
    marginRight: Spacing.sm
  },
  note: {
    fontSize: FontSizes.md,
    marginTop: Spacing.xs,
    color: Colors.textDark,
    lineHeight: 20
  },
  time: {
    fontSize: FontSizes.xs,
    color: Colors.textMuted,
    opacity: 0.7
  },
  dateHeader: {
    alignItems: 'center',
    marginVertical: Spacing.md,
    paddingHorizontal: Spacing.lg
  },
  dateHeaderText: {
    fontSize: FontSizes.xs,
    color: Colors.textMuted,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.round,
    fontWeight: FontWeights.medium,
    overflow: 'hidden'
  },
  editButton: {
    position: 'absolute',
    top: -Spacing.xs,
    padding: Spacing.xs,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.round,
    ...Shadows.sm,
    zIndex: 10
  },
  editButtonRight: {
    left: -Spacing.md,
  },
  editButtonLeft: {
    right: -Spacing.md,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 50
  },
  emptyText: {
    fontSize: FontSizes.lg,
    color: Colors.textMuted,
    fontWeight: FontWeights.medium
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
  },
  loadMoreContainer: {
    padding: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.sm
  },
  loadMoreText: {
    fontSize: FontSizes.sm,
    color: Colors.textMuted,
    marginLeft: Spacing.sm
  },
  loadMoreButton: {
    padding: Spacing.md,
    alignItems: 'center',
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    borderRadius: BorderRadius.md,
    ...Shadows.sm
  },
  loadMoreButtonText: {
    fontSize: FontSizes.md,
    color: Colors.primary,
    fontWeight: FontWeights.medium
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    ...Shadows.sm
  },
  sendButton: {
    flex: 1,
    backgroundColor: Colors.buttonDanger,
    paddingVertical: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    minHeight: 44,
    ...Shadows.sm
  },
  receiveButton: {
    flex: 1,
    backgroundColor: Colors.buttonSuccess,
    paddingVertical: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    minHeight: 44,
    ...Shadows.sm
  },
  buttonDisabled: {
    backgroundColor: Colors.buttonDisabled,
    opacity: 0.6
  },
  sendButtonText: {
    color: Colors.white,
    fontWeight: FontWeights.bold,
    fontSize: FontSizes.md
  },
  receiveButtonText: {
    color: Colors.white,
    fontWeight: FontWeights.bold,
    fontSize: FontSizes.md
  }
});

export default ChatScreen;
