import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import theme from '../constants/theme';

const { width: DRAWER_WIDTH } = Dimensions.get('window');
const SIDEBAR_WIDTH = Math.min(DRAWER_WIDTH * 0.78, 320);

const MENU_ITEMS = [
  { name: 'Home', icon: 'home', screen: 'Home' },
  { name: 'Favorites', icon: 'heart', screen: 'Home', stackScreen: 'Favorites' },
  { name: 'Ask AI', icon: 'sparkles', screen: 'Home', stackScreen: 'AskAI' },
  { name: 'Smart Search', icon: 'search', screen: 'Home', stackScreen: 'SmartSearch' },
  { name: 'Health Report', icon: 'document-text', screen: 'Home', stackScreen: 'HealthReport' },
  { name: 'Family Members', icon: 'people', screen: 'Home', stackScreen: 'FamilyMembers' },
  { name: 'My Bookings', icon: 'calendar', screen: 'MyBookings' },
  { name: 'Support', icon: 'chatbubble-ellipses', screen: 'Support' },
];

export default function DrawerContent(props) {
  const { user, logout } = useAuth();
  const state = props.state;
  const mainRoute = state?.routes?.[state?.index];
  const tabState = mainRoute?.state;
  const activeTabName = tabState?.routes?.[tabState?.index]?.name || 'Home';
  const stackState = tabState?.routes?.[tabState?.index]?.state;
  const activeStackScreen = stackState?.routes?.[stackState?.index]?.name || 'HomeMain';

  const isActive = (item) => {
    const screen = item.screen;
    const stackScreen = item.stackScreen;
    if (screen === 'Home' && stackScreen) return activeTabName === 'Home' && activeStackScreen === stackScreen;
    if (screen === 'Home') return activeTabName === 'Home' && (activeStackScreen === 'HomeMain' || !activeStackScreen);
    if (screen === 'MyBookings') return activeTabName === 'MyBookings' && activeStackScreen !== 'Support';
    if (screen === 'Support') return activeStackScreen === 'Support';
    return false;
  };

  const navigate = (item) => {
    props.navigation.closeDrawer();
    if (item.screen === 'Support') {
      props.navigation.navigate('Main', { screen: 'MyBookings', params: { screen: 'Support' } });
    } else if (item.stackScreen) {
      props.navigation.navigate('Main', { screen: item.screen, params: { screen: item.stackScreen } });
    } else {
      props.navigation.navigate('Main', { screen: item.screen });
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.appName}>Health Booking</Text>
        <Text style={styles.userName} numberOfLines={1}>{user?.name || 'User'}</Text>
        <Text style={styles.userMobile} numberOfLines={1}>{user?.mobile || ''}</Text>
      </View>

      <DrawerContentScrollView
        {...props}
        style={styles.menuScroll}
        contentContainerStyle={styles.menuContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.menuSection}>
          <Text style={styles.sectionLabel}>Menu</Text>
          {MENU_ITEMS.map((item) => {
            const active = isActive(item);
            return (
              <TouchableOpacity
                key={item.name}
                style={[styles.menuItem, active && styles.menuItemActive]}
                onPress={() => navigate(item)}
                activeOpacity={0.7}
              >
                <View style={[styles.menuIconWrap, active && styles.menuIconWrapActive]}>
                  <Ionicons
                    name={active ? item.icon : `${item.icon}-outline`}
                    size={22}
                    color={active ? theme.primary : theme.textSecondary}
                  />
                </View>
                <Text style={[styles.menuText, active && styles.menuTextActive]}>{item.name}</Text>
                {active && <View style={styles.activeBar} />}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.footer}>
          <View style={styles.footerDivider} />
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={logout}
            activeOpacity={0.7}
          >
            <Ionicons name="log-out-outline" size={22} color={theme.textSecondary} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </DrawerContentScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.surface },
  header: {
    backgroundColor: theme.primary,
    paddingTop: 48,
    paddingBottom: 24,
    paddingHorizontal: 24,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatarText: { fontSize: 26, fontWeight: '700', color: '#fff' },
  appName: { fontSize: 20, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  userName: { fontSize: 16, fontWeight: '600', color: 'rgba(255,255,255,0.95)', marginTop: 6 },
  userMobile: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  menuScroll: { flex: 1 },
  menuContent: { paddingVertical: 16, paddingHorizontal: 12, paddingBottom: 32 },
  menuSection: { paddingHorizontal: 8 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.textMuted,
    marginBottom: 12,
    marginLeft: 12,
    letterSpacing: 0.8,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: theme.radiusXs,
    marginBottom: 4,
    position: 'relative',
  },
  menuItemActive: { backgroundColor: 'rgba(13,148,136,0.08)' },
  menuIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuIconWrapActive: { backgroundColor: 'rgba(13,148,136,0.15)' },
  menuText: { fontSize: 16, color: theme.text, fontWeight: '500', flex: 1 },
  menuTextActive: { color: theme.primary, fontWeight: '600' },
  activeBar: {
    position: 'absolute',
    left: 0,
    top: '50%',
    marginTop: -10,
    width: 4,
    height: 20,
    backgroundColor: theme.primary,
    borderRadius: 2,
  },
  footer: { marginTop: 24, paddingHorizontal: 12 },
  footerDivider: {
    height: 1,
    backgroundColor: theme.border,
    marginBottom: 16,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  logoutText: { fontSize: 15, color: theme.textSecondary, marginLeft: 12, fontWeight: '500' },
});
