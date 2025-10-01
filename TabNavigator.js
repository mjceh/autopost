import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from './ThemeContext'; // Using ThemeContext instead of colors.js
import { useSelectedGroups } from './SelectedGroupsContext';

// Import screen components
import GroupsScreen from './screens/GroupsScreen';
import ComposeScreen from './screens/ComposeScreen';
import PostScreen from './screens/PostScreen';
import SettingsScreen from './screens/SettingsScreen';

const Tab = createBottomTabNavigator();

const TabIcon = ({ emoji, focused, theme }) => {
  const styles = createStyles(theme);
  return (
    <View style={[styles.iconContainer, focused && styles.iconContainerFocused]}>
      <Text style={[styles.iconText, focused && styles.iconTextFocused]}>
        {emoji}
      </Text>
    </View>
  );
};

// Design tokens for TabNavigator
const spacing = { xs: 4, sm: 8, md: 16 };
const typography = {
  smallSemibold: { fontSize: 12, fontWeight: '600', lineHeight: 16 }
};

const TabNavigator = ({ userInfo, onLogout }) => {
  const { theme } = useTheme();
  const { selectedCount } = useSelectedGroups();
  
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: createStyles(theme).tabBar,
        tabBarLabelStyle: createStyles(theme).tabBarLabel,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textTertiary,
        tabBarItemStyle: createStyles(theme).tabBarItem,
        tabBarBadgeStyle: createStyles(theme).tabBarBadge,
      }}
    >
      <Tab.Screen
        name="Groups"
        component={GroupsScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="👥" focused={focused} theme={theme} />
          ),
          tabBarLabel: 'Groups',
        }}
      />
      <Tab.Screen
        name="Compose"
        component={ComposeScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="✍️" focused={focused} theme={theme} />
          ),
          tabBarLabel: 'Compose',
          tabBarBadge: selectedCount > 0 ? selectedCount : undefined,
        }}
      />
      <Tab.Screen
        name="Post"
        component={PostScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="🚀" focused={focused} theme={theme} />
          ),
          tabBarLabel: 'Post',
          tabBarBadge: selectedCount > 0 ? selectedCount : undefined,
        }}
      />
      <Tab.Screen
        name="Settings"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="⚙️" focused={focused} theme={theme} />
          ),
          tabBarLabel: 'Settings',
        }}
      >
        {() => <SettingsScreen userInfo={userInfo} onLogout={onLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
};

// Create themed styles
const createStyles = (theme) => StyleSheet.create({
  tabBar: {
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingBottom: spacing.sm,
    paddingTop: spacing.sm,
    height: 80,
  },
  tabBarLabel: {
    ...typography.smallSemibold,
    marginTop: 4,
  },
  tabBarItem: {
    paddingVertical: spacing.xs,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  iconContainerFocused: {
    backgroundColor: theme.colors.primary + '20', // 20% opacity
  },
  iconText: {
    fontSize: 18,
  },
  iconTextFocused: {
    fontSize: 20,
  },
  tabBarBadge: {
    backgroundColor: theme.colors.success,
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
    minWidth: 18,
    height: 18,
  },
});

export default TabNavigator;