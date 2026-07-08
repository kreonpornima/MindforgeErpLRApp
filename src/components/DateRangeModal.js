import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import DatePicker from 'react-native-date-picker';
import { getCurrentFinancialYear } from '../utils/financialYear';

const DateRangeModal = ({ visible, onClose, onDone }) => {
  const [fromDate, setFromDate] = useState(new Date());
  const [toDate, setToDate] = useState(new Date());
  const [activePicker, setActivePicker] = useState(null);

  useEffect(() => {
    if (visible) {
      const fy = getCurrentFinancialYear();
      setFromDate(fy.fromDate);
      setToDate(fy.toDate);
    }
  }, [visible]);

  const formatDate = date => {
    return date.toLocaleDateString('en-GB');
  };

  return (
    <>
      <Modal transparent visible={visible} animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.container}>
            <Text style={styles.title}>Select Date Range</Text>

            <TouchableOpacity
              style={styles.dateBox}
              onPress={() => setActivePicker('from')}
            >
              <Text>From Date</Text>
              <Text style={styles.dateText}>{formatDate(fromDate)}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dateBox}
              onPress={() => setActivePicker('to')}
            >
              <Text>To Date</Text>
              <Text style={styles.dateText}>{formatDate(toDate)}</Text>
            </TouchableOpacity>

            <View style={styles.buttonRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={{ color: '#fff' }}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.doneBtn}
                onPress={() => {
                  if (fromDate > toDate) {
                    alert('From Date cannot be greater than To Date');
                    return;
                  }
                  onDone({ fromDate, toDate });
                  onClose();
                }}
              >
                <Text style={{ color: '#fff' }}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Date Picker Modal */}
      <DatePicker
        modal
        open={activePicker !== null}
        date={activePicker === 'from' ? fromDate : toDate}
        mode="date"
        onConfirm={date => {
          if (activePicker === 'from') {
            setFromDate(date);
          } else {
            setToDate(date);
          }
          setActivePicker(null);
        }}
        onCancel={() => setActivePicker(null)}
      />
    </>
  );
};

export default DateRangeModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: '85%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 20,
    textAlign: 'center',
  },
  dateBox: {
    padding: 15,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    marginBottom: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dateText: {
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#999',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginRight: 10,
  },
  doneBtn: {
    flex: 1,
    backgroundColor: '#4a76b8',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
});
