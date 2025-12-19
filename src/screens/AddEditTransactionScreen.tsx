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
import { createTransaction, updateTransaction } from '../services/api';
import { ITransaction } from '../types';
import { AddEditTransactionScreenNavigationProp, AddEditTransactionScreenRouteProp } from '../types/navigation';
import { useCurrency } from '../contexts/CurrencyContext';
import { Colors, Spacing, BorderRadius, FontSizes, FontWeights, Shadows } from '../constants/theme';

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
      if (isEdit && transaction) {
        await updateTransaction(transaction._id, {
          amount: amountNum,
          transactionDate: selectedDate,
          note: note.trim()
        });
      } else {
        await createTransaction(
          contactPhone,
          amountNum,
          selectedDate, // Transaction date with current time (or preserved time if editing same date)
          note.trim(),
          isReceive
        );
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

