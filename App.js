import React, { useRef, useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { NavigationContainer, DrawerActions, DefaultTheme } from '@react-navigation/native';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, StyleSheet, TouchableOpacity, Text, Platform, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

// pre-load splash logo so bundler includes it
// using PNG ensures Expo can bundle correctly; change here if you prefer another file
const splashLogo = require('./assets/image.png');
import { Ionicons } from '@expo/vector-icons';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import DrawerContent from './src/components/DrawerContent';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import SelectAreaScreen from './src/screens/SelectAreaScreen';
import SelectProviderScreen from './src/screens/SelectProviderScreen';
import SelectHospitalScreen from './src/screens/SelectHospitalScreen';
import BookSlotScreen from './src/screens/BookSlotScreen';
import ProviderProfileScreen from './src/screens/ProviderProfileScreen';
import MyBookingsScreen from './src/screens/MyBookingsScreen';
import SupportScreen from './src/screens/SupportScreen';
import AskAIScreen from './src/screens/AskAIScreen';
import HealthReportScreen from './src/screens/HealthReportScreen';
import FamilyMembersScreen from './src/screens/FamilyMembersScreen';
import SmartSearchScreen from './src/screens/SmartSearchScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import FavoritesScreen from './src/screens/FavoritesScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import theme from './src/constants/theme';

const Drawer = createDrawerNavigator();
const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function HeaderLeft({ navigation, canGoBack, onBack }) {
  if (canGoBack && onBack) {
    return (
      <TouchableOpacity onPress={onBack} style={styles.headerBtn} activeOpacity={0.7}>
        <Ionicons name="arrow-back" size={24} color="#fff" />
      </TouchableOpacity>
    );
  }
  return (
    <TouchableOpacity
      onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
      style={styles.headerBtn}
      activeOpacity={0.7}
    >
      <Ionicons name="menu" size={26} color="#fff" />
    </TouchableOpacity>
  );
}

function HomeStack() {
  return (
    <Stack.Navigator
      screenOptions={({ navigation, route }) => ({
        headerStyle: {
          backgroundColor: theme.primary,
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 0,
        },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700', fontSize: 17, letterSpacing: -0.3 },
        headerShadowVisible: false,
        headerBackVisible: false,
        headerLeft: () => (
          <HeaderLeft
            navigation={navigation}
            canGoBack={route.name !== 'HomeMain'}
            onBack={route.name !== 'HomeMain' ? () => navigation.goBack() : undefined}
          />
        ),
      })}
    >
      <Stack.Screen
        name="HomeMain"
        component={HomeScreen}
        options={{ title: 'Health Booking' }}
      />
      <Stack.Screen name="SelectArea" component={SelectAreaScreen} options={{ title: 'Select Area' }} />
      <Stack.Screen name="SelectProvider" component={SelectProviderScreen} options={{ title: 'Select Provider' }} />
      <Stack.Screen name="ProviderProfile" component={ProviderProfileScreen} options={{ title: 'Provider Profile' }} />
      <Stack.Screen name="SelectHospital" component={SelectHospitalScreen} options={{ title: 'Choose Hospital' }} />
      <Stack.Screen name="BookSlot" component={BookSlotScreen} options={{ title: 'Confirm Booking' }} />
      <Stack.Screen name="AskAI" component={AskAIScreen} options={{ title: 'Ask AI' }} />
      <Stack.Screen name="HealthReport" component={HealthReportScreen} options={{ title: 'Health Report' }} />
      <Stack.Screen name="FamilyMembers" component={FamilyMembersScreen} options={{ title: 'Family Members' }} />
      <Stack.Screen name="SmartSearch" component={SmartSearchScreen} options={{ title: 'Smart Search' }} />
      <Stack.Screen name="Favorites" component={FavoritesScreen} options={{ title: 'Favorite Providers' }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
    </Stack.Navigator>
  );
}

function MyBookingsStack() {
  return (
    <Stack.Navigator
      screenOptions={({ navigation }) => ({
        headerStyle: {
          backgroundColor: theme.primary,
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 0,
        },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700', fontSize: 17, letterSpacing: -0.3 },
        headerShadowVisible: false,
        headerBackVisible: false,
        headerLeft: () => (
          <HeaderLeft navigation={navigation} canGoBack={false} />
        ),
      })}
    >
      <Stack.Screen name="MyBookingsMain" component={MyBookingsScreen} options={{ title: 'My Bookings' }} />
      <Stack.Screen
        name="Support"
        component={SupportScreen}
        options={({ navigation }) => ({
          title: 'Support',
          headerLeft: () => (
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn} activeOpacity={0.7}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
          ),
        })}
      />
    </Stack.Navigator>
  );
}

function ReportsStack() {
  return (
    <Stack.Navigator
      screenOptions={({ navigation }) => ({
        headerStyle: { backgroundColor: theme.primary, elevation: 0, shadowOpacity: 0, borderBottomWidth: 0 },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        headerShadowVisible: false,
        headerBackVisible: false,
        headerLeft: () => (
          <HeaderLeft navigation={navigation} canGoBack={false} />
        ),
      })}
    >
      <Stack.Screen name="ReportsMain" component={HealthReportScreen} options={{ title: 'Reports' }} />
    </Stack.Navigator>
  );
}

function ProfileStack() {
  return (
    <Stack.Navigator
      screenOptions={({ navigation }) => ({
        headerStyle: { backgroundColor: theme.primary, elevation: 0, shadowOpacity: 0, borderBottomWidth: 0 },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        headerShadowVisible: false,
        headerBackVisible: false,
        headerLeft: () => (
          <HeaderLeft navigation={navigation} canGoBack={false} />
        ),
      })}
    >
      <Stack.Screen name="ProfileMain" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Stack.Navigator>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopWidth: 0,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.06,
          shadowRadius: 12,
          height: Platform.OS === 'ios' ? 88 : 68,
          paddingTop: 10,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          overflow: 'hidden',
        },
        tabBarLabelStyle: { fontWeight: '600', fontSize: 12 },
        tabBarIconStyle: { marginBottom: -2 },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeStack}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.tabIconColumn}>
              <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
                <Ionicons name={focused ? 'home' : 'home-outline'} size={22} color={color} />
              </View>
              {focused && <View style={styles.tabActiveLine} />}
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="MyBookings"
        component={MyBookingsStack}
        options={{
          tabBarLabel: 'Bookings',
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.tabIconColumn}>
              <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
                <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={22} color={color} />
              </View>
              {focused && <View style={styles.tabActiveLine} />}
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="Reports"
        component={ReportsStack}
        options={{
          tabBarLabel: 'Reports',
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.tabIconColumn}>
              <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
                <Ionicons name={focused ? 'document-text' : 'document-text-outline'} size={22} color={color} />
              </View>
              {focused && <View style={styles.tabActiveLine} />}
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileStack}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.tabIconColumn}>
              <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
                <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={color} />
              </View>
              {focused && <View style={styles.tabActiveLine} />}
            </View>
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function Splash() {
  const scale = useRef(new Animated.Value(0.95)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const heartScale = useRef(new Animated.Value(1)).current;

  // using imported asset ensures path is correct
  const logoSource = splashLogo;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 450, useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.04, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(scale, { toValue: 0.98, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(heartScale, { toValue: 1.3, duration: 500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(heartScale, { toValue: 1, duration: 500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      ),
    ]).start();
  }, [opacity, scale, heartScale]);

  return (
    <LinearGradient
      colors={[theme.primary + 'cc', theme.background]}
      style={styles.loading}
    >
      <View pointerEvents="none" style={styles.centered}>
        <Animated.Image
          source={logoSource}
          style={[styles.logo, { transform: [{ scale }], opacity }]}
          resizeMode="contain"
        />
        <Animated.View style={{ transform: [{ scale: heartScale }], marginTop: -40 }}>
          <Ionicons name="heart" size={48} color={theme.primary} />
        </Animated.View>
        <ActivityIndicator style={{ marginTop: 18 }} size="small" color={theme.primary} />
        <Text style={styles.loadingText}>Starting...</Text>
      </View>
    </LinearGradient>
  );
}

function AppNavigator() {
  const { user, loading } = useAuth();

  // when auth is still resolving show splash too
  if (loading) {
    return <Splash />;
  }

  if (!user) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <Drawer.Navigator
      drawerContent={(props) => <DrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: { width: Math.min(320, 0.8 * 400) },
        overlayColor: 'rgba(0,0,0,0.3)',
      }}
    >
      <Drawer.Screen name="Main" component={MainTabs} options={{ title: 'Health Booking' }} />
    </Drawer.Navigator>
  );
}

