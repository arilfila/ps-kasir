// src/services/api.tsx
import * as SecureStore from 'expo-secure-store';

export const BASE_API_URL = 'https://ps-testing.saerah.biz.id';

export interface ApiStatusInfo {
  baseUrl: string;
  lastStatus: number | null;
  lastUpdatedAt: string | null;
}

type ApiListener = (info: ApiStatusInfo) => void;

let currentApiStatus: ApiStatusInfo = {
  baseUrl: BASE_API_URL,
  lastStatus: null,
  lastUpdatedAt: null,
};

const listeners = new Set<ApiListener>();

const notifyListeners = () => {
  const snapshot = { ...currentApiStatus };
  listeners.forEach((fn) => fn(snapshot));
};

export const subscribeApiStatus = (listener: ApiListener): (() => void) => {
  listeners.add(listener);
  listener({ ...currentApiStatus });
  return () => {
    listeners.delete(listener);
  };
};

export const tembakAPI = async (endpoint: string, data: any = {}) => {
  const urlUtuh = endpoint.startsWith('http')
    ? endpoint
    : `${BASE_API_URL}${endpoint}`;

  const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;

  const headers: Record<string, string> = {
    'Accept': 'application/json',
  };

  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  let token = !isFormData ? data?.token : null;
  if (!token) {
    token = await SecureStore.getItemAsync('user_token');
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let requestBody: any;
  if (isFormData) {
    requestBody = data;
  } else {
    const bodyData = { ...data };
    if (bodyData.token !== undefined) {
      delete bodyData.token;
    }
    requestBody = JSON.stringify(bodyData);
  }

  try {
    const response = await fetch(urlUtuh, {
      method: 'POST',
      headers: headers,
      body: requestBody,
    });

    currentApiStatus = {
      baseUrl: BASE_API_URL,
      lastStatus: response.status,
      lastUpdatedAt: new Date().toLocaleTimeString('id-ID'),
    };
    notifyListeners();

    // 🌟 1. TANGKAP DAN SIMPAN TOKEN PERPANJANGAN OTOMATIS (SLIDING EXPIRATION)
    const tokenBaru = response.headers.get('X-New-Token') || response.headers.get('x-new-token');
    if (tokenBaru && tokenBaru.trim().length > 0) {
      await SecureStore.setItemAsync('user_token', tokenBaru.trim());
    }

    const rawText = await response.text();

    // 🌟 2. PARSE TEKS RESPON SEBAGAI JSON
    try {
      if (!rawText || rawText.trim() === '') {
        return {
          status: false,
          message: `Server mengembalikan respon kosong (HTTP ${response.status}).`
        };
      }
      return JSON.parse(rawText);
    } catch (parseError) {
      console.error('❌ [RAW SERVER ERROR RESPONSE]:\n', rawText);
      return {
        status: false,
        message: `Format respon server bukan JSON (Status ${response.status}): ${rawText.substring(0, 150)}...`
      };
    }
  } catch (netError: any) {
    console.error('❌ [NETWORK ERROR]:', netError);
    currentApiStatus = {
      baseUrl: BASE_API_URL,
      lastStatus: null,
      lastUpdatedAt: new Date().toLocaleTimeString('id-ID'),
    };
    notifyListeners();

    return {
      status: false,
      message: netError?.message || 'Gagal terhubung ke jaringan internet.'
    };
  }
};