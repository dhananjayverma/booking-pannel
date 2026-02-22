import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import Constants from 'expo-constants';

const MAP_HEIGHT = 250;

export default function MapSection({
  region,
  marker,
  onRegionChangeComplete,
  mapRef,
  reverseLoading,
  initialRegion,
  location,
}) {
  const containerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerInstanceRef = useRef(null);
  const ignoreNextIdleRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const [error, setError] = useState(null);
  const key = Constants.expoConfig?.extra?.googleMapsKey || process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || '';

  useEffect(() => {
    if (typeof window === 'undefined' || !key) {
      setError('Google Maps key not configured');
      return;
    }

    const loadScript = () => {
      if (window.google?.maps) {
        initMap();
        return;
      }
      const existing = document.querySelector('script[src*="maps.googleapis.com"]');
      if (existing) {
        existing.addEventListener('load', initMap);
        return;
      }
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places`;
      script.async = true;
      script.defer = true;
      script.onload = initMap;
      script.onerror = () => setError('Failed to load Google Maps');
      document.head.appendChild(script);
    };

    const initMap = () => {
      if (!window.google?.maps) return;
      const el = document.getElementById('google-map-container') || containerRef.current;
      if (!el || !(el instanceof HTMLElement)) return;

      const center = {
        lat: initialRegion?.latitude ?? 20.5937,
        lng: initialRegion?.longitude ?? 78.9629,
      };

      const map = new window.google.maps.Map(el, {
        center,
        zoom: 12,
        mapTypeControl: true,
        streetViewControl: false,
        fullscreenControl: true,
        zoomControl: true,
      });

      mapInstanceRef.current = map;

      map.addListener('idle', () => {
        if (ignoreNextIdleRef.current) {
          ignoreNextIdleRef.current = false;
          return;
        }
        const c = map.getCenter();
        if (c && onRegionChangeComplete) {
          onRegionChangeComplete({ latitude: c.lat(), longitude: c.lng() });
        }
      });

      setMapReady(true);
    };

    loadScript();
  }, [key]);

  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    if (marker?.latitude != null && marker?.longitude != null) {
      const pos = { lat: marker.latitude, lng: marker.longitude };
      ignoreNextIdleRef.current = true;
      map.panTo(pos);
      if (!markerInstanceRef.current) {
        markerInstanceRef.current = new window.google.maps.Marker({
          map,
          position: pos,
          title: 'Selected location',
        });
      }
      markerInstanceRef.current.setPosition(pos);
    }
  }, [marker?.latitude, marker?.longitude, mapReady]);

  if (error) {
    return (
      <View style={styles.wrap}>
        <View style={styles.fallback}>
          <Text style={styles.icon}>🗺️</Text>
          <Text style={styles.title}>Map unavailable</Text>
          <Text style={styles.sub}>{error}</Text>
          <Text style={styles.hint}>Use search or manual entry to select area</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View
        ref={containerRef}
        nativeID="google-map-container"
        style={styles.mapContainer}
      />
      {reverseLoading && (
        <View style={styles.overlay}>
          <ActivityIndicator size="small" color="#0ea5e9" />
        </View>
      )}
      <View style={styles.label}>
        <Text style={styles.labelText}>📍 Drag map to set location</Text>
      </View>
      {!mapReady && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color="#0ea5e9" />
          <Text style={styles.loadingText}>Loading map...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: MAP_HEIGHT,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 20,
    backgroundColor: '#e2e8f0',
    position: 'relative',
  },
  mapContainer: {
    flex: 1,
    width: '100%',
    height: MAP_HEIGHT,
    minHeight: MAP_HEIGHT,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  label: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  labelText: { fontSize: 12, color: '#334155', fontWeight: '600' },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(248,250,252,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: { fontSize: 13, color: '#64748b', marginTop: 8 },
  fallback: {
    flex: 1,
    height: MAP_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  icon: { fontSize: 36, marginBottom: 8 },
  title: { fontSize: 16, fontWeight: '600', color: '#334155' },
  sub: { fontSize: 13, color: '#64748b', marginTop: 4, textAlign: 'center' },
  hint: { fontSize: 12, color: '#0ea5e9', marginTop: 12, textAlign: 'center' },
});
