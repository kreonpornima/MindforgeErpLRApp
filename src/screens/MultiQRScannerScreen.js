import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Dimensions,
  StatusBar,
  Platform,
  PermissionsAndroid,
  FlatList,
  Animated,
  ScrollView,
  TextInput,
  BackHandler,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  Camera,
  useCameraDevice,
  useCodeScanner,
} from 'react-native-vision-camera';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import { toastService } from '../services/toastService';
import { SafeAreaView } from 'react-native-safe-area-context';
import { storageService } from '../services/storageService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { API_CONFIG } from '../config/api';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const MultiQRScannerScreen = ({ navigation }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(true);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [isCheckingPermission, setIsCheckingPermission] = useState(true);
  const [scannedItems, setScannedItems] = useState([]);
  const [processingItems, setProcessingItems] = useState(new Set());
  const [tableHeaders, setTableHeaders] = useState([]);
  const [manualBarcode, setManualBarcode] = useState('');
  const [userData, setUserData] = useState(null);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const device = useCameraDevice('back');
  const tableScrollViewRef = useRef(null);

  useEffect(() => {
    loadUserData();
    requestCameraPermission();
  }, []);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        handleBackPress,
      );
      return () => subscription.remove();
    }, []),
  );

  useEffect(() => {
    // Animate the grid when scanning stops
    if (!isScanning) {
      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [isScanning]);

  // Extract headers from scanned items data
  useEffect(() => {
    if (scannedItems.length > 0) {
      // Find first successful item with data
      const firstItem = scannedItems.find(
        item => item.status === 'success' && item.data && item.data.length > 0,
      );
      if (firstItem && firstItem.data[0]) {
        const headers = Object.keys(firstItem.data[0]);
        setTableHeaders(headers);
      }
    }
  }, [scannedItems]);

  const loadUserData = async () => {
    try {
      const data = await storageService.getUserData();
      setUserData(data);
      console.log('User data loaded:', data);
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const handleBackPress = () => {
    console.log('Hardware back pressed - going back to home');
    navigation.goBack();
    return true; // Prevent default back behavior (app close)
  };

  const requestCameraPermission = async () => {
    try {
      setIsCheckingPermission(true);

      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission',
            message: 'This app needs camera access to scan QR codes',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );

        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
          console.log('Camera permission granted');
          setHasCameraPermission(true);
        } else {
          console.log('Camera permission denied');
          setHasCameraPermission(false);
        }
      } else {
        const cameraPermission = await Camera.requestCameraPermission();
        setHasCameraPermission(cameraPermission === 'authorized');
      }
    } catch (error) {
      console.error('Camera permission error:', error);
      setHasCameraPermission(false);
    } finally {
      setIsCheckingPermission(false);
    }
  };

  // Function to get user data from AsyncStorage (using your original method)
  const getUserData = async () => {
    try {
      const userId = await AsyncStorage.getItem('user_id');
      const regId = '98'; // Fixed as per your original code
      console.log('User ID from storage:', userId);
      return { userId, regId };
    } catch (error) {
      console.error('Error getting user data:', error);
      return { userId: null, regId: null };
    }
  };

  // Function to call the barcode API (using your original API call method)
  const callBarcodeAPI = async (barcode, userId, regId) => {
    try {
      // Get company data if available
      const companyData = await storageService.getSelectedCompany();
      let apiUrl = API_CONFIG.BASE_URL`general.php&case=11&RegID=${regId}&user_id=${userId}&barcode=${barcode}`;

      // Add company data if available

      console.log('Calling Barcode API:', apiUrl);

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log('API Response:', result);
      return result;
    } catch (error) {
      console.error('API call error:', error);
      return { success: false, error: 'Network error occurred' };
    }
  };

  const isDuplicateBarcode = barcode => {
    return scannedItems.some(
      item => item.barcode === barcode && item.status === 'success',
    );
  };

  const processBarcode = async barcode => {
    if (!barcode) return;

    // Check for duplicates
    if (isDuplicateBarcode(barcode)) {
      console.log('Duplicate barcode detected:', barcode);
      toastService.show('Barcode already scanned');
      return;
    }

    // Check if already processing
    if (processingItems.has(barcode)) {
      return;
    }

    console.log('Processing Barcode:', barcode);

    // Add to processing set
    setProcessingItems(prev => new Set([...prev, barcode]));

    // Add to scanned items with pending status
    const newItem = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      barcode,
      timestamp: new Date().toLocaleTimeString(),
      status: 'processing',
      data: null,
    };

    setScannedItems(prev => [newItem, ...prev]);

    try {
      // Get user data using original method
      const { userId, regId } = await getUserData();

      if (!userId || !regId) {
        throw new Error('User data not found. Please login again.');
      }

      // Call barcode API using original method
      const result = await callBarcodeAPI(barcode, userId, regId);

      console.log('API Response:', result);

      // Update item status with API response data
      setScannedItems(prev =>
        prev.map(item =>
          item.id === newItem.id
            ? {
                ...item,
                status: result.response === 'true' ? 'success' : 'failed',
                message:
                  result.error === 1 ? 'Success' : result.error || 'Failed',
                data: result.data || null,
              }
            : item,
        ),
      );

      if (result.response === 'true') {
        toastService.show('Barcode processed successfully!');
      } else {
        toastService.show(result.error || 'Failed to process barcode');
      }
    } catch (error) {
      console.error('Barcode Processing Error:', error);

      // Update item status to failed
      setScannedItems(prev =>
        prev.map(item =>
          item.id === newItem.id
            ? {
                ...item,
                status: 'failed',
                message: error.message || 'Processing failed',
                data: null,
              }
            : item,
        ),
      );

      toastService.show(error.message || 'An unexpected error occurred');
    } finally {
      // Remove from processing set
      setProcessingItems(prev => {
        const newSet = new Set(prev);
        newSet.delete(barcode);
        return newSet;
      });
    }
  };

  const handleQRScanned = async barcode => {
    if (!isScanning || isLoading || !barcode) return;
    await processBarcode(barcode);
  };

  const handleManualSubmit = () => {
    if (!manualBarcode.trim()) {
      toastService.show('Please enter a barcode');
      return;
    }
    processBarcode(manualBarcode.trim());

    setManualBarcode('');
  };

  const codeScanner = useCodeScanner({
    codeTypes: ['qr', 'ean-13', 'code-128'],
    onCodeScanned: codes => {
      if (!isScanning || isLoading) return;

      const barcode = codes[0]?.value;
      if (barcode) {
        handleQRScanned(barcode);
      }
    },
  });

  const toggleScanning = () => {
    setIsScanning(!isScanning);
  };

  const clearScannedItems = () => {
    setScannedItems([]);
    setTableHeaders([]);
  };

  const goBack = () => {
    navigation.goBack();
  };

  // Function to calculate column width based on content
  const getColumnWidth = header => {
    const baseWidth = 120;
    const contentLengths = scannedItems
      .filter(item => item.data && item.data.length > 0)
      .map(item => {
        const value = item.data[0][header];
        return value ? value.toString().length : 0;
      });

    const maxContentLength = Math.max(...contentLengths, header.length);
    return Math.max(baseWidth, maxContentLength * 8);
  };

  // Calculate total width for horizontal scrolling
  const getTotalTableWidth = () => {
    return tableHeaders.reduce(
      (total, header) => total + getColumnWidth(header),
      0,
    );
  };

  // Render table header
  const renderTableHeader = () => (
    <View style={[styles.tableHeader, { width: getTotalTableWidth() }]}>
      {tableHeaders.map((header, index) => (
        <View
          key={header}
          style={[
            styles.tableHeaderCell,
            { width: getColumnWidth(header) },
            index === tableHeaders.length - 1 && styles.lastHeaderCell,
          ]}
        >
          <Text style={styles.tableHeaderText}>
            {header.charAt(0).toUpperCase() + header.slice(1)}
          </Text>
        </View>
      ))}
    </View>
  );

  // Render table row
  const renderTableRow = (item, index) => {
    if (!item.data || item.data.length === 0) {
      // Show manual entry in table format even if no data
      return (
        <View
          key={item.id}
          style={[
            styles.tableRow,
            { width: getTotalTableWidth() },
            index % 2 === 0 ? styles.evenRow : styles.oddRow,
          ]}
        >
          <View style={[styles.tableCell, { width: getTotalTableWidth() }]}>
            <View style={styles.manualEntryRow}>
              <Text style={styles.barcodeText}>{item.barcode}</Text>
              <Text style={styles.timeText}>{item.timestamp}</Text>
              <View style={styles.statusContainer}>
                {item.status === 'processing' && (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                )}
                {item.status === 'success' && (
                  <Icon name="check-circle" size={16} color={COLORS.success} />
                )}
                {item.status === 'failed' && (
                  <Icon name="alert-circle" size={16} color={COLORS.error} />
                )}
                <Text
                  style={[
                    styles.statusText,
                    item.status === 'success' && styles.successStatus,
                    item.status === 'failed' && styles.failedStatus,
                    item.status === 'processing' && styles.processingStatus,
                  ]}
                >
                  {item.status}
                </Text>
              </View>
              {item.message && (
                <Text style={styles.messageText}>{item.message}</Text>
              )}
            </View>
          </View>
        </View>
      );
    }

    const rowData = item.data[0];

    return (
      <View
        key={item.id}
        style={[
          styles.tableRow,
          { width: getTotalTableWidth() },
          index % 2 === 0 ? styles.evenRow : styles.oddRow,
        ]}
      >
        {tableHeaders.map((header, cellIndex) => (
          <View
            key={header}
            style={[
              styles.tableCell,
              { width: getColumnWidth(header) },
              cellIndex === tableHeaders.length - 1 && styles.lastCell,
            ]}
          >
            <Text style={styles.tableCellText} numberOfLines={2}>
              {rowData[header] || '-'}
            </Text>
          </View>
        ))}
      </View>
    );
  };

  // Animation for grid position
  const gridTranslateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [SCREEN_HEIGHT * 0.4, 0],
  });

  const successCount = scannedItems.filter(
    item => item.status === 'success',
  ).length;
  const hasTableData = scannedItems.length > 0;

  // Show loading while checking permissions
  if (isCheckingPermission) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.messageText}>Checking camera permissions...</Text>
      </SafeAreaView>
    );
  }

  // Show permission denied message
  if (!hasCameraPermission) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Icon name="camera-off" size={60} color={COLORS.gray} />
        <Text style={styles.messageText}>Camera Permission Required</Text>
        <Text style={styles.subMessageText}>
          Please grant camera permission to scan QR codes
        </Text>
        <TouchableOpacity
          style={styles.button}
          onPress={requestCameraPermission}
        >
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, styles.secondaryButton]}
          onPress={goBack}
        >
          <Text style={[styles.buttonText, styles.secondaryButtonText]}>
            Go Back
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // Show error if no camera device found
  if (device == null) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Icon name="camera-off" size={60} color={COLORS.gray} />
        <Text style={styles.messageText}>Camera Not Available</Text>
        <Text style={styles.subMessageText}>
          No camera device found on your device
        </Text>
        <TouchableOpacity style={styles.button} onPress={goBack}>
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#000" barStyle="light-content" />

      {/* Header with Back Button and Stop/Start Button */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={goBack}>
          <Icon name="arrow-left" size={24} color="#FFF" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Scan Barcode</Text>

        <TouchableOpacity
          style={styles.scanControlButton}
          onPress={toggleScanning}
        >
          <Icon name={isScanning ? 'stop' : 'camera'} size={20} color="#FFF" />
          <Text style={styles.scanControlText}>
            {isScanning ? 'Stop' : 'Start'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Camera View - Half Screen */}
      <View style={styles.cameraContainer}>
        <Camera
          style={styles.camera}
          device={device}
          isActive={isScanning && !isLoading}
          codeScanner={codeScanner}
          audio={false}
        />

        {/* Scanning Overlay */}
        {isScanning && (
          <View style={styles.scanOverlay}>
            <View style={styles.scanFrame}>
              <View style={[styles.corner, styles.cornerTopLeft]} />
              <View style={[styles.corner, styles.cornerTopRight]} />
              <View style={[styles.corner, styles.cornerBottomLeft]} />
              <View style={[styles.corner, styles.cornerBottomRight]} />
            </View>
            <Text style={styles.scanText}>
              Point camera at barcode to scan automatically
            </Text>
          </View>
        )}

        {/* Start Scan Button when stopped */}
        {!isScanning && (
          <View style={styles.startScanContainer}>
            <TouchableOpacity
              style={styles.startScanButton}
              onPress={toggleScanning}
            >
              <Icon name="camera" size={32} color="#FFF" />
              <Text style={styles.startScanText}>Start Scanning</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Manual Entry Section */}
      <View style={styles.manualEntrySection}>
        <Text style={styles.manualEntryText}>Enter barcode manually</Text>
        <View style={styles.manualInputContainer}>
          <TextInput
            style={styles.manualInput}
            value={manualBarcode}
            onChangeText={setManualBarcode}
            placeholder="Enter barcode"
            placeholderTextColor="#999"
            onSubmitEditing={handleManualSubmit}
          />
          <TouchableOpacity
            style={styles.submitButton}
            onPress={handleManualSubmit}
          >
            <Text style={styles.submitButtonText}>Submit</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Total Scanned Count */}
      <View style={styles.totalSection}>
        <Text style={styles.totalText}>Total scanned : {successCount}</Text>
      </View>

      {/* Scanned Items Table */}
      <Animated.View
        style={[
          styles.dataContainer,
          {
            transform: [{ translateY: gridTranslateY }],
          },
        ]}
      >
        <View style={styles.dataHeader}>
          <Text style={styles.dataTitle}>Scanned Items ({successCount})</Text>
          {scannedItems.length > 0 && (
            <TouchableOpacity onPress={clearScannedItems}>
              <Text style={styles.clearText}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>

        {hasTableData ? (
          <View style={styles.tableWrapper}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={true}
              ref={tableScrollViewRef}
            >
              <View>
                {renderTableHeader()}
                <ScrollView
                  style={styles.tableBody}
                  showsVerticalScrollIndicator={true}
                >
                  {scannedItems.map((item, index) =>
                    renderTableRow(item, index),
                  )}
                </ScrollView>
              </View>
            </ScrollView>
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <Icon name="barcode-scan" size={50} color={COLORS.gray} />
            <Text style={styles.emptyText}>No items scanned yet</Text>
            <Text style={styles.emptySubText}>
              Scan barcodes or enter manually to see them here
            </Text>
          </View>
        )}
      </Animated.View>
    </SafeAreaView>
  );
};

// ... (styles remain exactly the same as in the previous code)
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingTop: Platform.OS === 'ios' ? 10 : 20,
    paddingBottom: 15,
    backgroundColor: 'rgba(0,0,0,0.9)',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    height: 80,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
  },
  backButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontFamily: FONTS.medium,
    marginLeft: 5,
  },
  title: {
    color: '#FFF',
    fontSize: 18,
    fontFamily: FONTS.bold,
  },
  scanControlButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  scanControlText: {
    color: '#FFF',
    fontSize: 14,
    fontFamily: FONTS.medium,
    marginLeft: 5,
  },
  cameraContainer: {
    height: SCREEN_HEIGHT * 0.35,
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  scanOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: SCREEN_WIDTH * 0.7,
    height: SCREEN_WIDTH * 0.4,
    borderWidth: 2,
    borderColor: '#FFF',
    backgroundColor: 'transparent',
    position: 'relative',
    marginBottom: 20,
  },
  corner: {
    position: 'absolute',
    width: 25,
    height: 25,
    borderColor: COLORS.primary,
  },
  cornerTopLeft: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 8,
  },
  cornerTopRight: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 8,
  },
  cornerBottomLeft: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 8,
  },
  cornerBottomRight: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 8,
  },
  scanText: {
    color: '#FFF',
    fontSize: 14,
    fontFamily: FONTS.regular,
    textAlign: 'center',
    marginHorizontal: 40,
  },
  startScanContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  startScanButton: {
    alignItems: 'center',
    padding: 20,
  },
  startScanText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: FONTS.bold,
    marginTop: 10,
  },
  manualEntrySection: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#1a1a1a',
  },
  manualEntryText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: FONTS.regular,
    marginBottom: 10,
  },
  manualInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  manualInput: {
    flex: 1,
    backgroundColor: '#FFF',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 16,
    fontFamily: FONTS.regular,
    marginRight: 10,
    color: '#000',
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 80,
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontFamily: FONTS.bold,
  },
  totalSection: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#2a2a2a',
  },
  totalText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: FONTS.bold,
    textAlign: 'center',
  },
  dataContainer: {
    flex: 1,
    backgroundColor: '#FFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: -20,
    overflow: 'hidden',
  },
  dataHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
    backgroundColor: '#f8f9fa',
  },
  dataTitle: {
    fontSize: 16,
    fontFamily: FONTS.bold,
    color: COLORS.dark,
  },
  clearText: {
    fontSize: 14,
    fontFamily: FONTS.medium,
    color: COLORS.primary,
  },
  tableWrapper: {
    flex: 1,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  tableHeaderCell: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRightWidth: 1,
    borderRightColor: '#FFF',
    justifyContent: 'center',
    minHeight: 50,
  },
  lastHeaderCell: {
    borderRightWidth: 0,
  },
  tableHeaderText: {
    color: '#FFF',
    fontSize: 12,
    fontFamily: FONTS.bold,
    textAlign: 'center',
  },
  tableBody: {
    flex: 1,
  },
  tableRow: {
    flexDirection: 'row',
    minHeight: 60,
  },
  evenRow: {
    backgroundColor: '#f8f9fa',
  },
  oddRow: {
    backgroundColor: '#FFF',
  },
  tableCell: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRightWidth: 1,
    borderRightColor: '#e0e0e0',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    justifyContent: 'center',
    minHeight: 60,
  },
  lastCell: {
    borderRightWidth: 0,
  },
  tableCellText: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.dark,
    textAlign: 'center',
  },
  manualEntryRow: {
    flex: 1,
    padding: 5,
  },
  barcodeText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.dark,
    marginBottom: 2,
  },
  timeText: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginBottom: 2,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  statusText: {
    fontSize: 11,
    fontFamily: FONTS.medium,
    marginLeft: 4,
  },
  successStatus: {
    color: COLORS.success,
  },
  failedStatus: {
    color: COLORS.error,
  },
  processingStatus: {
    color: COLORS.primary,
  },
  messageText: {
    fontSize: 10,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
    fontStyle: 'italic',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
    marginTop: 10,
  },
  emptySubText: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginTop: 5,
    textAlign: 'center',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    padding: 40,
  },
  messageText: {
    color: '#FFF',
    fontSize: 18,
    fontFamily: FONTS.bold,
    textAlign: 'center',
    marginTop: 20,
    marginBottom: 10,
  },
  subMessageText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    fontFamily: FONTS.regular,
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 20,
  },
  button: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 10,
    marginBottom: 15,
    minWidth: 150,
    alignItems: 'center',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  buttonText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: FONTS.bold,
  },
  secondaryButtonText: {
    color: COLORS.primary,
  },
});

export default MultiQRScannerScreen;
