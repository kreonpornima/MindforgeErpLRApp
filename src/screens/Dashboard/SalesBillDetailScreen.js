import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useSalesBillDetailViewModel } from '../../ViewModel/SalesBillDetailViewModel';
import ItemCard from '../../components/dashboard/ItemCard';
import BillSummaryCard from '../../components/dashboard/BillSummaryCard';
import { useFocusEffect } from '@react-navigation/native';

const SalesBillDetailScreen = ({ navigation, route }) => {
  const params = route?.params || {};
  const { bill, items, formatCurrency, calculateSummary, loading } =
    useSalesBillDetailViewModel(params);

  const summary = calculateSummary();

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        navigation.goBack();
        return true;
      });
      return () => subscription.remove();
    }, [navigation]),
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Bill Detail</Text>

        <MaterialCommunityIcons name="file-pdf-box" size={24} color="#fff" />
      </View>

      {loading ? (
        <ActivityIndicator size="large" style={{ marginTop: 30 }} />
      ) : (
        <ScrollView>
          {/* BLUE SECTION */}
          <View style={styles.blueSection}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.billNo}>{bill?.billNo}</Text>
                <Text style={styles.partyName}>{bill?.partyName}</Text>
              </View>
              <View style={styles.voucherBadge}>
                <Text style={styles.voucherText}>{params.vtype}</Text>
              </View>
            </View>

            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.label}>Total Amount</Text>
                <Text style={styles.totalAmount}>
                  {formatCurrency(summary.billTotal || 0)}
                </Text>
              </View>

              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.label}>Invoice Date</Text>
                <Text style={styles.partyName}>{bill?.invoiceDate}</Text>
              </View>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Item Details</Text>

          {items.map(item => (
            <ItemCard
              key={item.id}
              item={item}
              formatCurrency={formatCurrency}
            />
          ))}

          {items.length > 0 && (
            <BillSummaryCard
              summary={summary}
              formatCurrency={formatCurrency}
            />
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f2f2',
  },

  /* ---------------- HEADER ---------------- */
  header: {
    height: 60,
    backgroundColor: '#4a76b8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
  },

  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },

  /* ---------------- BLUE SECTION ---------------- */
  blueSection: {
    backgroundColor: '#4a76b8',
    padding: 16,
  },

  billNo: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
  },

  partyName: {
    color: '#fff',
    fontSize: 16,
    marginTop: 5,
  },

  label: {
    color: '#e0e0e0',
    marginTop: 15,
  },

  totalAmount: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
    marginTop: 5,
  },

  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },

  voucherBadge: {
    borderWidth: 1,
    borderColor: '#fff',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },

  voucherText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },

  /* ---------------- SECTION TITLE ---------------- */
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#f2f2f2',
  },
});

export default SalesBillDetailScreen;
