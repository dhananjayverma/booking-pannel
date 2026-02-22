import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../api';

const AuthContext = createContext({});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const stored = await AsyncStorage.getItem('auth');
      if (stored) {
        const { token: t, user: u } = JSON.parse(stored);
        api.defaults.headers.common['Authorization'] = `Bearer ${t}`;
        setToken(t);
        setUser(u);
      }
    } catch (e) {
    } finally {
      setLoading(false);
    }
  };

  const login = async (mobile, password) => {
    const res = await api.post('/auth/login', { mobile, password });
    const data = res.data;
    const userData = { _id: data._id, name: data.name, mobile: data.mobile, role: data.role };
    await AsyncStorage.setItem('auth', JSON.stringify({ token: data.token, user: userData }));
    api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
    setToken(data.token);
    setUser(userData);
    return data;
  };

  const loginWithOtp = async (mobile, otp) => {
    const res = await api.post('/auth/verify-otp', { mobile, otp });
    const data = res.data;
    const userData = { _id: data._id, name: data.name, mobile: data.mobile, role: data.role };
    await AsyncStorage.setItem('auth', JSON.stringify({ token: data.token, user: userData }));
    api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
    setToken(data.token);
    setUser(userData);
    return data;
  };

  const register = async (name, mobile, password) => {
    const res = await api.post('/auth/register', { name, mobile, password, role: 'user' });
    const data = res.data;
    const userData = { _id: data._id, name: data.name, mobile: data.mobile, role: data.role };
    await AsyncStorage.setItem('auth', JSON.stringify({ token: data.token, user: userData }));
    api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
    setToken(data.token);
    setUser(userData);
    return data;
  };

  const logout = async () => {
    await AsyncStorage.removeItem('auth');
    delete api.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, loginWithOtp, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
