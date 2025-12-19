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
  const [userPhone, setUserPhone] = useState<string | null>(null);
  const listRef = useRef<SectionList<ITransaction>>(null);


  useEffect(() => {
    navigation.setOptions({ title: contactName });
    const init = async () => {
      const phone = await getUserPhone();
      setUserPhone(phone);
      await loadTransactions();
    };
    init();
  }, [contactName, navigation]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      if (userPhone) {
        loadTransactions();
      }
    });
    return unsubscribe;
  }, [navigation, userPhone]);

  // Scroll to bottom when groupedTransactions change (after loading or adding new transaction)
  useEffect(() => {
    if (groupedTransactions.length > 0 && !loading) {
      scrollToBottom();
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

  const loadTransactions = async () => {
    try {
      const data = await getTransactionsBetween(contactPhone);
      setTransactions(data);
      const grouped = groupTransactionsByDate(data);
      setGroupedTransactions(grouped);
      calculateBalance(data);
      
      // Scroll to bottom after loading transactions
      setTimeout(() => {
        scrollToBottom();
      }, 200);
    } finally {
      setLoading(false);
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
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No transactions yet</Text>
          </View>
        }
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
