import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';

// Theme definitions
const themes = {
  light: {
    name: 'light',
    colors: {
      // Primary colors
      primary: '#6366f1',
      primaryDark: '#4f46e5',
      primaryLight: '#8b5cf6',
      secondary: '#10b981',
      
      // Background colors
      background: '#f8fafb',
      surface: '#ffffff',
      surfaceSecondary: '#f1f5f9',
      
      // Text colors
      text: '#1a1a1a',
      textSecondary: '#64748b',
      textTertiary: '#94a3b8',
      
      // Border colors
      border: '#e2e8f0',
      borderSecondary: '#cbd5e1',
      
      // Status colors
      success: '#10b981',
      warning: '#f59e0b',
      error: '#ef4444',
      info: '#3b82f6',
      
      // Card colors
      card: '#ffffff',
      cardHover: '#f8fafc',
      
      // Input colors
      input: '#f8fafb',
      inputBorder: '#e2e8f0',
      inputFocus: '#6366f1',
      
      // Button colors
      buttonPrimary: '#6366f1',
      buttonSecondary: '#e3f2fd',
      buttonDanger: '#fee2e2',
      buttonSuccess: '#dcfce7',
      
      // Selection colors
      selection: '#6366f1',
      selectionLight: '#e0e7ff',
      
      // Shadow
      shadow: 'rgba(0, 0, 0, 0.08)',
      shadowDark: 'rgba(0, 0, 0, 0.15)',
    }
  },
  dark: {
    name: 'dark',
    colors: {
      // Primary colors
      primary: '#8b5cf6',
      primaryDark: '#7c3aed',
      primaryLight: '#a78bfa',
      secondary: '#22c55e',
      
      // Background colors
      background: '#0f172a',
      surface: '#1e293b',
      surfaceSecondary: '#334155',
      
      // Text colors
      text: '#f1f5f9',
      textSecondary: '#cbd5e1',
      textTertiary: '#94a3b8',
      
      // Border colors
      border: '#334155',
      borderSecondary: '#475569',
      
      // Status colors
      success: '#22c55e',
      warning: '#fbbf24',
      error: '#f87171',
      info: '#60a5fa',
      
      // Card colors
      card: '#1e293b',
      cardHover: '#334155',
      
      // Input colors
      input: '#334155',
      inputBorder: '#475569',
      inputFocus: '#8b5cf6',
      
      // Button colors
      buttonPrimary: '#8b5cf6',
      buttonSecondary: '#1e293b',
      buttonDanger: '#374151',
      buttonSuccess: '#1f2937',
      
      // Selection colors
      selection: '#8b5cf6',
      selectionLight: '#3730a3',
      
      // Shadow
      shadow: 'rgba(0, 0, 0, 0.3)',
      shadowDark: 'rgba(0, 0, 0, 0.5)',
    }
  }
};

// Create context
const ThemeContext = createContext();

// Theme provider component
export const ThemeProvider = ({ children }) => {
  const [currentTheme, setCurrentTheme] = useState('light');
  const [isLoading, setIsLoading] = useState(true);

  // Load saved theme on app start
  useEffect(() => {
    loadSavedTheme();
  }, []);

  const loadSavedTheme = async () => {
    try {
      const savedTheme = await SecureStore.getItemAsync('app_theme');
      if (savedTheme && themes[savedTheme]) {
        setCurrentTheme(savedTheme);
      }
    } catch (error) {
      console.error('Error loading saved theme:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const saveTheme = async (themeName) => {
    try {
      await SecureStore.setItemAsync('app_theme', themeName);
    } catch (error) {
      console.error('Error saving theme:', error);
    }
  };

  const toggleTheme = async () => {
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    setCurrentTheme(newTheme);
    await saveTheme(newTheme);
  };

  const setTheme = async (themeName) => {
    if (themes[themeName]) {
      setCurrentTheme(themeName);
      await saveTheme(themeName);
    }
  };

  const theme = themes[currentTheme];

  const value = {
    theme,
    currentTheme,
    isLoading,
    toggleTheme,
    setTheme,
    isDark: currentTheme === 'dark',
    isLight: currentTheme === 'light',
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

// Hook to use theme
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

// Helper function to create themed styles
export const createThemedStyles = (styleFunction) => {
  return (theme) => styleFunction(theme);
};

export default ThemeContext;