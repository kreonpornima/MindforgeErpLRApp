import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  BackHandler,
  ToastAndroid,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import { storageService } from '../services/storageService';
import { authService } from '../services/authService';
import { useCompany } from '../context/CompanyContext';
import CompanySelectionPopup from '../components/CompanySelectionPopup';
import { useFocusEffect } from '@react-navigation/native';
import { useHomeViewModel } from '../ViewModel/HomeViewModel';

// Map API module IDs to navigation config
const MODULE_CONFIG = {
  1: {
    icon: 'package-variant-closed',
    color: '#F59E0B',
    bgColor: '#FEF3C7',
    screen: 'StockCheckingScreen',
    description: 'Check stock availability',
  },
  2: {
    icon: 'chart-line',
    color: '#3B82F6',
    bgColor: '#EFF6FF',
    screen: 'DashboardScreen',
    description: 'View account summary',
  },
  3: {
    icon: 'receipt',
    color: '#8B5CF6',
    bgColor: '#F5F3FF',
    screen: 'SalesChallan',
    description: 'Manage sales challans',
  },
  4: {
    icon: 'inbox-arrow-down',
    color: '#10B981',
    bgColor: '#D1FAE5',
    screen: 'InwardCheckingScreen',
    description: 'Inward stock checking',
  },
  5: {
    icon: 'truck-delivery',
    color: '#6366F1',
    bgColor: '#EEF2FF',
    screen: 'LrEntryScreen',
    description: 'Manage LR entries',
  },
  6: {
    icon: 'boom-gate',
    color: '#EC4899',
    bgColor: '#FCE7F3',
    screen: 'GatePassScreen',
    description: 'Manage gate passes',
  },
  7: {
    icon: 'warehouse',
    color: '#0EA5E9',
    bgColor: '#E0F2FE',
    screen: 'GodownUpdateEntryScreen',
    description: 'Update godown entries',
  },
  8: {
    icon: 'view-grid-plus',
    color: '#14B8A6',
    bgColor: '#CCFBF1',
    screen: 'RackUpdateScreen',
    description: 'Update rack location',
  },
  10: {
    icon: 'package-variant',
    color: '#D946EF',
    bgColor: '#FAE8FF',
    screen: 'PackingChallanScreen',
    description: 'Create packing challan',
  },
  // Stock Report (ID 11 in master_genappmodules, mapped to the group via
  // map_GenAppModule_Group). Tile is access-driven like the rest.
  11: {
    icon: 'clipboard-list-outline',
    color: '#0D9488',
    bgColor: '#CCFBF1',
    screen: 'StockReportScreen',
    description: 'Warehouse stock report',
  },
  // Finish Issue to Job Work (Lobson, web form 8033). Register module id 12 in
  // master_genappmodules + map_GenAppModule_Group for the Lobson group so the
  // tile shows for those users (access-driven, like Stock Report id 11).
  12: {
    icon: 'send-outline',
    color: '#DB2777',
    bgColor: '#FCE7F3',
    screen: 'FinishIssueJobWorkScreen',
    description: 'Issue finished stock to job work',
  },
  // Purchase Bill scan (Rashi). Register module id 13 in master_genappmodules +
  // map_GenAppModule_Group for the Rashi group so the tile shows for those
  // users (access-driven, like Stock Report id 11 / Finish Issue id 12).
  13: {
    icon: 'file-document-outline',
    color: '#7C3AED',
    bgColor: '#EDE9FE',
    screen: 'PurchaseBillScreen',
    description: 'Scan and attach purchase bills',
  },
  // Finish Cutpack (Lobson, Master_GenAppModules id 14, group 51). Header
  // Packer + Remark, then barcode scan → grid → save. Access-driven, like the
  // rest — the tile shows for Lobson users via map_GenAppModule_Group.
  14: {
    icon: 'content-cut',
    color: '#EA580C',
    bgColor: '#FFEDD5',
    screen: 'FinishCutPackScreen',
    description: 'Scan and pack finished cutpack',
  },
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

const getGreetingIcon = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'weather-sunny';
  if (hour < 17) return 'weather-partly-cloudy';
  return 'weather-night';
};

const getInitials = name => {
  if (!name) return 'U';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return parts[0][0].toUpperCase();
};

