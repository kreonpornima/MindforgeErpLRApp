import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useDashboardViewModel } from '../../ViewModel/DashboardViewModel';
import DashboardItem from '../../components/dashboard/DashboardItem';
import CompanySelectionPopup from '../../components/CompanySelectionPopup';
import { useCompany } from '../../context/CompanyContext';
import DateRangeModal from '../../components/DateRangeModal';
import { getCurrentFinancialYear } from '../../utils/financialYear';
import { useFocusEffect } from '@react-navigation/native';

const DashboardScreen = ({ navigation }) => {
  const [modalVisible, setModalVisible] = useState(false);
  const { data, loadDashboard, formatCurrency, loading } =
    useDashboardViewModel();

  useEffect(() => {
    const fy = getCurrentFinancialYear();
    loadDashboard(fy.fromDate, fy.toDate);
  }, []);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          navigation.goBack();
          return true;
        },
      );
      return () => subscription.remove();
    }, [navigation]),
  );

  const {
    showCompanyPopup,
    hideCompanyPopup,
    handleCompanySelect,
    isCompanyPopupVisible,
  } = useCompany();

  const handleOnClick = item => {
    //console.log('item==', item);
    const fy = getCurrentFinancialYear();

    navigation.navigate('SalesScreen', {
      voucherType: item.VoucherType,
      fromDate: fy.fromDate,
      toDate: fy.toDate,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        {/* <TouchableOpacity>
          <MaterialCommunityIcons name="menu" size={28} color="#fff" />
        </TouchableOpacity> */}

        <TouchableOpacity
          onPress={() => {
            navigation.goBack();
          }}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Accounts</Text>

        <View style={{ flexDirection: 'row' }}>
          {/* <TouchableOpacity
            onPress={() => {
              showCompanyPopup();
            }}
          >
            <MaterialCommunityIcons
              name="office-building-outline"
              size={24}
              color="#fff"
              style={{ marginRight: 15 }}
            />
          </TouchableOpacity> */}
          <MaterialCommunityIcons
            name="calendar-month-outline"
            size={24}
            color="#fff"
            onPress={() => setModalVisible(true)}
          />
        </View>
      </View>

      {/* List */}
      {loading ? (
        <ActivityIndicator size="large" style={{ marginTop: 20 }} />
      ) : !data || data.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons
            name="database-off-outline"
            size={60}
            color="#ccc"
          />
          <Text style={styles.emptyText}>No Data Found</Text>
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={item => item.SortByOrder.toString()}
          renderItem={({ item }) => (
            <DashboardItem
              item={item}
              formatCurrency={formatCurrency}
              onClick={() => handleOnClick(item)}
            />
          )}
        />
      )}

      <CompanySelectionPopup
        visible={isCompanyPopupVisible}
        onClose={hideCompanyPopup}
        onCompanySelect={companyData => {
          handleCompanySelect(companyData);
        }}
      />

      <DateRangeModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onDone={range => {
          loadDashboard(range.fromDate, range.toDate);
          // Call API with range.fromDate & range.toDate
        }}
      />
    </SafeAreaView>
  );
};

export default DashboardScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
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
    fontSize: 20,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    marginTop: 12,
    fontSize: 16,
    color: '#999',
    fontWeight: '500',
  },
});
