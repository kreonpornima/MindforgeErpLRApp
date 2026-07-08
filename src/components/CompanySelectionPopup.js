// components/CompanySelectionPopup.js
import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Dimensions,
} from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import { storageService } from '../services/storageService';
import { apiService } from '../services/apiService';

const { width, height } = Dimensions.get('window');

const CompanySelectionPopup = ({ visible, onClose, onCompanySelect }) => {
  // States for companies dropdown
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [isCompanyFocus, setIsCompanyFocus] = useState(false);

  // States for divisions dropdown
  const [divisions, setDivisions] = useState([]);
  const [selectedDivision, setSelectedDivision] = useState(null);
  const [isDivisionFocus, setIsDivisionFocus] = useState(false);

  // States for years dropdown
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState(null);
  const [isYearFocus, setIsYearFocus] = useState(false);

  // Loading states
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [loadingDivisions, setLoadingDivisions] = useState(false);
  const [loadingYears, setLoadingYears] = useState(false);
  const [loadingStoredData, setLoadingStoredData] = useState(false);

  useEffect(() => {
    if (visible) {
      loadStoredDataAndCompanies();
    }
  }, [visible]);

  const loadStoredDataAndCompanies = async () => {
    try {
      setLoadingStoredData(true);
      resetForm();

      // Load stored company data first
      const storedCompanyData = await storageService.getSelectedCompany();

      // Then fetch companies
      await fetchCompanies(storedCompanyData);
    } catch (error) {
      console.error('Error loading stored data:', error);
      await fetchCompanies(null);
    } finally {
      setLoadingStoredData(false);
    }
  };

  const resetForm = () => {
    setSelectedCompany(null);
    setSelectedDivision(null);
    setSelectedYear(null);
    setDivisions([]);
    setYears([]);
  };

  const fetchCompanies = async storedData => {
    try {
      setLoadingCompanies(true);
      const result = await apiService.getCompanies();
      console.log('result===', result);

      if (result.error === 0 && result.data) {
        const companiesData = Array.isArray(result.data)
          ? result.data
          : [result.data];

        // Remove duplicates based on CompanyID
        const uniqueCompanies = companiesData.filter(
          (company, index, self) =>
            index === self.findIndex(c => c.CompanyID === company.CompanyID),
        );

        const transformedCompanies = uniqueCompanies.map(company => ({
          id: company.CompanyID,
          companyId: company.CompanyID,
          companyName: company.CompanyName,
          label: company.CompanyName,
          value: company.CompanyID,
          originalData: company,
        }));

        setCompanies(transformedCompanies);

        // If we have stored data, try to pre-select the company
        if (storedData && storedData.CompanyID) {
          const storedCompany = transformedCompanies.find(
            company => company.companyId === storedData.CompanyID,
          );

          if (storedCompany) {
            setSelectedCompany(storedCompany);
            // Then load divisions for this company
            await fetchDivisions(storedCompany.companyId, storedData);
          }
        }
      } else {
        Alert.alert('Error', result.msg || 'No companies found');
      }
    } catch (error) {
      console.error('Error fetching companies:', error);
      Alert.alert('Error', 'Failed to load companies');
    } finally {
      setLoadingCompanies(false);
    }
  };

  const fetchDivisions = async (companyId, storedData = null) => {
    try {
      setLoadingDivisions(true);
      setDivisions([]);
      setSelectedDivision(null);
      setYears([]);
      setSelectedYear(null);

      const result = await apiService.getDivisions(companyId);
      console.log('result===', result);

      if (result.error === 0 && result.data) {
        const divisionsData = Array.isArray(result.data)
          ? result.data
          : [result.data];

        // Remove duplicates based on DivisionID
        const uniqueDivisions = divisionsData.filter(
          (division, index, self) =>
            index === self.findIndex(d => d.DivisionID === division.DivisionID),
        );

        const transformedDivisions = uniqueDivisions.map(division => ({
          id: division.DivisionID,
          divisionId: division.DivisionID,
          divisionName: division.DivisionName,
          label: division.DivisionName,
          value: division.DivisionID,
          originalData: division,
        }));

        setDivisions(transformedDivisions);

        // If we have stored data, try to pre-select the division
        if (storedData && storedData.DivisionID) {
          const storedDivision = transformedDivisions.find(
            division => division.divisionId === storedData.DivisionID,
          );

          if (storedDivision) {
            setSelectedDivision(storedDivision);
            // Then load years for this company and division
            await fetchYears(companyId, storedDivision.divisionId, storedData);
          }
        }
      } else {
        Alert.alert('Error', result.msg || 'No divisions found');
      }
    } catch (error) {
      console.error('Error fetching divisions:', error);
      Alert.alert('Error', 'Failed to load divisions');
    } finally {
      setLoadingDivisions(false);
    }
  };

  const fetchYears = async (companyId, divisionId, storedData = null) => {
    try {
      setLoadingYears(true);
      setYears([]);
      setSelectedYear(null);

      const result = await apiService.getYears(companyId, divisionId);
      console.log('result===', result);

      if (result.error === 0 && result.data) {
        const yearsData = Array.isArray(result.data)
          ? result.data
          : [result.data];

        // Remove duplicates based on Year
        const uniqueYears = yearsData.filter(
          (year, index, self) =>
            index === self.findIndex(y => y.Year === year.Year),
        );

        const transformedYears = uniqueYears.map(year => ({
          id: year.Year,
          year: year.Year,
          yearName: year.Year.toString(),
          label: year.Year.toString(),
          value: year.Year,
          originalData: year,
        }));

        setYears(transformedYears);

        // If we have stored data, try to pre-select the year
        if (storedData && storedData.Year) {
          const storedYear = transformedYears.find(
            year => year.year === storedData.Year,
          );

          if (storedYear) {
            setSelectedYear(storedYear);
          }
        }
      } else {
        Alert.alert('Error', result.msg || 'No years found');
      }
    } catch (error) {
      console.error('Error fetching years:', error);
      Alert.alert('Error', 'Failed to load years');
    } finally {
      setLoadingYears(false);
    }
  };

  const handleCompanyChange = item => {
    setSelectedCompany(item);
    setSelectedDivision(null);
    setSelectedYear(null);
    setDivisions([]);
    setYears([]);

    if (item) {
      fetchDivisions(item.companyId);
    }
  };

  const handleDivisionChange = item => {
    setSelectedDivision(item);
    setSelectedYear(null);
    setYears([]);

    if (item && selectedCompany) {
      fetchYears(selectedCompany.companyId, item.divisionId);
    }
  };

  const handleYearChange = item => {
    setSelectedYear(item);
  };

  const handleClose = () => {
    onClose();
  };

  const handleDone = async () => {
    if (selectedCompany && selectedDivision && selectedYear) {
      try {
        // Get the complete data from the selected year's original data
        const completeData = selectedYear.originalData;

        // Prepare company data for storage
        const companyData = {
          RegID: completeData.RegID,
          ID: completeData.RegID, // Using RegID as main ID
          CompanyID: completeData.CompanyID,
          DivisionID: completeData.DivisionID,
          Year: completeData.Year,
          CompanyName: completeData.CompanyName,
          DivisionName: completeData.DivisionName,
          GroupName: completeData.GroupName,
          GroupID: completeData.GroupID,
        };

        // Save to storage using the new method
        const success = await storageService.setSelectedCompany(companyData);

        if (success) {
          // Call the callback with all company data
          onCompanySelect(companyData);

          Alert.alert(
            'Success',
            `Selected: ${companyData.CompanyName} - ${companyData.DivisionName} (${companyData.Year})`,
          );
          onClose();
        } else {
          Alert.alert('Error', 'Failed to save company selection');
        }
      } catch (error) {
        console.error('Error saving company data:', error);
        Alert.alert('Error', 'Failed to save company selection');
      }
    } else {
      Alert.alert('Please select company, division and year');
    }
  };

  const renderItem = (item, isSelected = false) => {
    return (
      <View style={styles.item}>
        <Text style={styles.textItem}>{item.label}</Text>
        {isSelected && (
          <Icon
            style={styles.icon}
            color={COLORS.primary}
            name="check-circle"
            size={20}
          />
        )}
      </View>
    );
  };

  const isFormComplete = selectedCompany && selectedDivision && selectedYear;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      statusBarTranslucent={true}
      onRequestClose={() => {}} // Disable back button/gesture to close
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerIcon}>
              <Icon name="office-building" size={28} color={COLORS.primary} />
            </View>
            <Text style={styles.modalTitle}>Select Company</Text>
            <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
              <Icon name="close" size={24} color={COLORS.white} />
            </TouchableOpacity>
          </View>

          {/* Content */}
          <View style={styles.modalContent}>
            {loadingStoredData ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={styles.loadingText}>Loading your data...</Text>
              </View>
            ) : (
              <>
                {/* Company Dropdown */}
                <View style={styles.dropdownWrapper}>
                  <Text style={styles.dropdownLabel}>Select Company</Text>
                  <Dropdown
                    style={[
                      styles.dropdown,
                      isCompanyFocus && { borderColor: COLORS.primary },
                    ]}
                    placeholderStyle={styles.placeholderStyle}
                    selectedTextStyle={styles.selectedTextStyle}
                    iconStyle={styles.iconStyle}
                    data={companies}
                    search
                    maxHeight={300}
                    labelField="label"
                    valueField="value"
                    placeholder={
                      loadingCompanies
                        ? 'Loading companies...'
                        : 'Select company'
                    }
                    searchPlaceholder="Search companies..."
                    value={selectedCompany}
                    onFocus={() => setIsCompanyFocus(true)}
                    onBlur={() => setIsCompanyFocus(false)}
                    onChange={handleCompanyChange}
                    renderLeftIcon={() => (
                      <Icon
                        style={styles.icon}
                        color={isCompanyFocus ? COLORS.primary : COLORS.gray}
                        name="office-building-outline"
                        size={20}
                      />
                    )}
                    renderItem={item =>
                      renderItem(item, item.value === selectedCompany?.value)
                    }
                  />
                </View>

                {/* Division Dropdown */}
                {selectedCompany && (
                  <View style={styles.dropdownWrapper}>
                    <Text style={styles.dropdownLabel}>Select Division</Text>
                    <Dropdown
                      style={[
                        styles.dropdown,
                        isDivisionFocus && { borderColor: COLORS.primary },
                      ]}
                      placeholderStyle={styles.placeholderStyle}
                      selectedTextStyle={styles.selectedTextStyle}
                      iconStyle={styles.iconStyle}
                      data={divisions}
                      search
                      maxHeight={300}
                      labelField="label"
                      valueField="value"
                      placeholder={
                        loadingDivisions
                          ? 'Loading divisions...'
                          : 'Select division'
                      }
                      searchPlaceholder="Search divisions..."
                      value={selectedDivision}
                      onFocus={() => setIsDivisionFocus(true)}
                      onBlur={() => setIsDivisionFocus(false)}
                      onChange={handleDivisionChange}
                      renderLeftIcon={() => (
                        <Icon
                          style={styles.icon}
                          color={isDivisionFocus ? COLORS.primary : COLORS.gray}
                          name="chart-tree"
                          size={20}
                        />
                      )}
                      renderItem={item =>
                        renderItem(item, item.value === selectedDivision?.value)
                      }
                    />
                  </View>
                )}

                {/* Year Dropdown */}
                {selectedDivision && (
                  <View style={styles.dropdownWrapper}>
                    <Text style={styles.dropdownLabel}>Select Year</Text>
                    <Dropdown
                      style={[
                        styles.dropdown,
                        isYearFocus && { borderColor: COLORS.primary },
                      ]}
                      placeholderStyle={styles.placeholderStyle}
                      selectedTextStyle={styles.selectedTextStyle}
                      iconStyle={styles.iconStyle}
                      data={years}
                      search
                      maxHeight={300}
                      labelField="label"
                      valueField="value"
                      placeholder={
                        loadingYears ? 'Loading years...' : 'Select year'
                      }
                      searchPlaceholder="Search years..."
                      value={selectedYear}
                      onFocus={() => setIsYearFocus(true)}
                      onBlur={() => setIsYearFocus(false)}
                      onChange={handleYearChange}
                      renderLeftIcon={() => (
                        <Icon
                          style={styles.icon}
                          color={isYearFocus ? COLORS.primary : COLORS.gray}
                          name="calendar"
                          size={20}
                        />
                      )}
                      renderItem={item =>
                        renderItem(item, item.value === selectedYear?.value)
                      }
                    />
                  </View>
                )}

                {/* Selected Info */}
                {isFormComplete && (
                  <View style={styles.selectedInfo}>
                    <Icon
                      name="check-circle"
                      size={20}
                      color={COLORS.success}
                    />
                    <View style={styles.selectedInfoDetails}>
                      <Text style={styles.selectedInfoText}>
                        {selectedCompany.companyName} -{' '}
                        {selectedDivision.divisionName}
                      </Text>
                      <Text style={styles.selectedInfoSubText}>
                        Year: {selectedYear.year} • RegID:{' '}
                        {selectedYear.originalData?.RegID}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Stored Data Indicator */}
                {selectedCompany && selectedDivision && selectedYear && (
                  <View style={styles.storedDataIndicator}>
                    <Icon name="information" size={16} color={COLORS.info} />
                    <Text style={styles.storedDataText}>
                      Showing your previously selected data
                    </Text>
                  </View>
                )}
              </>
            )}
          </View>

          {/* Footer */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[
                styles.button,
                styles.doneButton,
                !isFormComplete && styles.buttonDisabled,
              ]}
              onPress={handleDone}
              disabled={!isFormComplete}
            >
              <Icon name="check" size={20} color={COLORS.white} />
              <Text style={styles.doneButtonText}>
                {selectedCompany && selectedDivision && selectedYear
                  ? 'Update Selection'
                  : 'Confirm Selection'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SIZES.extraLarge,
  },
  modalContainer: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.extraLarge,
    width: Platform.OS === 'ios' ? Math.min(width * 0.9, 400) : '90%',
    maxWidth: 400,
    shadowColor: COLORS.black,
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
    overflow: 'hidden',
    borderWidth: Platform.OS === 'ios' ? 1 : 0,
    borderColor: COLORS.lightGray,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SIZES.extraLarge,
    backgroundColor: COLORS.primary,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  headerIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.black,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  modalTitle: {
    fontSize: SIZES.large * 1.1,
    fontFamily: FONTS.bold,
    color: COLORS.white,
    textAlign: 'center',
    flex: 1,
    marginHorizontal: SIZES.medium,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    padding: SIZES.extraLarge,
    minHeight: 250,
  },
  dropdownWrapper: {
    width: '100%',
    marginBottom: SIZES.large,
  },
  dropdownLabel: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
    marginBottom: SIZES.small,
  },
  dropdown: {
    height: 45,
    borderColor: COLORS.gray,
    borderWidth: 2,
    borderRadius: SIZES.base * 2,
    paddingHorizontal: SIZES.medium,
    backgroundColor: COLORS.white,
  },
  icon: {
    marginRight: SIZES.base,
  },
  item: {
    padding: SIZES.medium,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  textItem: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  placeholderStyle: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
  },
  selectedTextStyle: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  iconStyle: {
    width: 20,
    height: 20,
  },
  selectedInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.success + '15',
    padding: SIZES.medium,
    borderRadius: SIZES.base,
    marginTop: SIZES.small,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.success,
  },
  selectedInfoDetails: {
    flex: 1,
    marginLeft: SIZES.small,
  },
  selectedInfoText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.medium,
    color: COLORS.success,
    marginBottom: 2,
  },
  selectedInfoSubText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
  },
  storedDataIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.info + '15',
    padding: SIZES.small,
    borderRadius: SIZES.base,
    marginTop: SIZES.small,
    justifyContent: 'center',
  },
  storedDataText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
    color: COLORS.info,
    marginLeft: SIZES.base / 2,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: SIZES.extraLarge,
  },
  loadingText: {
    marginTop: SIZES.medium,
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
  },
  modalFooter: {
    padding: SIZES.extraLarge,
    borderTopWidth: 1,
    borderTopColor: COLORS.lightGray,
    backgroundColor: COLORS.lightBackground,
  },
  button: {
    paddingVertical: SIZES.small + 2,
    paddingHorizontal: SIZES.medium,
    borderRadius: SIZES.base * 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowColor: COLORS.black,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 4,
  },
  doneButton: {
    backgroundColor: COLORS.primary,
  },
  buttonDisabled: {
    backgroundColor: COLORS.gray,
    opacity: 0.6,
  },
  doneButtonText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
    marginLeft: SIZES.small,
  },
});

export default CompanySelectionPopup;