const HomeScreen = ({ navigation }) => {
  const [userData, setUserData] = useState(null);
  const [hasCheckedCompany, setHasCheckedCompany] = useState(false);
  const [companyDetails, setCompanyDetails] = useState(null);
  const { homeData, loading: apiLoading, loadHomeData } = useHomeViewModel();
  const backPressedOnce = useRef(false);
  const {
    showCompanyPopup,
    hideCompanyPopup,
    handleCompanySelect,
    isCompanyPopupVisible,
  } = useCompany();

  useEffect(() => {
    loadUserData();
  }, []);

  // Handle API response — error=1 → alert + logout
  useEffect(() => {
    if (homeData && homeData.error === 1) {
      Alert.alert(
        'Access Denied',
        homeData.msg || 'You do not have access. Please contact admin.',
        [
          {
            text: 'OK',
            onPress: async () => {
              await authService.logout();
              navigation.replace('Login');
            },
          },
        ],
        { cancelable: false },
      );
    }
  }, [homeData]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (backPressedOnce.current) {
            BackHandler.exitApp();
            return true;
          }
          backPressedOnce.current = true;
          if (Platform.OS === 'android') {
            ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
          }
          setTimeout(() => {
            backPressedOnce.current = false;
          }, 2000);
          return true;
        },
      );
      return () => subscription.remove();
    }, []),
  );

  const loadUserData = async (triggerHomeApi = false) => {
    const data = await storageService.getUserData();
    setUserData(data);
    await loadCompanyDetails();

    if (triggerHomeApi) {
      loadHomeData();
    } else {
      await checkCompanySelection();
    }
  };

  const loadCompanyDetails = async () => {
    const details = await storageService.getSelectedCompany();
    setCompanyDetails(details);
  };

  const checkCompanySelection = async () => {
    try {
      const isCompanySelected = await storageService.isCompanySelected();

      if (!isCompanySelected) {
        setTimeout(() => {
          showCompanyPopup();
        }, 500);
      } else {
        loadHomeData();
      }

      setHasCheckedCompany(true);
    } catch (error) {
      console.error('Error checking company selection:', error);
      setHasCheckedCompany(true);
    }
  };

  const handleQRScan = () => {
    storageService.isCompanySelected().then(isSelected => {
      if (isSelected) {
        navigation.navigate('MultiQRScannerScreen');
      } else {
        Alert.alert(
          'Company Required',
          'Please select a company before scanning QR codes.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Select Company', onPress: showCompanyPopup },
          ],
        );
      }
    });
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await authService.logout();
          navigation.replace('Login');
        },
      },
    ]);
  };

  const handleModulePress = screen => {
    storageService.isCompanySelected().then(isSelected => {
      if (isSelected) {
        navigation.navigate(screen);
      } else {
        Alert.alert(
          'Company Required',
          'Please select a company to access this module.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Select Company', onPress: showCompanyPopup },
          ],
        );
      }
    });
  };

  React.useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerButtons}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={showCompanyPopup}
          >
            <Icon name="office-building" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation.navigate('QRScanner')}
          >
            <Icon name="qrcode-scan" size={24} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation]);

  if (!userData || !hasCheckedCompany) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  const accessModules = homeData?.error === 0 ? homeData?.appAccess || [] : [];

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          {/* Decorative background circles */}
          <View style={styles.decorCircle1} />
          <View style={styles.decorCircle2} />
          <View style={styles.decorCircle3} />

          {/* Greeting row */}
          <View style={styles.greetingRow}>
            <View style={styles.greetingLeft}>
              <View style={styles.greetingBadge}>
                <Icon
                  name={getGreetingIcon()}
                  size={14}
                  color="rgba(255,255,255,0.9)"
                />
                <Text style={styles.greetingBadgeText}>{getGreeting()}</Text>
              </View>
              <Text style={styles.userName}>
                {userData.userName || 'User'} 👋
              </Text>
            </View>

            {/* Avatar */}
            <View style={styles.avatarOuter}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {getInitials(userData.userName)}
                </Text>
              </View>
            </View>
          </View>

          {/* Company info card */}
          <TouchableOpacity
            style={styles.companyCard}
            onPress={showCompanyPopup}
            activeOpacity={0.85}
          >
            <View style={styles.companyCardIconWrap}>
              <Icon name="office-building" size={20} color={COLORS.primary} />
            </View>
            <View style={styles.companyCardInfo}>
              {companyDetails ? (
                <>
                  <Text style={styles.companyCardName} numberOfLines={1}>
                    {companyDetails.CompanyName}
                  </Text>
                  <Text style={styles.companyCardSub} numberOfLines={1}>
                    {companyDetails.DivisionName}
                    {companyDetails.Year ? ` • FY ${companyDetails.Year}` : ''}
                  </Text>
                </>
              ) : (
                <Text style={styles.companyCardName}>No company selected</Text>
              )}
            </View>
            <View style={styles.companyCardSwitch}>
              <Icon name="swap-horizontal" size={18} color={COLORS.primary} />
            </View>
          </TouchableOpacity>
        </View>

        {/* ── Content ── */}
        <View style={styles.content}>
          {/* QR Scan banner */}
          {/* <TouchableOpacity
            style={styles.qrBanner}
            onPress={handleQRScan}
            activeOpacity={0.85}
          >
            <View style={styles.qrBannerLeft}>
              <View style={styles.qrBannerIconWrap}>
                <Icon name="qrcode-scan" size={32} color={COLORS.white} />
              </View>
              <View>
                <Text style={styles.qrBannerTitle}>Scan QR Code</Text>
                <Text style={styles.qrBannerSub}>
                  Scan and claim QR codes instantly
                </Text>
              </View>
            </View>
            <Icon
              name="chevron-right"
              size={24}
              color="rgba(255,255,255,0.7)"
            />
          </TouchableOpacity> */}

          {/* Modules section */}
          <View style={styles.sectionHeader}>
            {/* <Text style={styles.sectionTitle}>My Modules</Text> */}
            {apiLoading && (
              <ActivityIndicator size="small" color={COLORS.primary} />
            )}
          </View>

          {apiLoading && accessModules.length === 0 ? (
            <View style={styles.modulesLoadingWrap}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.modulesLoadingText}>
                Fetching your modules...
              </Text>
            </View>
          ) : accessModules.length > 0 ? (
            <View style={styles.modulesGrid}>
              {accessModules.map(access => {
                const config = MODULE_CONFIG[access.ID];
                if (!config) return null;
                return (
                  <TouchableOpacity
                    key={access.ID}
                    style={styles.moduleCard}
                    onPress={() => handleModulePress(config.screen)}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.moduleIconWrap,
                        { backgroundColor: config.bgColor },
                      ]}
                    >
                      <Icon name={config.icon} size={30} color={config.color} />
                    </View>
                    <Text style={styles.moduleLabel}>{access.Label}</Text>
                    <Text style={styles.moduleDesc}>{config.description}</Text>
                    <View
                      style={[
                        styles.moduleAccentBar,
                        { backgroundColor: config.color },
                      ]}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            !apiLoading && (
              <View style={styles.emptyModules}>
                <Icon name="view-grid-outline" size={48} color={COLORS.gray} />
                <Text style={styles.emptyModulesText}>
                  No modules available
                </Text>
                <Text style={styles.emptyModulesSubText}>
                  Select a company to load your modules
                </Text>
              </View>
            )
          )}

          {/* LR Entry (temp) */}
          {/* <TouchableOpacity
            style={styles.lrEntryButton}
            onPress={() => navigation.navigate('LrEntryScreen')}
            activeOpacity={0.8}
          >
            <Icon
              name="truck-delivery"
              size={20}
              color={COLORS.white}
              style={styles.logoutIcon}
            />
            <Text style={styles.lrEntryButtonText}>LR Entry</Text>
          </TouchableOpacity> */}

          {/* Dynamic Form (JSON-driven) */}
          {/* <TouchableOpacity
            style={styles.dynamicFormButton}
            onPress={() => navigation.navigate('DynamicFormScreen')}
            activeOpacity={0.85}
          >
            <Icon
              name="form-select"
              size={20}
              color={COLORS.white}
              style={styles.logoutIcon}
            />
            <Text style={styles.dynamicFormButtonText}>Dynamic Form</Text>
          </TouchableOpacity> */}

          {/* Dynamic Sales Challan (JSON-driven demo) */}
          {/* <TouchableOpacity
            style={styles.dynamicFormButton}
            onPress={() => navigation.navigate('DynamicSalesChallanScreen')}
            activeOpacity={0.85}
          >
            <Icon
              name="receipt"
              size={20}
              color={COLORS.white}
              style={styles.logoutIcon}
            />
            <Text style={styles.dynamicFormButtonText}>
              Dynamic Sales Challan
            </Text>
          </TouchableOpacity> */}

          {/* Logout */}
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Icon
              name="logout"
              size={20}
              color={COLORS.white}
              style={styles.logoutIcon}
            />
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <CompanySelectionPopup
        visible={isCompanyPopupVisible}
        onClose={hideCompanyPopup}
        onCompanySelect={companyData => {
          handleCompanySelect(companyData);
          loadUserData(true);
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FB',
  },
  contentContainer: {
    flexGrow: 1,
    paddingBottom: SIZES.extraLarge,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  loadingText: {
    marginTop: SIZES.medium,
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    marginRight: SIZES.medium,
    padding: SIZES.base,
  },

  // ── Header ──
  header: {
    backgroundColor: COLORS.primary,
    paddingTop: SIZES.extraLarge,
    paddingBottom: SIZES.extraLarge + 8,
    paddingHorizontal: SIZES.extraLarge,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  // Decorative circles
  decorCircle1: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.07)',
    top: -50,
    right: -40,
  },
  decorCircle2: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.06)',
    bottom: 20,
    left: -30,
  },
  decorCircle3: {
    position: 'absolute',
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: 30,
    right: 120,
  },
  // Greeting row
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SIZES.extraLarge,
  },
  greetingLeft: {
    flex: 1,
  },
  greetingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: SIZES.small,
  },
  greetingBadgeText: {
    fontSize: SIZES.small - 1,
    fontFamily: FONTS.medium,
    color: 'rgba(255,255,255,0.9)',
    marginLeft: 5,
  },
  userName: {
    fontSize: SIZES.extraLarge * 1.1,
    fontFamily: FONTS.bold,
    color: COLORS.white,
    letterSpacing: 0.3,
  },
  // Avatar
  avatarOuter: {
    padding: 3,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  // Company card inside header
  companyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
  },
  companyCardIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  companyCardInfo: {
    flex: 1,
  },
  companyCardName: {
    fontSize: SIZES.medium - 1,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
  },
  companyCardSub: {
    fontSize: SIZES.small - 1,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginTop: 2,
  },
  companyCardSwitch: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },

  // ── Content ──
  content: {
    padding: SIZES.extraLarge,
  },
  // QR Banner
  qrBanner: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    paddingVertical: SIZES.medium + 2,
    paddingHorizontal: SIZES.extraLarge,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SIZES.extraLarge,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  qrBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  qrBannerIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SIZES.medium,
  },
  qrBannerTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  qrBannerSub: {
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 2,
  },
  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SIZES.medium,
  },
  sectionTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
  },
  // Modules grid
  modulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: SIZES.extraLarge,
  },
  moduleCard: {
    width: '48%',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: SIZES.medium,
    marginBottom: SIZES.medium,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
    overflow: 'hidden',
  },
  moduleIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SIZES.small,
  },
  moduleLabel: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
    marginBottom: 3,
  },
  moduleDesc: {
    fontSize: SIZES.small - 1,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    lineHeight: 16,
  },
  moduleAccentBar: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 4,
    height: '100%',
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
  },
  // Loading / empty states
  modulesLoadingWrap: {
    alignItems: 'center',
    paddingVertical: SIZES.extraLarge * 1.5,
  },
  modulesLoadingText: {
    marginTop: SIZES.medium,
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
  },
  emptyModules: {
    alignItems: 'center',
    paddingVertical: SIZES.extraLarge * 1.5,
    marginBottom: SIZES.extraLarge,
  },
  emptyModulesText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
    marginTop: SIZES.medium,
  },
  emptyModulesSubText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginTop: SIZES.base / 2,
    textAlign: 'center',
  },
  // PDF Report button
  pdfReportButton: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SIZES.medium,
    paddingHorizontal: SIZES.medium,
    marginBottom: SIZES.medium,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  pdfReportIcon: {
    marginRight: SIZES.medium,
  },
  pdfReportTextWrap: {
    flex: 1,
  },
  pdfReportTitle: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
  },
  pdfReportSub: {
    fontSize: SIZES.small - 1,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginTop: 2,
  },
  // LR Entry (temp)
  lrEntryButton: {
    backgroundColor: '#6366F1',
    borderRadius: SIZES.base * 2,
    paddingVertical: SIZES.medium,
    paddingHorizontal: SIZES.extraLarge,
    alignItems: 'center',
    marginTop: SIZES.medium,
    flexDirection: 'row',
    justifyContent: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  lrEntryButtonText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  packingChallanButton: {
    backgroundColor: '#D946EF',
    borderRadius: SIZES.base * 2,
    paddingVertical: SIZES.medium,
    paddingHorizontal: SIZES.extraLarge,
    alignItems: 'center',
    marginTop: SIZES.medium,
    marginHorizontal: SIZES.medium,
    flexDirection: 'row',
    justifyContent: 'center',
    shadowColor: '#D946EF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  packingChallanButtonText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  // Dynamic Form
  dynamicFormButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.base * 2,
    paddingVertical: SIZES.medium,
    paddingHorizontal: SIZES.extraLarge,
    alignItems: 'center',
    marginTop: SIZES.medium,
    flexDirection: 'row',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  dynamicFormButtonText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  // Logout
  logoutButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: SIZES.base * 2,
    paddingVertical: SIZES.medium,
    paddingHorizontal: SIZES.extraLarge,
    alignItems: 'center',
    marginTop: SIZES.medium,
    flexDirection: 'row',
    justifyContent: 'center',
    shadowColor: COLORS.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  logoutIcon: {
    marginRight: SIZES.small,
  },
  logoutButtonText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
});

export default HomeScreen;
