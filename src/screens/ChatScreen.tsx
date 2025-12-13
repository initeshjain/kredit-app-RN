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
import { getUserPhone } from '../utils/storage';
import { ITransaction } from '../types';
import { ChatScreenNavigationProp, ChatScreenRouteProp } from '../types/navigation';

interface ChatScreenProps {
  navigation: ChatScreenNavigationProp;
  route: ChatScreenRouteProp;
}

const ChatScreen: FC<ChatScreenProps> = ({ route, navigation }) => {
  const { contactName, contactPhone } = route.params;
  const [currentUser, setCurrentUser] = useState<string>('');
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
    loadUserPhone();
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

  useEffect(() => {
    if (currentUser) {
      loadTransactions();
    }
  }, [currentUser]);

  const loadUserPhone = async () => {
    const phone = await getUserPhone();
    if (!phone) {
      Alert.alert('Error', 'User phone number not found');
      return;
    }
    setCurrentUser(phone);
  };

  const loadTransactions = async () => {
    try {
      const data = await getTransactionsBetween(currentUser, contactPhone);
      setTransactions(data);
      calculateBalance(data);
    } finally {
      setLoading(false);
    }
  };

  const calculateBalance = (txs: ITransaction[]) => {
    const bal = txs.reduce((total, tx) => {
      if (tx.sender === currentUser) {
        return total + tx.amount;
      }
      return total - tx.amount;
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
      lines.push(`₹${amount} received.`);
    } else {
      lines.push(`₹${amount} sent.`);
    }

    if (note?.trim()) {
      lines.push(`Note: ${note.trim()}`);
    }

    lines.push('');

    const absBal = Math.abs(balanceAfter);

    if (balanceAfter > 0) {
      lines.push(`Outstanding: ₹${absBal}`);
      lines.push(`You owe ${currentUser}`);
    } else if (balanceAfter < 0) {
      lines.push(`Outstanding: ₹${absBal}`);
      lines.push(`${currentUser} owes you`);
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
      const tx = {
        sender: isReceive ? contactPhone : currentUser,
        receiver: isReceive ? currentUser : contactPhone,
        amount: amountNum,
        date: new Date(),
        note: note || ''
      };

      const savedTx = await createTransaction(tx);
      const updated = await getTransactionsBetween(currentUser, contactPhone);

      setTransactions(updated);
      calculateBalance(updated);

      const newBalance = updated.reduce((total, t) => {
        if (t.sender === currentUser) {
          return total + t.amount;
        }
        return total - t.amount;
      }, 0);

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
    const iSent = item.sender === currentUser;

    return (
      <View style={iSent ? styles.rightBubble : styles.leftBubble}>
        <Text style={iSent ? styles.sentAmount : styles.receivedAmount}>
          ₹{item.amount}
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
          Balance: ₹{Math.abs(balance)}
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
