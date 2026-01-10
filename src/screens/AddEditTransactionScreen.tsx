import React, { useState, useEffect, FC } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import { createTransaction, updateTransaction, updateSmsStatus, getBalance } from '../services/api';
import { ITransaction } from '../types';
import { AddEditTransactionScreenNavigationProp, AddEditTransactionScreenRouteProp } from '../types/navigation';
import { useCurrency } from '../contexts/CurrencyContext';
import { Colors, Spacing, BorderRadius, FontSizes, FontWeights, Shadows } from '../constants/theme';
import { sendTransactionSMS } from '../services/sms';
import { getUserPhone } from '../utils/storage';
import { formatNumber } from '../utils/numberFormatter';
import { addPendingTransaction, isOnline } from '../services/offlineSync';
import { addTransactionToStorage, updateTransactionInStorage } from '../services/localStorage';
import { getProfile } from '../services/auth';

interface AddEditTransactionScreenProps {
  navigation: AddEditTransactionScreenNavigationProp;
  route: AddEditTransactionScreenRouteProp;
}

const AddEditTransactionScreen: FC<AddEditTransactionScreenProps> = ({ navigation, route }) => {
  const { currency, currencySymbol } = useCurrency();
  const { contactPhone, contactName, isReceive, transaction } = route.params;
  const isEdit = !!transaction;

  const [amount, setAmount] = useState<string>(transaction?.amount.toString() || '');
  const [note, setNote] = useState<string>(transaction?.note || '');
  const [transactionDate, setTransactionDate] = useState<string>(() => {
    if (transaction?.transactionDate) {
      const date = new Date(transaction.transactionDate);
      return date.toISOString().split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
  });
  const [originalTransactionDate, setOriginalTransactionDate] = useState<string | null>(() => {
    if (transaction?.transactionDate) {
      const date = new Date(transaction.transactionDate);
      return date.toISOString().split('T')[0];
    }
    return null;
  });
  const [showCalendar, setShowCalendar] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  const handleSave = async () => {
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    // Create date with current time (not start of day)
    const selectedDateStr = transactionDate; // YYYY-MM-DD format
    const [year, month, day] = selectedDateStr.split('-').map(Number);
    const now = new Date();
    
    // Check if date changed (for edit mode)
    const dateChanged = isEdit && originalTransactionDate && originalTransactionDate !== transactionDate;
    
    // Create the transaction date
    const selectedDate = new Date();
    selectedDate.setFullYear(year, month - 1, day);
    
    if (isEdit && !dateChanged && transaction?.transactionDate) {
      // Date didn't change - preserve the original time
      const originalDate = new Date(transaction.transactionDate);
      selectedDate.setHours(
        originalDate.getHours(),
        originalDate.getMinutes(),
        originalDate.getSeconds(),
        originalDate.getMilliseconds()
      );
    } else {
      // New transaction or date changed - use current time
      selectedDate.setHours(
        now.getHours(),
        now.getMinutes(),
        now.getSeconds(),
        now.getMilliseconds()
      );
    }
    
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    if (isNaN(selectedDate.getTime())) {
      Alert.alert('Error', 'Please enter a valid date');
      return;
    }

    if (selectedDate > today) {
      Alert.alert('Error', 'Transaction date cannot be in the future');
      return;
    }

    setLoading(true);
    try {
      const online = await isOnline();
      let savedTransaction: ITransaction | null = null;
      
      if (isEdit && transaction) {
        try {
          savedTransaction = await updateTransaction(transaction._id, {
            amount: amountNum,
            transactionDate: selectedDate,
            note: note.trim()
          });
          
          // Update local storage
          const userPhone = await getUserPhone();
          if (userPhone && savedTransaction) {
            await updateTransactionInStorage(userPhone, contactPhone, transaction._id, savedTransaction);
          }
        } catch (error: any) {
          // If offline or network error, queue the update
          if (!error.response || error.code === 'NETWORK_ERROR' || error.code === 'ERR_NETWORK' || error.isNetworkError || error.message?.includes('Network')) {
            const pendingId = `update_${transaction._id}_${Date.now()}`;
            await addPendingTransaction({
              id: pendingId,
              type: 'update',
              data: {
                transactionId: transaction._id,
                updateData: {
                  amount: amountNum,
                  transactionDate: selectedDate,
                  note: note.trim()
                }
              },
              timestamp: Date.now(),
              retries: 0
            });
            Alert.alert(
              'Transaction Queued',
              'You are offline. The transaction will be synced when you are back online.',
              [{ text: 'OK' }]
            );
            navigation.goBack();
            return;
          }
          throw error;
        }
      } else {
        try {
          savedTransaction = await createTransaction(
            contactPhone,
            amountNum,
            selectedDate, // Transaction date with current time (or preserved time if editing same date)
            note.trim(),
            isReceive
          );
          
          // Add to local storage
          const userPhone = await getUserPhone();
          if (userPhone && savedTransaction) {
            await addTransactionToStorage(userPhone, contactPhone, savedTransaction);
          }
          
          // Send SMS after creating transaction (only for new transactions, not edits)
          try {
            const userPhone = await getUserPhone();
            if (userPhone) {
              // Get user profile for name and phone
              let userName = '';
              let userPhoneForSMS = userPhone;
              
              try {
                const userProfile = await getProfile();
                if (userProfile.name) {
                  userName = userProfile.name;
                }
                if (userProfile.phone) {
                  userPhoneForSMS = userProfile.phone;
                }
              } catch (profileError) {
                console.error('Error getting user profile for SMS:', profileError);
                // Continue with default values if profile fetch fails
              }
              
              // Get current balance after transaction
              let currentBalance = 0;
              try {
                currentBalance = await getBalance(contactPhone);
              } catch (balanceError) {
                console.error('Error getting balance for SMS:', balanceError);
                // Continue without balance if fetch fails
              }
              
              // Create SMS message
              // When isReceive = false: User sent money to contact
              // Message to contact: "You have received Rs/$XX from [User Name - User Phone]"
              // When isReceive = true: Contact sent money to user (user received)
              // Message to contact: "You have sent Rs/$XX to [User Name - User Phone]"
              
              const amountFormatted = `${currencySymbol}${formatNumber(amountNum, 0, currency)}`;
              const senderInfo = `${userName} - ${userPhoneForSMS}`;
              
              let message: string;
              if (isReceive) {
                // Contact sent money to user, so tell contact: "You have sent Rs/$XX to [User Name - User Phone]"
                message = `You have sent ${amountFormatted} to ${senderInfo}`;
              } else {
                // User sent money to contact, so tell contact: "You have received Rs/$XX from [User Name - User Phone]"
                message = `You have received ${amountFormatted} from ${senderInfo}`;
              }
              
              // Add balance information
              // Balance calculation: if user1 sent, balance += amount; if user2 sent, balance -= amount
              // So balance > 0 means user1 sent more (user1 owes user2, user2 is owed)
              // balance < 0 means user2 sent more (user2 owes user1, user1 is owed)
              // From contact's (user2) perspective in SMS:
              // If balance > 0: Contact is owed money ("They owe you Rs/$XX")
              // If balance < 0: Contact owes money ("You owe Rs/$XX")
              if (currentBalance > 0) {
                const balanceFormatted = `${currencySymbol}${formatNumber(currentBalance, 0, currency)}`;
                message += `. They owe you ${balanceFormatted}`;
              } else if (currentBalance < 0) {
                const balanceFormatted = `${currencySymbol}${formatNumber(Math.abs(currentBalance), 0, currency)}`;
                message += `. You owe ${balanceFormatted}`;
              } else {
                message += `. All settled`;
              }
              
              // Add note if present
              if (note.trim()) {
                message += `. Note: ${note.trim()}`;
              }
              
              // Send SMS
              const smsSent = await sendTransactionSMS(contactPhone, message);
              
              // Update SMS status on server
              if (smsSent && savedTransaction) {
                try {
                  await updateSmsStatus(savedTransaction._id, {
                    sent: true,
                    sentAt: new Date()
                  });
                } catch (smsStatusError) {
                  console.error('Error updating SMS status:', smsStatusError);
                }
              } else if (savedTransaction) {
                try {
                  await updateSmsStatus(savedTransaction._id, {
                    sent: false,
                    error: 'Failed to send SMS'
                  });
                } catch (smsStatusError) {
                  console.error('Error updating SMS status:', smsStatusError);
                }
              }
            }
          } catch (smsError) {
            console.error('Error sending SMS:', smsError);
            // Update SMS status as failed, but don't block the transaction
            if (savedTransaction) {
              try {
                await updateSmsStatus(savedTransaction._id, {
                  sent: false,
                  error: smsError instanceof Error ? smsError.message : 'Unknown error'
                });
              } catch (updateError) {
                console.error('Error updating SMS status:', updateError);
              }
            }
          }
        } catch (error: any) {
          // If offline or network error, queue the transaction
          if (!error.response || error.code === 'NETWORK_ERROR' || error.code === 'ERR_NETWORK' || error.isNetworkError || error.message?.includes('Network')) {
            const pendingId = `create_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            await addPendingTransaction({
              id: pendingId,
              type: 'create',
              data: {
                receiver: contactPhone,
                amount: amountNum,
                transactionDate: selectedDate,
                note: note.trim(),
                isReceive: isReceive || false
              },
              timestamp: Date.now(),
              retries: 0
            });
            Alert.alert(
              'Transaction Queued',
              'You are offline. The transaction will be synced when you are back online.',
              [{ text: 'OK' }]
            );
            navigation.goBack();
            return;
          }
          throw error;
        }
      }
      navigation.goBack();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to save transaction');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {isEdit ? 'Edit Transaction' : isReceive ? 'Receive Money' : 'Send Money'}
            </Text>
            <Text style={styles.subtitle}>{contactName}</Text>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Amount ({currency})</Text>
            <View style={styles.amountInputContainer}>
              <Text style={styles.currencySymbol}>{currencySymbol}</Text>
              <TextInput
                style={styles.amountInput}
                placeholder="0.00"
                placeholderTextColor={Colors.textLight}
                keyboardType="decimal-pad"
                value={amount}
                onChangeText={setAmount}
                editable={!loading}
              />
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Note (Optional)</Text>
            <TextInput
              style={styles.noteInput}
              placeholder="Add a note..."
              placeholderTextColor={Colors.textLight}
              value={note}
              onChangeText={setNote}
              multiline
              numberOfLines={4}
              editable={!loading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Transaction Date</Text>
            <TouchableOpacity
              style={styles.dateInput}
              onPress={() => setShowCalendar(!showCalendar)}
              disabled={loading}
            >
              <Text style={styles.dateInputText}>
                {new Date(transactionDate).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric'
                })}
              </Text>
            </TouchableOpacity>
            <Modal
              visible={showCalendar}
              transparent={true}
              animationType="slide"
              onRequestClose={() => setShowCalendar(false)}
            >
              <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                  <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>Select Date</Text>
                    <TouchableOpacity
                      onPress={() => setShowCalendar(false)}
                      style={styles.closeButton}
                    >
                      <Text style={styles.closeButtonText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                  <Calendar
                    current={transactionDate}
                    onDayPress={(day) => {
                      const selectedDate = new Date(day.dateString);
                      const today = new Date();
                      today.setHours(23, 59, 59, 999);
                      
                      if (selectedDate > today) {
                        Alert.alert('Error', 'Transaction date cannot be in the future');
                        return;
                      }
                      
                      setTransactionDate(day.dateString);
                      setShowCalendar(false);
                    }}
                    markedDates={{
                      [transactionDate]: {
                        selected: true,
                        selectedColor: Colors.primary,
                        selectedTextColor: Colors.white
                      }
                    }}
                    maxDate={new Date().toISOString().split('T')[0]}
                    theme={{
                      backgroundColor: Colors.surface,
                      calendarBackground: Colors.surface,
                      textSectionTitleColor: Colors.textDark,
                      selectedDayBackgroundColor: Colors.primary,
                      selectedDayTextColor: Colors.white,
                      todayTextColor: Colors.primary,
                      dayTextColor: Colors.textDark,
                      textDisabledColor: Colors.textLight,
                      dotColor: Colors.primary,
                      selectedDotColor: Colors.white,
                      arrowColor: Colors.primary,
                      monthTextColor: Colors.textDark,
                      textDayFontWeight: FontWeights.medium,
                      textMonthFontWeight: FontWeights.bold,
                      textDayHeaderFontWeight: FontWeights.semibold,
                      textDayFontSize: FontSizes.md,
                      textMonthFontSize: FontSizes.lg,
                      textDayHeaderFontSize: FontSizes.sm
                    }}
                  />
                </View>
              </View>
            </Modal>
            <Text style={styles.dateHint}>
              Only today or past dates allowed.
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.saveButton, loading && styles.buttonDisabled]}
            onPress={handleSave}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.saveButtonText}>
                {isEdit ? 'Update Transaction' : 'Save Transaction'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background
  },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.lg
  },
  content: {
    flex: 1
  },
  header: {
    marginBottom: Spacing.xl
  },
  title: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.textDark,
    marginBottom: Spacing.xs
  },
  subtitle: {
    fontSize: FontSizes.md,
    color: Colors.textMuted
  },
  inputContainer: {
    marginBottom: Spacing.lg
  },
  label: {
    fontSize: FontSizes.md,
    fontWeight: FontWeights.medium,
    color: Colors.textDark,
    marginBottom: Spacing.sm
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    ...Shadows.sm
  },
  currencySymbol: {
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.semibold,
    color: Colors.textDark,
    marginRight: Spacing.xs
  },
  amountInput: {
    flex: 1,
    fontSize: FontSizes.xl,
    color: Colors.textDark,
    paddingVertical: Spacing.md,
    minHeight: 50
  },
  noteInput: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    fontSize: FontSizes.md,
    color: Colors.textDark,
    textAlignVertical: 'top',
    minHeight: 100,
    ...Shadows.sm
  },
  dateInput: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    ...Shadows.sm
  },
  dateInputText: {
    fontSize: FontSizes.md,
    color: Colors.textDark
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end'
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    padding: Spacing.lg,
    maxHeight: '80%',
    ...Shadows.lg
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md
  },
  modalTitle: {
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.bold,
    color: Colors.textDark
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.round,
    backgroundColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center'
  },
  closeButtonText: {
    fontSize: FontSizes.lg,
    color: Colors.textDark,
    fontWeight: FontWeights.bold
  },
  dateHint: {
    fontSize: FontSizes.xs,
    color: Colors.textMuted,
    marginTop: Spacing.xs
  },
  saveButton: {
    backgroundColor: Colors.buttonPrimary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.lg,
    ...Shadows.md
  },
  saveButtonText: {
    color: Colors.white,
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.semibold
  },
  buttonDisabled: {
    opacity: 0.6
  }
});

export default AddEditTransactionScreen;

