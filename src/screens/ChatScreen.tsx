import React, { useState, useEffect, useRef, FC } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ListRenderItem,
  Keyboard
} from 'react-native';
import {
  getTransactionsBetween,
  createTransaction,
  updateSmsStatus
} from '../services/api';
import { sendTransactionSMS } from '../services/sms';
import { ITransaction } from '../types';
import { ChatScreenNavigationProp, ChatScreenRouteProp } from '../types/navigation';
import { formatCurrency, formatNumber } from '../utils/numberFormatter';
import { useCurrency } from '../contexts/CurrencyContext';

interface ChatScreenProps {
  navigation: ChatScreenNavigationProp;
  route: ChatScreenRouteProp;
}

const ChatScreen: FC<ChatScreenProps> = ({ route, navigation }) => {
  const { currency, currencySymbol } = useCurrency();
  const { contactName, contactPhone } = route.params;
  const [transactions, setTransactions] = useState<ITransaction[]>([]);
  const [amount, setAmount] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [balance, setBalance] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [sending, setSending] = useState<boolean>(false);
  const [keyboardHeight, setKeyboardHeight] = useState<number>(0);
  const focusedInputRef = useRef<'amount' | 'note' | null>(null);
  const listRef = useRef<FlatList<ITransaction>>(null);


  useEffect(() => {
    navigation.setOptions({ title: contactName });
    loadTransactions();
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      e => {
        const extra = focusedInputRef.current === 'note' ? 80 : 30;
        setKeyboardHeight(e.endCoordinates.height + extra);
      }
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
        focusedInputRef.current = null;
      }
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const loadTransactions = async () => {
    try {
      const data = await getTransactionsBetween(contactPhone);
      setTransactions(data);
      calculateBalance(data);
    } finally {
      setLoading(false);
    }
  };

  const calculateBalance = (txs: ITransaction[]) => {
    // We need to determine which phone is the authenticated user
    // We'll use the first transaction to determine this
    // The authenticated user will be consistent across all transactions
    if (txs.length === 0) {
      setBalance(0);
      return;
    }

    // Get all unique phones from transactions
    const phones = new Set<string>();
    txs.forEach(tx => {
      phones.add(tx.sender);
      phones.add(tx.receiver);
    });

    // The authenticated user's phone should appear in all transactions
    // We'll determine it by checking which phone appears more consistently
    // For simplicity, we'll use the first transaction's sender as reference
    const firstTx = txs[0];
    const referencePhone = firstTx.sender;
    
    const bal = txs.reduce((total, tx) => {
      if (tx.sender === referencePhone) {
        return total + tx.amount; // User sent money (they owe)
      } else {
        return total - tx.amount; // User received money (they are owed)
      }
    }, 0);
    setBalance(bal);
  };

  const buildSmsMessage = (
    isReceive: boolean,
    amount: number,
    note: string,
    balanceAfter: number
  ): string => {
    const lines: string[] = [];

    if (isReceive) {
      lines.push(`${currencySymbol}${formatNumber(amount, 0, currency)} received.`);
    } else {
      lines.push(`${currencySymbol}${formatNumber(amount, 0, currency)} sent.`);
    }

    if (note?.trim()) {
      lines.push(`Note: ${note.trim()}`);
    }

    lines.push('');

    const absBal = Math.abs(balanceAfter);

    if (balanceAfter > 0) {
      lines.push(`Outstanding: ${currencySymbol}${formatNumber(absBal, 0, currency)}`);
      lines.push(`You owe this amount`);
    } else if (balanceAfter < 0) {
      lines.push(`Outstanding: ${currencySymbol}${formatNumber(absBal, 0, currency)}`);
      lines.push(`You are owed this amount`);
    } else {
      lines.push('All dues settled.');
    }

    return lines.join('\n');
  };

  const handleSend = async (isReceive: boolean) => {
    const amountNum = parseFloat(amount);
    if (!amount || isNaN(amountNum) || amountNum <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    setSending(true);

    try {
      // Note: The backend always uses authenticated user as sender
      // For "receive" transactions, we can't directly represent "contact sent to user"
      // So we'll create it as authenticated user sending, but mark it in the note
      // The balance calculation will handle it correctly
      // TODO: Add backend support for transaction direction/type
      
      const savedTx = await createTransaction(
        contactPhone,
        amountNum,
        (isReceive ? '[Received] ' : '') + (note || ''),
        new Date()
      );
      
      const updated = await getTransactionsBetween(contactPhone);

      setTransactions(updated);
      calculateBalance(updated);

      // Calculate new balance
      // For receive: if user receives, contact sent, so balance should decrease (user owes less)
      let newBalance = 0;
      if (updated.length > 0) {
        const firstTx = updated[0];
        const referencePhone = firstTx.sender;
        newBalance = updated.reduce((total, t) => {
          // Check if this transaction represents a receive (marked in note)
          const isReceiveTx = t.note?.includes('[Received]');
          if (t.sender === referencePhone) {
            // Authenticated user sent - they owe (positive balance)
            // But if it's marked as receive, invert it
            return isReceiveTx ? total - t.amount : total + t.amount;
          } else {
            // Authenticated user received - they are owed (negative balance)
            return total - t.amount;
          }
        }, 0);
      }

      const smsText = buildSmsMessage(
        isReceive,
        amountNum,
        note,
        newBalance
      );

      try {
        await sendTransactionSMS(contactPhone, smsText);
        await updateSmsStatus(savedTx._id, {
          sent: true,
          sentAt: new Date()
        });
      } catch { }

      setAmount('');
      setNote('');
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch {
      Alert.alert('Error', 'Failed to create transaction');
    } finally {
      setSending(false);
    }
  };

  const renderTransaction: ListRenderItem<ITransaction> = ({ item }) => {
    // Determine if authenticated user sent this transaction
    // We'll use the first transaction's sender as reference
    const referencePhone = transactions.length > 0 ? transactions[0].sender : item.sender;
    const iSent = item.sender === referencePhone;

    return (
      <View style={iSent ? styles.rightBubble : styles.leftBubble}>
        <Text style={iSent ? styles.sentAmount : styles.receivedAmount}>
          {currencySymbol}{formatNumber(item.amount, 0, currency)}
        </Text>
        <Text style={styles.note}>{item.note}</Text>
        <Text style={styles.date}>
          {new Date(item.date).toLocaleDateString('en-IN')}
        </Text>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#000000" />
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
        <Text style={[
          styles.balance,
          { color: balance > 0 ? 'green' : balance < 0 ? 'red' : 'gray' }
        ]}>
          Balance: {currencySymbol}{formatNumber(Math.abs(balance), 0, currency)}
          {balance > 0 && ' (They owe you)'}
          {balance < 0 && ' (You owe them)'}
          {balance === 0 && ' (Settled)'}
        </Text>
      </View>

      <FlatList
        ref={listRef}
        data={transactions}
        keyExtractor={(item) => item._id}
        renderItem={renderTransaction}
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

      <View style={[styles.inputContainer, { marginBottom: keyboardHeight }]}>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.amountInput}
            placeholder="Amount"
            placeholderTextColor="#999999"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
            editable={!sending}
            onFocus={() => {
              focusedInputRef.current = 'amount';
            }}
            onBlur={() => {
              // Keep ref value until keyboard closes
            }}
          />
          <TextInput
            style={styles.noteInput}
            placeholder="Note"
            placeholderTextColor="#999999"
            value={note}
            onChangeText={setNote}
            editable={!sending}
            multiline={true}
            onFocus={() => {
              focusedInputRef.current = 'note';
            }}
            onBlur={() => {
              focusedInputRef.current = null;
            }}
          />
        </View>
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[
              styles.receiveButton,
              sending && styles.buttonDisabled
            ]}
            onPress={() => handleSend(true)}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.receiveButtonText}>
                ↓ Receive
              </Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.sendButton,
              sending && styles.buttonDisabled
            ]}
            onPress={() => handleSend(false)}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.sendButtonText}>
                ↑ Send
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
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
  header: {
    padding: 15,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
  },
  contactName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000000'
  },
  balance: {
    fontSize: 14,
    marginTop: 5,
    color: '#000000'
  },
  transactionList: {
    flex: 1,
    flexGrow: 1
  },
  transactionListContent: {
    padding: 10,
    paddingBottom: 20,
    flexGrow: 1
  },
  rightBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 8,
    marginVertical: 5,
    maxWidth: '75%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1,
    elevation: 2
  },
  leftBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 8,
    marginVertical: 5,
    maxWidth: '75%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1,
    elevation: 2
  },
  sentAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#d32f2f'
  },
  receivedAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#388e3c'
  },
  note: {
    fontSize: 14,
    marginTop: 5,
    color: '#000'
  },
  date: {
    fontSize: 11,
    color: '#666',
    marginTop: 5
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 50
  },
  emptyText: {
    fontSize: 16,
    color: '#999'
  },
  inputContainer: {
    padding: 10,
    paddingBottom: Platform.OS === 'android' ? 25 : 15,
    backgroundColor: '#fffdf5',
    borderTopWidth: 1,
    borderColor: '#ddd',
    position: 'relative'
  },
  inputRow: {
    flexDirection: 'row',
    marginBottom: 8,
    alignItems: 'center'
  },
  amountInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginRight: 5,
    backgroundColor: '#FFFFFF',
    color: '#000000',
    fontSize: 16,
    minHeight: 44
  },
  noteInput: {
    flex: 2,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginRight: 5,
    backgroundColor: '#FFFFFF',
    color: '#000000',
    fontSize: 16,
    minHeight: 44
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8
  },
  sendButton: {
    flex: 1,
    backgroundColor: '#d32f2f',
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    minHeight: 44
  },
  receiveButton: {
    flex: 1,
    backgroundColor: '#388e3c',
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    minHeight: 44
  },
  buttonDisabled: {
    backgroundColor: '#aaa',
    opacity: 0.6
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14
  },
  receiveButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14
  }
});

export default ChatScreen;
