import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated
} from 'react-native';
import { useTheme } from './ThemeContext';

const ThemeToggle = ({ style, size = 'medium', showLabel = false }) => {
  const { theme, toggleTheme, isDark } = useTheme();
  
  const animatedValue = React.useRef(new Animated.Value(isDark ? 1 : 0)).current;
  
  React.useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: isDark ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [isDark, animatedValue]);

  const sizes = {
    small: {
      container: 40,
      icon: 16,
      text: 12,
    },
    medium: {
      container: 48,
      icon: 20,
      text: 14,
    },
    large: {
      container: 56,
      icon: 24,
      text: 16,
    }
  };

  const currentSize = sizes[size];

  const containerStyle = {
    width: currentSize.container,
    height: currentSize.container,
    borderRadius: currentSize.container / 2,
  };

  const iconStyle = {
    fontSize: currentSize.icon,
  };

  const textStyle = {
    fontSize: currentSize.text,
  };

  const backgroundColorInterpolation = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [theme.colors.surface, theme.colors.primary],
  });

  const borderColorInterpolation = animatedValue.interpolate({
    inputRange: [0, 1], 
    outputRange: [theme.colors.border, theme.colors.primary],
  });

  return (
    <View style={[styles.wrapper, style]}>
      <TouchableOpacity
        style={[
          styles.container,
          containerStyle,
          {
            borderColor: theme.colors.border,
            shadowColor: theme.colors.shadow,
          }
        ]}
        onPress={toggleTheme}
        activeOpacity={0.8}
      >
        <Animated.View
          style={[
            styles.animatedContainer,
            containerStyle,
            {
              backgroundColor: backgroundColorInterpolation,
              borderColor: borderColorInterpolation,
            }
          ]}
        >
          <Text style={[styles.icon, iconStyle]}>
            {isDark ? '🌙' : '☀️'}
          </Text>
        </Animated.View>
      </TouchableOpacity>
      
      {showLabel && (
        <Text style={[styles.label, textStyle, { color: theme.colors.textSecondary }]}>
          {isDark ? 'Dark' : 'Light'}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
  },
  container: {
    borderWidth: 2,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  animatedContainer: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  icon: {
    textAlign: 'center',
    lineHeight: 20,
  },
  label: {
    marginTop: 4,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default ThemeToggle;