export default function App() {
  const [splashVisible, setSplashVisible] = useState(true);

  useEffect(() => {
    // show splash for at least one second on cold start
    const timer = setTimeout(() => setSplashVisible(false), 1200);
    return () => clearTimeout(timer);
  }, []);

  if (splashVisible) {
    return <Splash />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <NavigationContainer
          theme={{
            ...DefaultTheme,
            dark: false,
            colors: {
              ...DefaultTheme.colors,
              primary: theme.primary,
              background: theme.background,
              card: theme.surface,
              text: theme.text,
              border: theme.border,
              notification: theme.primary,
            },
          }}
        >
          <StatusBar style="light" />
          <AppNavigator />
        </NavigationContainer>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
    loadingText: { marginTop: 12, fontSize: 15, color: theme.textSecondary, fontWeight: '500' },
  logo: {
    width: 160,
    height: 160,
  },
  headerBtn: { marginLeft: 12, padding: 8, marginRight: 4 },
  tabIconColumn: { alignItems: 'center' },
  tabIconWrap: {
    padding: 6,
    borderRadius: 12,
  },
  tabIconWrapActive: {
    backgroundColor: 'rgba(15,118,110,0.12)',
  },
  tabActiveLine: {
    width: 24,
    height: 3,
    borderRadius: 2,
    backgroundColor: theme.primary,
    marginTop: 4,
  },
});
