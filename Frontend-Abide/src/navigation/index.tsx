import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text } from 'react-native';

import { LoginScreen } from '../screens/LoginScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { ResetPasswordScreen } from '../screens/ResetPasswordScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { ReflectionsListScreen } from '../screens/reflections/ReflectionsListScreen';
import { ReflectionCreateScreen } from '../screens/reflections/ReflectionCreateScreen';
import { ReflectionDetailScreen } from '../screens/reflections/ReflectionDetailScreen';
import { PrayersListScreen } from '../screens/prayers/PrayersListScreen';
import { PrayerCreateScreen } from '../screens/prayers/PrayerCreateScreen';
import { PrayerDetailScreen } from '../screens/prayers/PrayerDetailScreen';
import { SermonsListScreen } from '../screens/sermons/SermonsListScreen';
import { SermonCreateScreen } from '../screens/sermons/SermonCreateScreen';
import { SermonDetailScreen } from '../screens/sermons/SermonDetailScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ChangePasswordScreen } from '../screens/ChangePasswordScreen';
import { useAuthStore } from '../store/auth';
import { useTheme } from '../theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const ReflectionsStack = createNativeStackNavigator();
const PrayersStack = createNativeStackNavigator();
const SermonsStack = createNativeStackNavigator();

const ReflectionsNavigator = () => {
  return (
    <ReflectionsStack.Navigator screenOptions={{ headerShown: false }}>
      <ReflectionsStack.Screen name="ReflectionsList" component={ReflectionsListScreen} />
      <ReflectionsStack.Screen name="ReflectionCreate" component={ReflectionCreateScreen} options={{ presentation: 'modal' }} />
      <ReflectionsStack.Screen name="ReflectionDetail" component={ReflectionDetailScreen} />
    </ReflectionsStack.Navigator>
  );
};

const PrayersNavigator = () => {
  return (
    <PrayersStack.Navigator screenOptions={{ headerShown: false }}>
      <PrayersStack.Screen name="PrayersList" component={PrayersListScreen} />
      <PrayersStack.Screen name="PrayerCreate" component={PrayerCreateScreen} options={{ presentation: 'modal' }} />
      <PrayersStack.Screen name="PrayerDetail" component={PrayerDetailScreen} />
    </PrayersStack.Navigator>
  );
};

const SermonsNavigator = () => {
  return (
    <SermonsStack.Navigator screenOptions={{ headerShown: false }}>
      <SermonsStack.Screen name="SermonsList" component={SermonsListScreen} />
      <SermonsStack.Screen name="SermonCreate" component={SermonCreateScreen} options={{ presentation: 'modal' }} />
      <SermonsStack.Screen name="SermonDetail" component={SermonDetailScreen} />
    </SermonsStack.Navigator>
  );
};

const MainTabs = () => {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Reflections" component={ReflectionsNavigator} />
      <Tab.Screen name="Prayers" component={PrayersNavigator} />
      <Tab.Screen name="Sermons" component={SermonsNavigator} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
};

export const RootNavigator = () => {
  const { isAuthenticated, isLoading, user } = useAuthStore();
  const { colors } = useTheme();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <Text style={{ color: colors.text }}>Loading...</Text>
      </View>
    );
  }

  const hasOnboarded = user?.preferences?.onboarded;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
            <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          </>
        ) : !hasOnboarded ? (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
