import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  TextInput,
  PermissionsAndroid,
  Platform,
  Alert,
  Vibration,
  Modal,
  Keyboard,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import {
  Camera,
  useCameraDevice,
  useCodeScanner,
} from 'react-native-vision-camera';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SCANNER_WIDTH = SCREEN_WIDTH * 0.85;
const SCANNER_FRAME_HEIGHT = 140;
const CAMERA_HEIGHT = 180;

const BarcodeScannerNew = ({ onBarcodeScanned, onClose, isVisible = true }) => {
  const [hasPermission, setHasPermission] = useState(null);
  const [torchOn, setTorchOn] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualBarcode, setManualBarcode] = useState('');
  const [isCheckingPermission, setIsCheckingPermission] = useState(true);
  const isProcessingScanRef = useRef(false);
  const lastScannedTimeRef = useRef(0);
  const cameraRef = useRef(null);
  const isSubmittingRef = useRef(false);

  const device = useCameraDevice('back');

  useEffect(() => {
    if (isVisible) {
      requestCameraPermission();
    }
  }, [isVisible]);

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
          await Camera.requestCameraPermission();
          setHasPermission(true);
        } else {
          setHasPermission(false);
        }
      } else {
        await Camera.requestCameraPermission();
        setHasPermission(true);
      }
    } catch (error) {
      console.error('Permission error:', error);
      setHasPermission(false);
    } finally {
      setIsCheckingPermission(false);
    }
  };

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
      if (isProcessingScanRef.current) return;

      const scannedData = codes[0]?.value;
      if (!scannedData) return;

      const now = Date.now();
      if (now - lastScannedTimeRef.current < 500) return;

      lastScannedTimeRef.current = now;
      isProcessingScanRef.current = true;
      Vibration.vibrate(100);

      onBarcodeScanned(scannedData);

      setTimeout(() => {
        isProcessingScanRef.current = false;
      }, 300);
    },
  });

  const handleManualInput = useCallback(() => {
    setShowManualInput(true);
  }, []);

  const closeManualInput = useCallback(() => {
    Keyboard.dismiss();
    setTimeout(() => {
      setShowManualInput(false);
      setManualBarcode('');
    }, 100);
  }, []);

  const submitManualBarcode = useCallback(() => {
    if (isSubmittingRef.current) return;

    const barcode = manualBarcode?.trim();
    if (!barcode) {
      Alert.alert('Error', 'Please enter a valid barcode');
      return;
    }

    isSubmittingRef.current = true;

    // Step 1: Dismiss keyboard first
    Keyboard.dismiss();

    // Step 2: Wait for keyboard to dismiss, then close modal
    setTimeout(() => {
      setShowManualInput(false);
      setManualBarcode('');

      // Step 3: Wait for modal to close, then fire callback
      setTimeout(() => {
        onBarcodeScanned(barcode);
        isSubmittingRef.current = false;
      }, 150);
    }, 100);
  }, [manualBarcode, onBarcodeScanned]);

  // Single return — Modal is always mounted so it works from every camera state
  return (
    <>
      {/* ── Camera content (conditional) ── */}
      {isCheckingPermission ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Checking camera permissions...</Text>
        </View>
      ) : !hasPermission || !device ? (
        <View style={styles.errorContainer}>
          <Icon name="camera-off" size={48} color={COLORS.gray} />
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
      ) : isVisible ? (
        <View style={styles.container}>
          {/* Scanner Header with controls inline */}
          <View style={styles.scannerHeader}>
            <Text style={styles.scannerTitle}>Scan Barcode/QR Code</Text>
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.headerButton}
                onPress={() => setTorchOn(!torchOn)}
              >
                <Icon
                  name={torchOn ? 'flashlight' : 'flashlight-off'}
                  size={20}
                  color={COLORS.white}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerButton}
                onPress={handleManualInput}
              >
                <Icon name="keyboard" size={20} color={COLORS.white} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerButton}
                onPress={onClose}
              >
                <Icon name="close" size={22} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Camera View */}
          <View style={styles.cameraContainer}>
            <Camera
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              device={device}
              isActive={true}
              codeScanner={codeScanner}
              torch={torchOn ? 'on' : 'off'}
            />

            {/* Overlay with scanner frame */}
            <View style={styles.overlay}>
              <View
                style={[
                  styles.scannerFrame,
                  { width: SCANNER_WIDTH, height: SCANNER_FRAME_HEIGHT },
                ]}
              >
                <View style={[styles.corner, styles.topLeft]} />
                <View style={[styles.corner, styles.topRight]} />
                <View style={[styles.corner, styles.bottomLeft]} />
                <View style={[styles.corner, styles.bottomRight]} />
              </View>
              <Text style={styles.scanInstruction}>
                Position barcode inside the frame
              </Text>
            </View>
          </View>
        </View>
      ) : null}

      {/* ── Manual Input Modal — always mounted, works from every camera state ── */}
      <Modal
        visible={showManualInput}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeManualInput}
      >
        <TouchableOpacity
          style={styles.manualInputOverlay}
          activeOpacity={1}
          onPress={closeManualInput}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={styles.manualInputContainer}
            onPress={() => {}}
          >
            <View style={styles.manualInputHeader}>
              <Text style={styles.manualInputTitle}>Enter Barcode Manually</Text>
              <TouchableOpacity onPress={closeManualInput}>
                <Icon name="close" size={24} color={COLORS.darkGray} />
              </TouchableOpacity>
            </View>

            <Text style={styles.manualInputSubtitle}>
              Type the barcode number:
            </Text>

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

            <View style={styles.manualInputButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={closeManualInput}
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
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000',
    borderRadius: SIZES.base,
    overflow: 'hidden',
    marginTop: 2,
    marginBottom: 2,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  scannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: SIZES.medium,
    paddingVertical: 6,
  },
  scannerTitle: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerButton: {
    padding: 6,
    borderRadius: 4,
  },
  cameraContainer: {
    height: CAMERA_HEIGHT,
    position: 'relative',
    overflow: 'hidden',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  scannerFrame: {
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    backgroundColor: 'rgba(0, 255, 0, 0.08)',
    borderRadius: SIZES.base,
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: COLORS.primary,
  },
  topLeft: {
    top: -1,
    left: -1,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: SIZES.base,
  },
  topRight: {
    top: -1,
    right: -1,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: SIZES.base,
  },
  bottomLeft: {
    bottom: -1,
    left: -1,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: SIZES.base,
  },
  bottomRight: {
    bottom: -1,
    right: -1,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: SIZES.base,
  },
  scanInstruction: {
    color: COLORS.white,
    fontSize: 12,
    fontFamily: FONTS.medium,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: SIZES.small,
    paddingVertical: 4,
    borderRadius: 4,
    marginTop: 8,
    textAlign: 'center',
  },
  loadingContainer: {
    height: CAMERA_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.lightGray,
    borderRadius: SIZES.base,
  },
  loadingText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
    marginTop: SIZES.medium,
  },
  errorContainer: {
    height: CAMERA_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.lightGray,
    borderRadius: SIZES.base,
    padding: SIZES.medium,
  },
  errorText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
    marginTop: SIZES.medium,
    textAlign: 'center',
  },
  permissionButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SIZES.medium,
    paddingVertical: SIZES.small,
    borderRadius: SIZES.base,
    marginTop: SIZES.medium,
  },
  permissionButtonText: {
    color: COLORS.white,
    fontSize: SIZES.medium,
    fontFamily: FONTS.medium,
  },
  manualButton: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: SIZES.medium,
    paddingVertical: SIZES.small,
    borderRadius: SIZES.base,
    marginTop: SIZES.medium,
  },
  manualButtonText: {
    color: COLORS.white,
    fontSize: SIZES.medium,
    fontFamily: FONTS.medium,
  },
  manualInputOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 120,
    paddingHorizontal: SIZES.medium,
  },
  manualInputContainer: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.base,
    padding: SIZES.medium,
    width: '90%',
  },
  manualInputHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.medium,
  },
  manualInputTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
  },
  manualInputSubtitle: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginBottom: SIZES.medium,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: SIZES.base,
    padding: SIZES.medium,
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    marginBottom: SIZES.medium,
  },
  manualInputButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SIZES.small,
  },
  modalButton: {
    paddingHorizontal: SIZES.large,
    paddingVertical: SIZES.small,
    borderRadius: SIZES.base,
    minWidth: 100,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: COLORS.lightGray,
  },
  cancelButtonText: {
    color: COLORS.darkGray,
    fontFamily: FONTS.medium,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
  },
  submitButtonText: {
    color: COLORS.white,
    fontFamily: FONTS.medium,
  },
});

export default BarcodeScannerNew;
