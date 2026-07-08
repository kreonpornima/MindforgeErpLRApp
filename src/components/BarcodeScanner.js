import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Modal,
  TextInput,
  PermissionsAndroid,
  Platform,
  Alert,
  Vibration,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import {
  Camera,
  useCameraDevice,
  useFrameProcessor,
  useCodeScanner,
} from 'react-native-vision-camera';

const BarcodeScanner = ({ onBarcodeScanned, onClose }) => {
  const [hasPermission, setHasPermission] = useState(null);
  const [isScanning, setIsScanning] = useState(true);
  const [torchOn, setTorchOn] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualBarcode, setManualBarcode] = useState('');
  const [isCheckingPermission, setIsCheckingPermission] = useState(true);
  const [isAutoScanning, setIsAutoScanning] = useState(true); // Auto-capture mode (always on)
  const [lastScannedTime, setLastScannedTime] = useState(0);
  const cameraRef = useRef(null);

  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } =
    Dimensions.get('window');
  const SCANNER_HEIGHT = SCREEN_HEIGHT * 0.5; // Half screen height
  const SCANNER_WIDTH = SCREEN_WIDTH * 0.9; // Full width with some padding

  const device = useCameraDevice('back');

  useEffect(() => {
    requestCameraPermission();
  }, []);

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
          const cameraPermission = await Camera.requestCameraPermission();
          setHasPermission(true);
        } else {
          setHasPermission(false);
        }
      } else {
        const cameraPermission = await Camera.requestCameraPermission();
        setHasPermission(true);
      }
    } catch (error) {
      console.error('Permission error:', error);
      setHasPermission(false);
    } finally {
      setIsCheckingPermission(false);
    }
  };

  // Auto-capture function
  const autoCaptureBarcode = useCallback(() => {
    // Prevent multiple scans within 2 seconds
    const now = Date.now();
    if (now - lastScannedTime < 2000) {
      return;
    }

    setLastScannedTime(now);
    Vibration.vibrate(100); // Provide haptic feedback

    // For now, we'll use manual entry or actual barcode scanning
    // You can implement actual barcode detection here
    // For demo purposes, we'll ask user to enter manually
    //setShowManualInput(true);

    // If you have actual barcode detection, you would call:
    onBarcodeScanned(detectedBarcode);
    // and continue scanning

    // Continue auto-scanning after delay
    setTimeout(() => setIsScanning(true), 1000);
  }, [lastScannedTime]);

  const codeScanner = useCodeScanner({
    codeTypes: [
      'qr',
      'ean-13',
      'ean-8',
      'upc-a',
      'upc-e',
      'code-128',
      'code-39',
      'code-93',
      'codabar',
      'itf',
    ],
    onCodeScanned: codes => {
      if (!isScanning) return;

      console.log('qrdata=====', codes);
      const qrData = codes[0]?.value;
      if (qrData) {
        onBarcodeScanned(qrData);
      }
    },
  });

  const handleManualInput = () => {
    setShowManualInput(true);
  };

  const submitManualBarcode = () => {
    if (manualBarcode && manualBarcode.trim()) {
      const barcode = manualBarcode.trim();
      onBarcodeScanned(barcode);
      setShowManualInput(false);
      setManualBarcode('');
      // Alert.alert('Success', `Barcode "${barcode}" added successfully`, [
      //   {
      //     text: 'OK',
      //     onPress: () => setIsScanning(true),
      //   },
      // ]);
      setIsScanning(true);
    } else {
      Alert.alert('Error', 'Please enter a valid barcode');
    }
  };

  const renderManualInputModal = () => (
    <Modal
      visible={showManualInput}
      transparent
      animationType="slide"
      onRequestClose={() => {
        setShowManualInput(false);
        setManualBarcode('');
        setIsScanning(true);
      }}
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Enter Barcode Manually</Text>
            <TouchableOpacity
              onPress={() => {
                setShowManualInput(false);
                setManualBarcode('');
                setIsScanning(true);
              }}
            >
              <Icon name="close" size={24} color={COLORS.dark} />
            </TouchableOpacity>
          </View>

          <Text style={styles.modalSubtitle}>Type the barcode number:</Text>

          <TextInput
            style={styles.input}
            value={manualBarcode}
            onChangeText={setManualBarcode}
            placeholder="Enter barcode number"
            keyboardType="numeric"
            autoFocus
            maxLength={20}
            onSubmitEditing={submitManualBarcode}
          />

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={[styles.modalButton, styles.cancelButton]}
              onPress={() => {
                setShowManualInput(false);
                setManualBarcode('');
                setIsScanning(true);
              }}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalButton, styles.submitButton]}
              onPress={submitManualBarcode}
            >
              <Text style={styles.submitButtonText}>Add Barcode</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // Show loading state while checking permission
  if (isCheckingPermission) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Barcode Scanner</Text>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Icon name="close" size={28} color={COLORS.white} />
          </TouchableOpacity>
        </View>
        <View style={styles.errorContainer}>
          <ActivityIndicator size="large" color={COLORS.white} />
          <Text style={styles.errorText}>Checking camera permissions...</Text>
        </View>
      </View>
    );
  }

  // Show permission error or camera unavailable
  if (!hasPermission || !device) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Barcode Scanner</Text>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Icon name="close" size={28} color={COLORS.white} />
          </TouchableOpacity>
        </View>
        <View style={styles.errorContainer}>
          <Icon name="camera-off" size={60} color={COLORS.gray} />
          <Text style={styles.errorText}>
            {!hasPermission
              ? 'Camera permission required. Please grant permission in settings.'
              : 'Camera not available'}
          </Text>

          {!hasPermission && (
            <TouchableOpacity
              style={styles.permissionButton}
              onPress={requestCameraPermission}
            >
              <Text style={styles.permissionButtonText}>
                Request Permission Again
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.manualButton}
            onPress={handleManualInput}
          >
            <Text style={styles.manualButtonText}>Enter Barcode Manually</Text>
          </TouchableOpacity>
        </View>
        {renderManualInputModal()}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header with close button on right */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Barcode Scanner</Text>
        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
          <Icon name="close" size={28} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={isScanning}
        codeScanner={codeScanner}
        torch={torchOn ? 'on' : 'off'}
      />

      <View style={styles.overlay}>
        {/* Full-width scanner frame */}
        <View
          style={[
            styles.scannerFrame,
            {
              width: SCANNER_WIDTH,
              height: SCANNER_HEIGHT,
            },
          ]}
        >
          {/* Animated scanning line for visual feedback */}
          {isAutoScanning && <View style={styles.scanningLine} />}
        </View>

        <View style={styles.instructionContainer}>
          <Text style={styles.instructionText}>
            Position barcode in frame. Auto-scanning is active.
          </Text>

          <View style={styles.autoScanStatus}>
            <View
              style={[
                styles.statusIndicator,
                { backgroundColor: isAutoScanning ? '#34C759' : '#FF3B30' },
              ]}
            />
            <Text style={styles.statusText}>
              Auto-scan: {isAutoScanning ? 'ON' : 'OFF'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.controls}>
        <TouchableOpacity
          style={styles.manualEntryButton}
          onPress={handleManualInput}
        >
          <Icon name="keyboard" size={20} color={COLORS.white} />
          <Text style={styles.buttonText}>Manual Entry</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.torchButtonBottom}
          onPress={() => setTorchOn(!torchOn)}
        >
          <Icon
            name={torchOn ? 'flashlight' : 'flashlight-off'}
            size={24}
            color={COLORS.white}
          />
          <Text style={styles.buttonText}>
            {torchOn ? 'Torch On' : 'Torch Off'}
          </Text>
        </TouchableOpacity>
      </View>

      {renderManualInputModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeButton: {
    padding: 8,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerFrame: {
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: 'rgba(0, 255, 0, 0.1)',
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  scanningLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#34C759',
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 5,
  },
  instructionContainer: {
    marginTop: 30,
    alignItems: 'center',
  },
  instructionText: {
    color: '#fff',
    fontSize: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 10,
    borderRadius: 8,
    textAlign: 'center',
    marginBottom: 10,
  },
  autoScanStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  statusIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  statusText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  controls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
  },
  manualEntryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#666',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 8,
    gap: 8,
  },
  torchButtonBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 8,
    gap: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#000',
  },
  errorText: {
    color: '#fff',
    fontSize: 18,
    marginTop: 20,
    textAlign: 'center',
  },
  permissionButton: {
    backgroundColor: '#34C759',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 8,
    marginTop: 30,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  manualButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 8,
    marginTop: 20,
  },
  manualButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  // Modal styles for manual input
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  modalSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 15,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 80,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f0f0f0',
  },
  cancelButtonText: {
    color: '#666',
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#007AFF',
  },
  submitButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
});

export default BarcodeScanner;
