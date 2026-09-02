import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import QRScannerScreen from '../screens/QRScannerScreen';
import MultiQRScannerScreen from '../screens/MultiQRScannerScreen';
import DynamicForm from '../screens/DynamicForm';
import DynamicFormScreen from '../screens/DynamicFormBuilder/DynamicFormScreen';
import SalesChallan from '../screens/SalesChallan';
import SalesChallanDetailScreen from '../screens/SalesChallanDetailScreen';
import StockCheckingScreen from '../screens/StockCheckingScreen';
import InwardCheckingScreen from '../screens/InwardCheckingScreen';
import DashboardScreen from '../screens/Dashboard/DashboardScreen';
import SalesScreen from '../screens/Dashboard/SalesScreen';
import SalesFullDetailScreen from '../screens/Dashboard/SalesFullDetailScreen';
import SalesSubDetailScreen from '../screens/Dashboard/SalesSubDetailScreen';

import SalesBillDetailScreen from '../screens/Dashboard/SalesBillDetailScreen';
import PdfReportScreen from '../screens/PdfReportScreen';
import LrEntryScreen from '../screens/LrEntryScreen';
import PurchaseBillScreen from '../screens/PurchaseBillScreen';
import GatePassScreen from '../screens/GatePassScreen';
import GodownUpdateEntryScreen from '../screens/GodownUpdateEntryScreen';
import RackUpdateScreen from '../screens/RackUpdateScreen';
import DynamicSalesChallanScreen from '../screens/DynamicSalesChallan/DynamicSalesChallanScreen';
import DynamicSalesChallanDetailScreen from '../screens/DynamicSalesChallan/DynamicSalesChallanDetailScreen';
import PackingChallanScreen from '../screens/PackingChallanScreen';
import PackingChallanDetailScreen from '../screens/PackingChallanDetailScreen';
import StockReportScreen from '../screens/StockReportScreen';
import FinishIssueJobWorkScreen from '../screens/FinishIssueJobWorkScreen';
import FinishCutPackScreen from '../screens/FinishCutPackScreen';
import SignInApprovalScreen from '../screens/SignInApprovalScreen';

import { storageService } from '../services/storageService';
import { COLORS } from '../utils/constants';
import { navigationRef, flushPendingNavigation } from './navigationRef';
import { initPushHandlers } from '../services/pushService';

const Stack = createStackNavigator();

const AppNavigator = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    checkAuthStatus();
    let cleanup;
    try {
      cleanup = initPushHandlers();
    } catch (e) {
      console.log('[push] initPushHandlers failed:', e && e.message);
    }
    return () => { try { cleanup && cleanup(); } catch (_) {} };
  }, []);

  const checkAuthStatus = async () => {
    try {
      const loggedIn = await storageService.isUserLoggedIn();
      setIsLoggedIn(loggedIn);

      // Simulate splash screen delay
      setTimeout(() => {
        setIsLoading(false);
      }, 2000);
    } catch (error) {
      console.error('Error checking auth status:', error);
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer ref={navigationRef} onReady={flushPendingNavigation}>
      <Stack.Navigator
        initialRouteName={isLoggedIn ? 'Home' : 'Login'}
        screenOptions={{
          headerStyle: {
            backgroundColor: COLORS.primary,
          },
          headerTintColor: COLORS.white,
          headerTitleStyle: {
            fontFamily: 'Inter-Bold',
          },
        }}
      >
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{
            title: 'Dashboard',
            headerBackTitle: ' ',
          }}
        />
        <Stack.Screen
          name="QRScanner"
          component={QRScannerScreen}
          options={{
            headerShown: false,
          }}
        />

        <Stack.Screen
          name="MultiQRScannerScreen"
          component={MultiQRScannerScreen}
          options={{
            headerShown: false,
          }}
        />

        <Stack.Screen
          name="DynamicForm"
          component={DynamicForm}
          options={{
            headerShown: true,
          }}
        />

        <Stack.Screen
          name="DynamicFormScreen"
          component={DynamicFormScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="SalesChallan"
          component={SalesChallan}
          options={{
            headerShown: false,
          }}
        />

        <Stack.Screen
          name="SalesChallanDetailScreen"
          component={SalesChallanDetailScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="StockCheckingScreen"
          component={StockCheckingScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="InwardCheckingScreen"
          component={InwardCheckingScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="DashboardScreen"
          component={DashboardScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="SalesScreen"
          component={SalesScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="SalesSubDetailScreen"
          component={SalesSubDetailScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="SalesFullDetailScreen"
          component={SalesFullDetailScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="SalesBillDetailScreen"
          component={SalesBillDetailScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="PdfReportScreen"
          component={PdfReportScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="LrEntryScreen"
          component={LrEntryScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="GatePassScreen"
          component={GatePassScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="GodownUpdateEntryScreen"
          component={GodownUpdateEntryScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="RackUpdateScreen"
          component={RackUpdateScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="DynamicSalesChallanScreen"
          component={DynamicSalesChallanScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="DynamicSalesChallanDetailScreen"
          component={DynamicSalesChallanDetailScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="PackingChallanScreen"
          component={PackingChallanScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="PackingChallanDetailScreen"
          component={PackingChallanDetailScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="StockReportScreen"
          component={StockReportScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="FinishIssueJobWorkScreen"
          component={FinishIssueJobWorkScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="FinishCutPackScreen"
          component={FinishCutPackScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="PurchaseBillScreen"
          component={PurchaseBillScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="SignInApprovalScreen"
          component={SignInApprovalScreen}
          options={{ title: 'Sign-in request', headerBackTitle: ' ' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
