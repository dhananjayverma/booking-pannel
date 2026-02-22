require('dotenv').config();

module.exports = {
  expo: {
    name: 'book',
    slug: 'book',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    newArchEnabled: true,
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#ffffff',
    },
    ios: { supportsTablet: true, infoPlist: { NSLocationWhenInUseUsageDescription: 'Location is used to show your area on the map and for home visit booking.' } },
    android: {
      permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'],
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#ffffff',
      },
      edgeToEdgeEnabled: true,
      usesCleartextTraffic: true,
    },
    web: { favicon: './assets/favicon.png' },
    extra: {
      apiUrl: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5001/api',
      googleMapsKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || '',
    },
  },
};
