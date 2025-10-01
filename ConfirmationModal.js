import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { useTheme } from './ThemeContext';

const { width } = Dimensions.get('window');

const ConfirmationModal = ({
  visible,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  type = 'default', // 'default', 'danger', 'warning'
  icon,
  children,
}) => {
  const { theme } = useTheme();
  
  // Create themed styles
  const styles = createStyles(theme);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const scaleAnim = React.useRef(new Animated.Value(0.8)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.8,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const getTypeConfig = () => {
    switch (type) {
      case 'danger':
        return {
          confirmButtonColor: theme.colors.error,
          confirmTextColor: '#ffffff',
          iconColor: theme.colors.error,
          defaultIcon: '⚠️',
        };
      case 'warning':
        return {
          confirmButtonColor: theme.colors.warning,
          confirmTextColor: '#ffffff',
          iconColor: theme.colors.warning,
          defaultIcon: '⚠️',
        };
      default:
        return {
          confirmButtonColor: theme.colors.primary,
          confirmTextColor: '#ffffff',
          iconColor: theme.colors.primary,
          defaultIcon: '❓',
        };
    }
  };

  const typeConfig = getTypeConfig();

  const handleBackdropPress = () => {
    if (onCancel) {
      onCancel();
    }
  };

  const handleConfirm = () => {
    if (onConfirm) {
      onConfirm();
    }
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
    }
  };

  if (!visible) {
    return null;
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={handleCancel}
    >
      <Animated.View 
        style={[
          styles.overlay,
          {
            opacity: fadeAnim,
          }
        ]}
      >
        <TouchableOpacity 
          style={styles.backdrop}
          activeOpacity={1}
          onPress={handleBackdropPress}
        >
          <Animated.View
            style={[
              styles.modal,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                transform: [{ scale: scaleAnim }],
              }
            ]}
            onStartShouldSetResponder={() => true}
          >
            {/* Icon */}
            {(icon || typeConfig.defaultIcon) && (
              <View style={styles.iconContainer}>
                <Text style={[
                  styles.icon,
                  { color: typeConfig.iconColor }
                ]}>
                  {icon || typeConfig.defaultIcon}
                </Text>
              </View>
            )}

            {/* Title */}
            {title && (
              <Text style={[
                styles.title,
                { color: theme.colors.text }
              ]}>
                {title}
              </Text>
            )}

            {/* Message */}
            {message && (
              <Text style={[
                styles.message,
                { color: theme.colors.textSecondary }
              ]}>
                {message}
              </Text>
            )}

            {/* Custom content */}
            {children && (
              <View style={styles.customContent}>
                {children}
              </View>
            )}

            {/* Actions */}
            <View style={styles.actions}>
              <TouchableOpacity
                style={[
                  styles.button,
                  styles.cancelButton,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  }
                ]}
                onPress={handleCancel}
              >
                <Text style={[
                  styles.buttonText,
                  styles.cancelButtonText,
                  { color: theme.colors.textSecondary }
                ]}>
                  {cancelText}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.button,
                  styles.confirmButton,
                  {
                    backgroundColor: typeConfig.confirmButtonColor,
                  }
                ]}
                onPress={handleConfirm}
              >
                <Text style={[
                  styles.buttonText,
                  styles.confirmButtonText,
                  { color: typeConfig.confirmTextColor }
                ]}>
                  {confirmText}
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
};

const createStyles = (theme) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modal: {
    width: Math.min(width - 40, 340),
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    shadowColor: theme?.colors?.shadowDark || '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  icon: {
    fontSize: 48,
    textAlign: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 24,
  },
  message: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  customContent: {
    marginBottom: 24,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  cancelButton: {
    borderWidth: 1,
  },
  confirmButton: {
    borderWidth: 0,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  cancelButtonText: {
    // Styling handled via color prop
  },
  confirmButtonText: {
    // Styling handled via color prop
  },
});

export default ConfirmationModal;