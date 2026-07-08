import React, { useState, useEffect, useCallback } from 'react';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api';
import { useFocusEffect } from '@react-navigation/native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const QRScannerScreen = ({ navigation }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(true);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [isCheckingPermission, setIsCheckingPermission] = useState(true);

  const device = useCameraDevice('back');

  useEffect(() => {
    requestCameraPermission();
  }, []);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        navigation.goBack();
        return true;
      });
      return () => subscription.remove();
    }, [navigation]),
  );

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
        // For iOS, Vision Camera handles permissions automatically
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

  // Function to extract token from QR code URL
  const extractTokenFromURL = url => {
    try {
      const urlObj = new URL(url);
      const token = urlObj.searchParams.get('token');
      return token;
    } catch (error) {
      console.error('Error parsing URL:', error);
      return null;
    }
  };

  // Function to get user ID from AsyncStorage
  const getUserId = async () => {
    try {
      const userId = await AsyncStorage.getItem('user_id');
      return userId;
    } catch (error) {
      console.error('Error getting user ID:', error);
      return null;
    }
  };

  // Function to call the approve API
  const callApproveAPI = async (token, userId) => {
    try {
      const apiUrl = `https://dummy.kreonsolutions.in/getMFAPI.php?case=api/qr_approve.php&token=${token}&tenantid=1&user_id=${userId}`;

      console.log('Calling API:', apiUrl);

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('API call error:', error);
      return { success: false, error: 'Network error occurred' };
    }
  };

  const handleQRScanned = async qrData => {
    if (!isScanning || isLoading || !qrData) return;

    console.log('QR Code Scanned:', qrData);

    // Stop scanning temporarily
    setIsScanning(false);
    setIsLoading(true);

    try {
      // Extract token from QR code URL
      const token = extractTokenFromURL(qrData);

      if (!token) {
        Alert.alert('Error', 'Invalid QR code format. Token not found.');
        setTimeout(() => setIsScanning(true), 2000);
        setIsLoading(false);
        return;
      }

      console.log('Extracted token:', token);

      // Get user ID from AsyncStorage
      const userId = await getUserId();

      console.log('userId=====:', userId);

      if (!userId) {
        Alert.alert('Error', 'User ID not found. Please login again.');
        setTimeout(() => setIsScanning(true), 2000);
        setIsLoading(false);
        return;
      }

      console.log('User ID:', userId);

      // Call approve API
      const result = await callApproveAPI(token, userId);

      if (result.success) {
        toastService.show('QR Code approved successfully!');

        // Navigate back after successful approval
        setTimeout(() => {
          navigation.goBack();
        }, 1500);
      } else {
        const errorMessage = result.error || 'Failed to approve QR code';
        toastService.show(errorMessage);

        // Resume scanning after error
        setTimeout(() => setIsScanning(true), 2000);
      }
    } catch (error) {
      console.error('QR Processing Error:', error);
      toastService.show('An unexpected error occurred');
      // Resume scanning after error
      setTimeout(() => setIsScanning(true), 2000);
    } finally {
      setIsLoading(false);
    }
  };

  const codeScanner = useCodeScanner({
    codeTypes: ['qr'],
    onCodeScanned: codes => {
      if (!isScanning || isLoading) return;

      console.log('qrdata=====', codes);
      const qrData = codes[0]?.value;
      if (qrData) {
        handleQRScanned(qrData);
      }
    },
  });

  const goBack = () => {
    navigation.goBack();
  };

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

      {/* Camera View */}
      <View style={styles.cameraContainer}>
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={isScanning && !isLoading}
          codeScanner={codeScanner}
          audio={false}
        />

        {/* Overlay */}
        <View style={styles.overlay}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.iconButton} onPress={goBack}>
              <Icon name="arrow-left" size={24} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.title}>Scan QR Code</Text>
            <View style={styles.iconButton} />
          </View>

          {/* Scanner Frame Area */}
          <View style={styles.scannerArea}>
            <View style={styles.scannerFrame}>
              {/* Corner Borders */}
              <View style={[styles.corner, styles.cornerTopLeft]} />
              <View style={[styles.corner, styles.cornerTopRight]} />
              <View style={[styles.corner, styles.cornerBottomLeft]} />
              <View style={[styles.corner, styles.cornerBottomRight]} />
            </View>

            <Text style={styles.scanText}>Align QR code within the frame</Text>
          </View>

          {/* Loading Overlay */}
          {isLoading && (
            <View style={styles.loadingOverlay}>
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={styles.loadingText}>Processing QR Code...</Text>
              </View>
            </View>
          )}

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Point your camera at a QR code to scan automatically
            </Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
};

// ... (styles remain the same)

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  cameraContainer: {
    flex: 1,
    position: 'relative',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    padding: 40,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 50 : 30,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  iconButton: {
    padding: 10,
    width: 44,
    alignItems: 'center',
  },
  title: {
    color: '#FFF',
    fontSize: 18,
    fontFamily: FONTS.bold,
  },
  scannerArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  scannerFrame: {
    width: SCREEN_WIDTH * 0.7,
    height: SCREEN_WIDTH * 0.7,
    borderWidth: 2,
    borderColor: '#FFF',
    backgroundColor: 'transparent',
    position: 'relative',
    marginBottom: 30,
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: COLORS.primary,
  },
  cornerTopLeft: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 10,
  },
  cornerTopRight: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 10,
  },
  cornerBottomLeft: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 10,
  },
  cornerBottomRight: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 10,
  },
  scanText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: FONTS.regular,
    textAlign: 'center',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingBox: {
    backgroundColor: '#FFF',
    padding: 30,
    borderRadius: 15,
    alignItems: 'center',
    minWidth: 200,
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  footer: {
    padding: 30,
    alignItems: 'center',
  },
  footerText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    fontFamily: FONTS.regular,
    textAlign: 'center',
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

export default QRScannerScreen;
