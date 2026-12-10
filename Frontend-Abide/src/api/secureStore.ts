import * as ExpoSecureStore from 'expo-secure-store';

const SecureStore = (ExpoSecureStore as any)?.default ?? ExpoSecureStore;

export const getSecureItem = async (key: string): Promise<string | null> => {
  if (typeof SecureStore.getItemAsync !== 'function') {
    throw new Error('SecureStore.getItemAsync is not available');
  }

  return await SecureStore.getItemAsync(key);
};

export const setSecureItem = async (key: string, value: string): Promise<void> => {
  if (typeof SecureStore.setItemAsync !== 'function') {
    throw new Error('SecureStore.setItemAsync is not available');
  }

  await SecureStore.setItemAsync(key, value);
};

export const deleteSecureItem = async (key: string): Promise<void> => {
  const deleteFn =
    typeof SecureStore.deleteItemAsync === 'function'
      ? SecureStore.deleteItemAsync
      : (SecureStore as any).deleteValueWithKeyAsync;

  if (typeof deleteFn !== 'function') {
    throw new Error('SecureStore delete function is not available');
  }

  await deleteFn(key);
};
