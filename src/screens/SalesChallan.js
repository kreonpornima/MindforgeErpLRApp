import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  BackHandler,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import CustomDropdown from '../components/CustomDropdown';
import ColumnBasedGrid from '../components/ColumnBasedGrid'; // Import the new component
import { salesService } from '../services/salesService';
import SimpleGrid from '../components/SimpleGrid';
import MultiSelectDropdown from '../components/MultiSelectDropdown';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

const SalesChallan = ({ navigation }) => {
  // Form state
  const { bottom: bottomInset } = useSafeAreaInsets();

  const [formData, setFormData] = useState({
    entryNo: '',
    partyid: '',
    orderno: [], // Change from string to array
  });

  // Grid data state
  const [orderData, setOrderData] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]);

  // Dropdown data state
  const [entryNoData, setEntryNoData] = useState([]);
  const [partyData, setPartyData] = useState([]);
  const [orderNoData, setOrderNoData] = useState([]);

  // Loading states
  const [loading, setLoading] = useState({
    entryNo: false,
    partyid: false,
    orderno: false,
    submit: false,
    grid: false,
  });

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

  // Fetch Party Data (case = 13) — called when the Party dropdown is first
  // opened, not on mount. The ref keeps a repeat open from refetching.
  const partyLoaded = useRef(false);
  const fetchPartyData = async () => {
    if (partyLoaded.current || loading.partyid) return;
    setLoading(prev => ({ ...prev, partyid: true }));
    try {
      const response = await salesService.fetchPartyData();
      console.log('response===', response);

      if (response.success) {
        setPartyData(response.data);
        partyLoaded.current = true;
      } else {
        Alert.alert('Error', response.error || 'Failed to fetch party data');
      }
    } catch (error) {
      console.error('Fetch party error:', error);
      Alert.alert('Error', 'Failed to fetch party data');
    } finally {
      setLoading(prev => ({ ...prev, partyid: false }));
    }
  };

  // Fetch Order No Data (case = 14) - requires partyId
  const fetchOrderNoData = async partyId => {
    if (!partyId) {
      setOrderNoData([]);
      return;
    }

    setLoading(prev => ({ ...prev, orderno: true }));
    try {
      const response = await salesService.fetchOrderNoData(partyId);

      if (response.success) {
        setOrderNoData(response.data);
      } else {
        Alert.alert('Error', response.error || 'Failed to fetch order data');
      }
    } catch (error) {
      console.error('Fetch order error:', error);
      Alert.alert('Error', 'Failed to fetch order data');
    } finally {
      setLoading(prev => ({ ...prev, orderno: false }));
    }
  };

  // Fetch Entry No Data (case = 15) - requires partyId
  const fetchEntryNoData = async partyId => {
    if (!partyId) {
      setEntryNoData([]);
      return;
    }

    setLoading(prev => ({ ...prev, entryNo: true }));
    try {
      const response = await salesService.fetchEntryNoData(partyId);

      if (response.success) {
        setEntryNoData(response.data);
      } else {
        Alert.alert('Error', response.error || 'Failed to fetch entry data');
      }
    } catch (error) {
      console.error('Fetch entry error:', error);
      Alert.alert('Error', 'Failed to fetch entry data');
    } finally {
      setLoading(prev => ({ ...prev, entryNo: false }));
    }
  };

  // Handle form field changes
  const handleFieldChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));

    // When party changes, fetch dependent data and clear grid
    if (field === 'partyid') {
      setFormData(prev => ({
        ...prev,
        partyid: value,
        orderno: [], // Reset to empty array
        entryNo: '',
      }));
      setOrderData([]);
      setSelectedItems([]);
      fetchOrderNoData(value);
      fetchEntryNoData(value);
    }

    // When entryNo changes, clear grid
    if (field === 'entryNo') {
      setOrderData([]);
      setSelectedItems([]);
    }

    // When orderno changes (multiple selection), clear grid
    if (field === 'orderno' && Array.isArray(value)) {
      setOrderData([]);
      setSelectedItems([]);
    }
  };

  // Handle form submission
  const handleSubmit = async () => {
    // Basic validation - now check if array has items
    console.log('formData==', formData);
    if (!formData.partyid || formData.orderno.length === 0) {
      Alert.alert(
        'Validation Error',
        'Please select at least one order number',
      );
      return;
    }

    setLoading(prev => ({ ...prev, submit: true, grid: true }));
    try {
      // Convert array of order numbers to comma-separated string for API
      const orderNumbers = formData.orderno.join(',');

      const response = await salesService.submitSalesChallan({
        ...formData,
        orderno: orderNumbers, // Send as comma-separated string
      });

      if (response.success) {
        // Set the order data from API response
        if (response.data && Array.isArray(response.data)) {
          setOrderData(response.data);
          // Alert.alert(
          //   'Success',
          //   response.message || 'Orders fetched successfully',
          // );
        } else {
          Alert.alert('Info', 'No order data available');
        }
      } else {
        Alert.alert('Error', response.error || 'Failed to fetch orders');
        setOrderData([]);
      }
    } catch (error) {
      console.error('Submit error:', error);
      Alert.alert('Error', 'Failed to fetch orders');
      setOrderData([]);
    } finally {
      setLoading(prev => ({ ...prev, submit: false, grid: false }));
    }
  };

  const handleSelection = async () => {
    // Basic validation - now check if array has items
    if (selectedItems.length === 0) {
      Alert.alert('Info', 'Please select at least one order');
      return;
    }

    // Prepare data for API call
    const uniqueids = selectedItems
      .map(item => item.uniqueid || '')
      .filter(id => id !== '')
      .join(',');
    const ordernos = selectedItems
      .map(item => item.Orderno || '')
      .filter(order => order !== '')
      .join(',');

    if (!uniqueids || !ordernos) {
      Alert.alert('Error', 'Selected items missing uniqueids or order numbers');
      return;
    }

    setLoading(prev => ({ ...prev, submit: true }));
    try {
      // Convert array of order numbers to comma-separated string for API

      const response = await salesService.submitOrderNoData({
        ordernos: ordernos, // Send as comma-separated string
        uniqueids: uniqueids,
        party: formData.partyid,
        entryno: formData.entryNo,
      });

      // Set the order data from API response

      if (response.success === true) {
        // API was successful

        const apiData = response.data[0]; // Get the first object from data array

        navigation.navigate('SalesChallanDetailScreen', {
          selectedItems, // Original selected items from grid
          formData, // Original form data (partyid, entryNo, etc.)
          challanData: apiData, // Data from case 17 API
          // Add any additional data you want to pass
        });
      } else {
        Alert.alert('Error', response.error || 'Failed to fetch orders');
      }
    } catch (error) {
      console.error('Submit error:', error);
      Alert.alert('Error', 'Failed to fetch orders');
      setOrderData([]);
    } finally {
      setLoading(prev => ({ ...prev, submit: false }));
    }
  };
  // Handle item selection in grid
  const handleSelectItem = item => {
    setSelectedItems(prev => {
      const isSelected = prev.some(
        selected => selected.uniqueid === item.uniqueid,
      );
      if (isSelected) {
        return prev.filter(selected => selected.uniqueid !== item.uniqueid);
      } else {
        return [...prev, item];
      }
    });
  };

  // Handle select all
  const handleSelectAll = () => {
    if (selectedItems.length === orderData.length) {
      // Deselect all
      setSelectedItems([]);
    } else {
      // Select all
      setSelectedItems([...orderData]);
    }
  };

  // Handle confirm selection
  // In SalesChallan.js, replace the handleConfirmSelection function:

  const handleConfirmSelection = () => {
    if (selectedItems.length === 0) {
      Alert.alert('Info', 'Please select at least one order');
      return;
    }
    handleSelection();

    // Alert.alert(
    //   'Confirm Selection',
    //   `You have selected ${selectedItems.length} order(s).\n\nProceed?`,
    //   [
    //     { text: 'Cancel', style: 'cancel' },
    //     {
    //       text: 'Confirm',
    //       onPress: () => {
    //         handleSelection();
    //       },
    //     },
    //   ],
    // );
  };

  return (
    <SafeAreaView style={styles.topSafeArea} edges={['top']}>
      <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-left" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Sales Challan</Text>
        <View style={styles.headerRight} />
      </View>

      {/* Form */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Party */}
        <CustomDropdown
          label="Party *"
          data={partyData}
          value={formData.partyid}
          onChange={item => handleFieldChange('partyid', item.value)}
          placeholder="Select Party"
          loading={loading.partyid}
          onOpen={fetchPartyData}
        />

        {/* Entry No */}
        {/* <CustomDropdown
          label="Entry No"
          data={entryNoData}
          value={formData.entryNo}
          onChange={item => handleFieldChange('entryNo', item.value)}
          placeholder="Select Entry No"
          loading={loading.entryNo}
          disabled={!formData.partyid}
        /> */}

        {/* Order No */}
        <MultiSelectDropdown
          label="Order No *"
          data={orderNoData}
          value={formData.orderno}
          onChange={selectedValues =>
            handleFieldChange('orderno', selectedValues)
          }
          placeholder="Select Order Numbers"
          loading={loading.orderno}
          disabled={!formData.partyid}
          searchable={true}
          maxHeight={400}
        />
        {/* Fetch Orders Button */}
        <TouchableOpacity
          style={[styles.fetchButton, loading.submit && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={loading.submit}
        >
          {loading.submit ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Text style={styles.fetchButtonText}>Fetch Orders</Text>
          )}
        </TouchableOpacity>

        {/* Order Grid */}
        {orderData.length > 0 && (
          <>
            <View style={styles.gridHeader}>
              <Text style={styles.gridTitle}>Order Items</Text>
              <Text style={styles.gridSubtitle}>
                {selectedItems.length} of {orderData.length} selected
              </Text>
            </View>

            {/* Use the ColumnBasedGrid component */}
            {/* <ColumnBasedGrid
              data={orderData}
              selectedItems={selectedItems}
              onSelectItem={handleSelectItem}
            /> */}

            <SimpleGrid
              data={orderData}
              selectedItems={selectedItems}
              onSelectItem={handleSelectItem}
              onSelectAll={handleSelectAll}
            />
          </>
        )}
        {loading.grid && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading orders...</Text>
          </View>
        )}
      </ScrollView>

      {/* Fixed Bottom Action Buttons (only show when there's data) */}
      {orderData.length > 0 && (
        <View
          style={[styles.fixedActionContainer, { paddingBottom: bottomInset + SIZES.medium }]}
        >
          {' '}
          {/* Floating background effect */}
          <View style={[styles.floatingBackground, { height: 80 + bottomInset }]} />
          {/* Action Buttons */}
          <View style={styles.actionButtonsContainer}>
            {/* Select All Button */}
            <TouchableOpacity
              style={styles.selectAllButton}
              onPress={handleSelectAll}
            >
              <Icon
                name={
                  selectedItems.length === orderData.length
                    ? 'checkbox-marked'
                    : 'checkbox-blank-outline'
                }
                size={20}
                color={COLORS.primary}
              />
              <Text style={styles.selectAllText}>
                {selectedItems.length === orderData.length
                  ? 'Deselect All'
                  : 'Select All'}
              </Text>
            </TouchableOpacity>

            {/* Confirm Selection Button */}
            <TouchableOpacity
              style={[
                styles.confirmButton,
                selectedItems.length === 0 && styles.buttonDisabled,
              ]}
              onPress={handleConfirmSelection}
              disabled={selectedItems.length === 0 || loading.submit}
            >
              {loading.submit ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Icon name="check-circle" size={20} color={COLORS.white} />
                  <Text style={styles.confirmButtonText}>
                    Confirm ({selectedItems.length})
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  topSafeArea: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.medium,
    paddingVertical: SIZES.medium,
    backgroundColor: COLORS.primary,
  },
  backButton: {
    padding: SIZES.small,
  },
  headerTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  headerRight: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: SIZES.medium,
    paddingBottom: 80,
  },
  fetchButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.base,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SIZES.medium,
    marginBottom: SIZES.large,
    flexDirection: 'row',
    gap: SIZES.small,
  },
  fetchButtonText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  gridHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.medium,
  },
  gridTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
  },
  gridSubtitle: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.primary,
  },
  fixedActionContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SIZES.medium,
    paddingTop: SIZES.medium,
    backgroundColor: 'transparent',
  },
  // Floating background effect
  floatingBackground: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: SIZES.large,
    borderTopRightRadius: SIZES.large,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 10,
  },
  // Action buttons container
  actionButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SIZES.medium,
    zIndex: 1, // Make sure buttons appear above background
  },
  selectAllButton: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: SIZES.base,
    height: 50,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    gap: SIZES.small,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  selectAllText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  confirmButton: {
    flex: 2,
    backgroundColor: COLORS.secondary,
    borderRadius: SIZES.base,
    height: 50,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SIZES.small,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
  confirmButtonText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: SIZES.large,
    marginVertical: SIZES.medium,
  },
  loadingText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginTop: SIZES.small,
  },
});

export default SalesChallan;
