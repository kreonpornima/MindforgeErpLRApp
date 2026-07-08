import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Alert } from 'react-native';
import { RNCamera } from 'react-native-camera';

const SimpleQRScanner = ({ onScan, onClose }) => {
  const [hasPermission, setHasPermission] = useState(null);

  useEffect(() => {
    (async () => {
      const { status } = await RNCamera.requestPermissions();
      setHasPermission(status === 'granted');
    })();
  }, []);

  if (hasPermission === null) {
    return <Text>Requesting camera permission...</Text>;
  }

  if (hasPermission === false) {
    return <Text>No access to camera</Text>;
  }

  return (
    <View style={{ flex: 1 }}>
      <RNCamera
        style={{ flex: 1 }}
        type={RNCamera.Constants.Type.back}
        onBarCodeRead={({ data }) => onScan(data)}
        captureAudio={false}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'transparent',
            flexDirection: 'row',
          }}
        >
          <TouchableOpacity onPress={onClose}>
            <Text style={{ fontSize: 18, margin: 20, color: 'white' }}>
              Close
            </Text>
          </TouchableOpacity>
        </View>
      </RNCamera>
    </View>
  );
};

export default SimpleQRScanner;
