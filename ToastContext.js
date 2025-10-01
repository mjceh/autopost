import React, { createContext, useContext, useState, useEffect } from 'react';
import { useTheme } from './ThemeContext';
import {
  View,
  Text,
  Animated,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';

// Toast configuration
const TOAST_DURATION = 3000; // 3 seconds
const ANIMATION_DURATION = 300;
const MAX_TOASTS = 3;

// Toast types factory - creates types with theme colors
const createToastTypes = (theme) => ({
  success: {
    backgroundColor: theme.colors.success,
    icon: '✅',
    textColor: '#ffffff',
  },
  error: {
    backgroundColor: theme.colors.error, 
    icon: '❌',
    textColor: '#ffffff',
  },
  warning: {
    backgroundColor: theme.colors.warning,
    icon: '⚠️',
    textColor: '#ffffff',
  },
  info: {
    backgroundColor: theme.colors.info,
    icon: 'ℹ️',
    textColor: '#ffffff',
  },
});

// Create context
const ToastContext = createContext();

// Toast component
const Toast = ({ toast, onRemove }) => {
  const { theme } = useTheme();
  
  // Create themed styles  
  const styles = createStyles(theme);
  const slideAnim = React.useRef(new Animated.Value(-100)).current;
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  const TOAST_TYPES = createToastTypes(theme);
  const typeConfig = TOAST_TYPES[toast.type] || TOAST_TYPES.info;

  useEffect(() => {
    // Slide in animation
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: ANIMATION_DURATION,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: ANIMATION_DURATION,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto remove timer
    const timer = setTimeout(() => {
      handleRemove();
    }, toast.duration || TOAST_DURATION);

    return () => clearTimeout(timer);
  }, []);

  const handleRemove = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: ANIMATION_DURATION,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: ANIMATION_DURATION,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onRemove(toast.id);
    });
  };

  const handlePress = () => {
    if (toast.onPress) {
      toast.onPress();
    }
    handleRemove();
  };

  return (
    <Animated.View
      style={[
        styles.toast,
        {
          backgroundColor: typeConfig.backgroundColor,
          transform: [{ translateY: slideAnim }],
          opacity: fadeAnim,
        },
      ]}
    >
      <TouchableOpacity
        style={styles.toastContent}
        onPress={toast.onPress ? handlePress : handleRemove}
        activeOpacity={0.9}
      >
        <Text style={styles.toastIcon}>{typeConfig.icon}</Text>
        <View style={styles.toastTextContainer}>
          {toast.title && (
            <Text style={[styles.toastTitle, { color: typeConfig.textColor }]}>
              {toast.title}
            </Text>
          )}
          <Text style={[styles.toastMessage, { color: typeConfig.textColor }]}>
            {toast.message}
          </Text>
        </View>
        {toast.dismissible !== false && (
          <TouchableOpacity style={styles.closeButton} onPress={handleRemove}>
            <Text style={[styles.closeButtonText, { color: typeConfig.textColor }]}>
              ×
            </Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

// Toast provider component
export const ToastProvider = ({ children }) => {
  const { theme } = useTheme();
  
  // Create themed styles
  const styles = createStyles(theme);
  const [toasts, setToasts] = useState([]);

  const showToast = (options) => {
    const id = Date.now() + Math.random();
    const newToast = {
      id,
      type: 'info',
      duration: TOAST_DURATION,
      dismissible: true,
      ...options,
    };

    setToasts(prev => {
      const updatedToasts = [newToast, ...prev.slice(0, MAX_TOASTS - 1)];
      return updatedToasts;
    });

    return id;
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  };

  const clearAllToasts = () => {
    setToasts([]);
  };

  // Convenience methods for different toast types
  const success = (message, options = {}) => {
    return showToast({
      type: 'success',
      message,
      ...options,
    });
  };

  const error = (message, options = {}) => {
    return showToast({
      type: 'error',
      message,
      duration: 5000, // Longer duration for errors
      ...options,
    });
  };

  const warning = (message, options = {}) => {
    return showToast({
      type: 'warning',
      message,
      ...options,
    });
  };

  const info = (message, options = {}) => {
    return showToast({
      type: 'info',
      message,
      ...options,
    });
  };

  const value = {
    showToast,
    removeToast,
    clearAllToasts,
    success,
    error,
    warning,
    info,
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      
      {/* Toast container */}
      <View style={styles.toastContainer} pointerEvents="box-none">
        {toasts.map(toast => (
          <Toast
            key={toast.id}
            toast={toast}
            onRemove={removeToast}
          />
        ))}
      </View>
    </ToastContext.Provider>
  );
};

// Hook to use toast
export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

const createStyles = (theme) => StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    zIndex: 9999,
  },
  toast: {
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: theme?.colors?.shadowDark || '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  toastContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  toastIcon: {
    fontSize: 18,
    marginRight: 12,
  },
  toastTextContainer: {
    flex: 1,
  },
  toastTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  toastMessage: {
    fontSize: 14,
    lineHeight: 20,
  },
  closeButton: {
    marginLeft: 8,
    padding: 4,
  },
  closeButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default ToastContext;