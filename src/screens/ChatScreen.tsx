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
  ScrollView,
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

  useEffect(() => {
    navigation.setOptions({ title: contactName });
    loadUserPhone();
  }, []);

  useEffect(() => {
    // Listen to keyboard events to get actual keyboard height
    const keyboardWillShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        // Add extra buffer for text input (note field) as it has a taller keyboard
        // Text keyboards are typically taller than numeric keyboards
        const extraBuffer = focusedInputRef.current === 'note' ? 80 : 30;
        setKeyboardHeight(e.endCoordinates.height + extraBuffer);
      }
    );
    const keyboardWillHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
        focusedInputRef.current = null;
      }
    );

    return () => {
      keyboardWillShowListener.remove();
      keyboardWillHideListener.remove();
    };
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadTransactions();
    }
  }, [currentUser]);

  const loadUserPhone = async (): Promise<void> => {
    try {
      const phone = await getUserPhone();
      if (phone) {
        setCurrentUser(phone);
      } else {
        Alert.alert('Error', 'User phone number not found');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load user phone number');
    }
  };

  const loadTransactions = async (): Promise<void> => {
    try {
      const data = await getTransactionsBetween(currentUser, contactPhone);
      setTransactions(data);
      calculateBalance(data);
    } catch (error) {
      Alert.alert('Error', 'Failed to load transactions');
    } finally {
      setLoading(false);
    }
  };

  const calculateBalance = (txs: ITransaction[]): void => {
    const bal = txs.reduce((total, tx) => {
      if (tx.sender === currentUser) {
        return total + tx.amount;
      } else {
        return total - tx.amount;
      }
    }, 0);
    setBalance(bal);
  };

  const handleSend = async (isReceive: boolean = false): Promise<void> => {
    const amountNum = parseFloat(amount);
    
    if (!amount || amountNum <= 0 || isNaN(amountNum)) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    setSending(true);

    try {
      const newTransaction = {
        sender: isReceive ? contactPhone : currentUser,
        receiver: isReceive ? currentUser : contactPhone,
        amount: amountNum,
        date: new Date(),
        note: note || 'No note'
      };

      const savedTx = await createTransaction(newTransaction);

      // Try to send SMS only when sending (not receiving)
      if (!isReceive) {
        try {
          await sendTransactionSMS(contactPhone, amountNum, note, currentUser);
          await updateSmsStatus(savedTx._id, {
            sent: true,
            sentAt: new Date()
          });
        } catch (smsError) {
          console.error('SMS failed:', smsError);
          // Don't fail the transaction if SMS fails
        }
      }

      await loadTransactions();
      setAmount('');
      setNote('');
      Alert.alert('Success', `Transaction ${isReceive ? 'received' : 'sent'} successfully`);
    } catch (error) {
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
        <ActivityIndicator size="large" color="#25D366" />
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
            placeholder="Note (optional)"
            placeholderTextColor="#999999"
            value={note}
            onChangeText={setNote}
            editable={!sending}
            multiline={false}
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
    borderRadius: 10,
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
    borderRadius: 10,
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
    borderRadius: 20,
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
    borderRadius: 20,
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
    borderRadius: 20,
    minHeight: 44
  },
  receiveButton: {
    flex: 1,
    backgroundColor: '#388e3c',
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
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
