import React from 'react';
import { View, Text, StyleSheet, Animated, Easing, Image } from 'react-native';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import { globalStyles } from '../styles/themes';

const SplashScreen = () => {
  const blinkValue = new Animated.Value(0);

  React.useEffect(() => {
    // Blinking animation
    Animated.sequence([
      Animated.timing(blinkValue, {
        toValue: 1,
        duration: 500,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
      Animated.timing(blinkValue, {
        toValue: 0,
        duration: 500,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
      Animated.timing(blinkValue, {
        toValue: 1,
        duration: 500,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const opacity = blinkValue;

  return (
    <View style={styles.container}>
      <View style={styles.logo}>
        {/* Replace with your actual image path */}
        <Image
          source={require('../assets/images/logo_1.jpeg')}
          style={styles.logoImage}
          resizeMode="contain"
        />
      </View>

      <Text style={styles.title}>MindForge ERP</Text>

      <Text style={styles.subtitle}>Welcome to your new journey</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
  },
  logoContainer: {
    marginBottom: SIZES.extraLarge,
  },
  logo: {
    width: 150,
    height: 109,
    //borderRadius: 60,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    ...globalStyles.shadow,
  },
  logoImage: {
    width: 150, // Adjust based on your image
    height: 109, // Adjust based on your image
  },
  title: {
    fontSize: SIZES.extraLarge * 1.5,
    fontFamily: FONTS.bold,
    color: COLORS.white,
    marginBottom: SIZES.base,
  },
  subtitle: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.white,
    opacity: 0.8,
  },
});

export default SplashScreen;
