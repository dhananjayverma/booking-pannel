import React, { useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

const MAP_HEIGHT = 200;

export default function MapSection({
  region,
  marker,
  onRegionChangeComplete,
  mapRef,
  reverseLoading,
  initialRegion,
}) {
  const initialRegionStable = useRef(initialRegion);
  if (initialRegionStable.current == null && initialRegion != null) {
    initialRegionStable.current = initialRegion;
  }
  const regionToUse = initialRegionStable.current || initialRegion || region;

  const timeoutRef = useRef(null);
  const handleRegionChangeComplete = useCallback(
    (r) => {
      if (!onRegionChangeComplete) return;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => onRegionChangeComplete(r), 200);
    },
    [onRegionChangeComplete]
  );

  return (
    <View style={styles.wrap}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={regionToUse}
        onRegionChangeComplete={handleRegionChangeComplete}
        mapType={Platform.OS === 'android' ? 'standard' : 'mutedStandard'}
      >
        {marker && <Marker coordinate={marker} title="Selected location" />}
      </MapView>
      {reverseLoading && (
        <View style={styles.overlay}>
          <ActivityIndicator size="small" color="#0ea5e9" />
        </View>
      )}
      <View style={styles.label}>
        <Text style={styles.labelText}>📍 Drag map to set location</Text>
      </View>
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
  },
  map: { flex: 1, width: '100%', height: '100%' },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  labelText: { fontSize: 12, color: '#334155', fontWeight: '600' },
});
