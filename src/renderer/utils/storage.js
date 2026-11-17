// Simple localStorage wrapper for authentication
const AUTH_KEY = 'orient_trans_auth';

export const getStoredAuth = () => {
  try {
    const stored = localStorage.getItem(AUTH_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch (error) {
    console.error('Error reading auth from storage:', error);
    return null;
  }
};

export const setStoredAuth = (authData) => {
  try {
    localStorage.setItem(AUTH_KEY, JSON.stringify(authData));
  } catch (error) {
    console.error('Error saving auth to storage:', error);
  }
};

export const clearStoredAuth = () => {
  try {
    localStorage.removeItem(AUTH_KEY);
  } catch (error) {
    console.error('Error clearing auth from storage:', error);
  }
};


