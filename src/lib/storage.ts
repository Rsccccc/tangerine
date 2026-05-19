import { Platform } from 'react-native';

let storage: {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

if (Platform.OS === 'web') {
  storage = {
    async getItem(key: string) {
      try {
        const value = localStorage.getItem(key);
        return value !== null ? value : null;
      } catch {
        return null;
      }
    },
    async setItem(key: string, value: string) {
      try {
        localStorage.setItem(key, value);
      } catch {
        // ignore errors
      }
    },
    async removeItem(key: string) {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore errors
      }
    },
  };
} else {
  // Native platforms use @react-native-async-storage/async-storage
  // eslint-disable-next-next-line @typescript-eslint/no-var-requires
  const AsyncStorage = require('@react-native-async-storage/async-storage').default;
  storage = {
    async getItem(key: string) {
      return await AsyncStorage.getItem(key);
    },
    async setItem(key: string, value: string) {
      await AsyncStorage.setItem(key, value);
    },
    async removeItem(key: string) {
      await AsyncStorage.removeItem(key);
    },
  };
}

export const getItem = storage.getItem;
export const setItem = storage.setItem;
export const removeItem = storage.removeItem;
