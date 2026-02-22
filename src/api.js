import axios from 'axios';
import Constants from 'expo-constants';

function getApiUrl() {
  const fromEnv = Constants.expoConfig?.extra?.apiUrl;
  if (fromEnv && !fromEnv.includes('localhost')) {
    return fromEnv;
  }
  const m = Constants.manifest ?? Constants.manifest2 ?? Constants.expoConfig;
  const debuggerHost =
    m?.debuggerHost ??
    m?.hostUri ??
    m?.extra?.expoClient?.hostUri;
  if (debuggerHost) {
    const host = String(debuggerHost).split(':')[0];
    if (host) return `http://${host}:5001/api`;
  }
  return fromEnv || 'http://localhost:5001/api';
}

const api = axios.create({
  baseURL: getApiUrl(),
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

export default api;
