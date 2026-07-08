import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  Easing,
  Dimensions,
  Image,
  StatusBar,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import { authService } from '../services/authService';
import { toastService } from '../services/toastService';
import { API_CONFIG } from '../config/api';
import { globalStyles } from '../styles/themes';
import { networkService } from '../services/networkService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const LoginScreen = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [credential, setCredential] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [loginType, setLoginType] = useState(API_CONFIG.LOGIN_TYPES.PASSWORD);
  const [inputLabel, setInputLabel] = useState('Enter Password');
  const [showPassword, setShowPassword] = useState(false);

  const expandAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const passwordInputRef = useRef(null);
  const usernameFocusAnim = useRef(new Animated.Value(0)).current;
  const passwordFocusAnim = useRef(new Animated.Value(0)).current;

  const [isUsernameFocused, setIsUsernameFocused] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);

  useEffect(() => {
    Animated.timing(usernameFocusAnim, {
      toValue: isUsernameFocused ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [isUsernameFocused]);

  useEffect(() => {
    Animated.timing(passwordFocusAnim, {
      toValue: isPasswordFocused ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [isPasswordFocused]);

  const animateExpand = () => {
    Animated.parallel([
      Animated.timing(expandAnim, {
        toValue: 1,
        duration: 400,
        easing: Easing.out(Easing.back(1.1)),
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 350,
        delay: 100,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start(() => {
      passwordInputRef.current?.focus();
    });
  };

  const animateCollapse = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(expandAnim, {
        toValue: 0,
        duration: 300,
        easing: Easing.in(Easing.ease),
        useNativeDriver: false,
      }),
    ]).start(() => {
      setStep(1);
      setCredential('');
      setShowPassword(false);
    });
  };

  const handleCheckUser = async () => {
    if (!username.trim()) {
      Alert.alert('Error', 'Please enter username or mobile number');
      return;
    }

    try {
      await networkService.ensureConnection();
    } catch (error) {
      Alert.alert('Network Error', error.message);
      return;
    }

    setIsLoading(true);

    try {
      const result = await authService.checkUserExists(username);

      if (result.success) {
        if (result.message) {
          toastService.show(result.message);
        }
        // Temp: Telegram is down → case 1 returns the OTP directly. Show it
        // persistently so the user can read and enter it.
        if (result.otp) {
          Alert.alert('OTP (Telegram unavailable)', `Your OTP is: ${result.otp}`);
        }
        setLoginType(result.type);
        setInputLabel(result.label);
        setStep(2);
        animateExpand();
      } else {
        Alert.alert('Error', result.error || 'User not found');
      }
    } catch (error) {
      console.error('Check user error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!credential.trim()) {
      Alert.alert('Error', `Please enter ${inputLabel.toLowerCase()}`);
      return;
    }

    setIsLoading(true);

    try {
      const result = await authService.login(username, credential, loginType);

      if (result.success) {
        if (result.message) {
          toastService.show(result.message);
        }
        navigation.replace('Home');
      } else {
        Alert.alert('Login Failed', result.error || 'Invalid credentials');
      }
    } catch (error) {
      console.error('Login error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    animateCollapse();
  };

  const usernameBorderColor = usernameFocusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#E5E7EB', COLORS.primary],
  });

  const passwordBorderColor = passwordFocusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#E5E7EB', COLORS.primary],
  });

  const step2Height = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 220],
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      {/* Top curved background */}
      <View style={styles.topSection}>
        <View style={styles.topBg} />
        <View style={styles.headerContent}>
          {step === 2 && (
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              disabled={isLoading}
            >
              <Icon name="arrow-left" size={22} color={COLORS.white} />
            </TouchableOpacity>
          )}
          <View style={styles.logoWrapper}>
            <View style={styles.logoCircle}>
              <Image
                source={require('../assets/images/logo_1.jpeg')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
          </View>
          <Text style={styles.appTitle}>MindForge ERP</Text>
          <Text style={styles.appSubtitle}>
            {step === 1
              ? 'Sign in to your account'
              : `Welcome back, ${username}`}
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.bottomSection}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {step === 1 ? 'Welcome Back!' : 'Almost there!'}
            </Text>
            <Text style={styles.cardSubtitle}>
              {step === 1
                ? 'Enter your username to get started'
                : 'Enter your credentials to sign in'}
            </Text>

            {/* Username Input */}
            <Text style={styles.inputLabel}>Username</Text>
            <Animated.View
              style={[
                styles.inputContainer,
                { borderColor: usernameBorderColor },
                isUsernameFocused && styles.inputContainerFocused,
              ]}
            >
              <View style={styles.inputIconWrapper}>
                <Icon
                  name="account-outline"
                  size={20}
                  color={isUsernameFocused ? COLORS.primary : COLORS.gray}
                />
              </View>
              <TextInput
                style={styles.textInput}
                placeholder="Username or Mobile Number"
                placeholderTextColor="#9CA3AF"
                value={username}
                onChangeText={setUsername}
                keyboardType="default"
                autoCapitalize="none"
                autoComplete="username"
                editable={!isLoading && step === 1}
                returnKeyType="next"
                onSubmitEditing={step === 1 ? handleCheckUser : undefined}
                onFocus={() => setIsUsernameFocused(true)}
                onBlur={() => setIsUsernameFocused(false)}
              />
              {step === 2 && (
                <TouchableOpacity onPress={handleBack} disabled={isLoading}>
                  <Icon name="pencil-outline" size={18} color={COLORS.primary} />
                </TouchableOpacity>
              )}
            </Animated.View>

            {/* Continue Button - only visible in step 1 */}
            {step === 1 && (
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  (!username.trim() || isLoading) && styles.buttonDisabled,
                ]}
                onPress={handleCheckUser}
                disabled={!username.trim() || isLoading}
                activeOpacity={0.8}
              >
                {isLoading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color={COLORS.white} />
                    <Text style={styles.buttonText}>Checking...</Text>
                  </View>
                ) : (
                  <View style={styles.buttonInner}>
                    <Text style={styles.buttonText}>Continue</Text>
                    <Icon name="arrow-right" size={20} color={COLORS.white} />
                  </View>
                )}
              </TouchableOpacity>
            )}

            {/* Step 2 - Password/OTP - animated reveal */}
            <Animated.View
              style={[
                styles.step2Wrapper,
                {
                  maxHeight: step2Height,
                  opacity: fadeAnim,
                },
              ]}
            >
              <View style={styles.divider} />

              <Text style={styles.inputLabel}>{inputLabel}</Text>
              <Animated.View
                style={[
                  styles.inputContainer,
                  { borderColor: passwordBorderColor },
                  isPasswordFocused && styles.inputContainerFocused,
                ]}
              >
                <View style={styles.inputIconWrapper}>
                  <Icon
                    name={
                      loginType === API_CONFIG.LOGIN_TYPES.TELEGRAM_OTP
                        ? 'message-text-outline'
                        : 'lock-outline'
                    }
                    size={20}
                    color={isPasswordFocused ? COLORS.primary : COLORS.gray}
                  />
                </View>
                <TextInput
                  ref={passwordInputRef}
                  style={styles.textInput}
                  placeholder={inputLabel}
                  placeholderTextColor="#9CA3AF"
                  value={credential}
                  onChangeText={setCredential}
                  secureTextEntry={
                    loginType === API_CONFIG.LOGIN_TYPES.PASSWORD && !showPassword
                  }
                  keyboardType={
                    loginType === API_CONFIG.LOGIN_TYPES.TELEGRAM_OTP
                      ? 'number-pad'
                      : 'default'
                  }
                  autoCapitalize="none"
                  editable={!isLoading}
                  returnKeyType="go"
                  onSubmitEditing={handleLogin}
                  onFocus={() => setIsPasswordFocused(true)}
                  onBlur={() => setIsPasswordFocused(false)}
                />
                {loginType === API_CONFIG.LOGIN_TYPES.PASSWORD && (
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Icon
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={COLORS.gray}
                    />
                  </TouchableOpacity>
                )}
              </Animated.View>

              {/* Sign In Button */}
              <TouchableOpacity
                style={[
                  styles.signInButton,
                  (!credential.trim() || isLoading) && styles.buttonDisabled,
                ]}
                onPress={handleLogin}
                disabled={!credential.trim() || isLoading}
                activeOpacity={0.8}
              >
                {isLoading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color={COLORS.white} />
                    <Text style={styles.buttonText}>Signing In...</Text>
                  </View>
                ) : (
                  <View style={styles.buttonInner}>
                    <Icon name="login" size={20} color={COLORS.white} />
                    <Text style={styles.buttonText}>Sign In</Text>
                  </View>
                )}
              </TouchableOpacity>
            </Animated.View>

            {/* Forgot Password */}
            {step === 2 && loginType === API_CONFIG.LOGIN_TYPES.PASSWORD && (
              <Animated.View style={{ opacity: fadeAnim }}>
                <TouchableOpacity
                  style={styles.forgotPassword}
                  disabled={isLoading}
                >
                  <Text style={styles.forgotPasswordText}>
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              </Animated.View>
            )}
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <View style={styles.secureRow}>
              <Icon name="shield-check-outline" size={14} color={COLORS.gray} />
              <Text style={styles.footerText}>
                Secured with end-to-end encryption
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F0FF',
  },
  topSection: {
    position: 'relative',
  },
  topBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT * 0.38,
    backgroundColor: COLORS.primary,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
  },
  headerContent: {
    paddingTop: Platform.OS === 'ios' ? 60 : 45,
    paddingBottom: 30,
    alignItems: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 20,
    top: Platform.OS === 'ios' ? 60 : 45,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  logoWrapper: {
    marginBottom: 14,
  },
  logoCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
  },
  logoImage: {
    width: 70,
    height: 70,
  },
  appTitle: {
    fontSize: 24,
    fontFamily: FONTS.bold,
    color: COLORS.white,
    letterSpacing: 0.5,
  },
  appSubtitle: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  bottomSection: {
    flex: 1,
    marginTop: -10,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 10,
  },
  cardTitle: {
    fontSize: 22,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 13,
    fontFamily: FONTS.semiBold,
    color: COLORS.darkGray,
    marginBottom: 8,
    marginLeft: 4,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    marginBottom: 16,
    paddingHorizontal: 4,
    height: 52,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  inputContainerFocused: {
    backgroundColor: '#FAFAFF',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  inputIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
    paddingVertical: 0,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  signInButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  buttonDisabled: {
    backgroundColor: '#C7C8CC',
    shadowOpacity: 0,
    elevation: 0,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: {
    fontSize: 16,
    fontFamily: FONTS.semiBold,
    color: COLORS.white,
  },
  step2Wrapper: {
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 16,
    marginHorizontal: 20,
  },
  forgotPassword: {
    alignSelf: 'center',
    marginTop: 12,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  forgotPasswordText: {
    fontSize: 13,
    fontFamily: FONTS.medium,
    color: COLORS.primary,
  },
  footer: {
    alignItems: 'center',
    marginTop: 24,
  },
  secureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
  },
});

export default LoginScreen;
