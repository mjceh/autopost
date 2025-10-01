import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
} from 'react-native';
// Removed colors.js import - now using ThemeContext only
import { useTheme } from '../ThemeContext';
import { useConfirmation } from '../useConfirmation';

// Design system constants
const spacing = {
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32
};
const typography = {
  h2: { fontSize: 24, fontWeight: 'bold' },
  h4: { fontSize: 18, fontWeight: '600' },
  body: { fontSize: 16 },
  bodySemibold: { fontSize: 16, fontWeight: '600' },
  button: { fontSize: 16, fontWeight: '600' },
  caption: { fontSize: 14 }
};
const borderRadius = {
  sm: 4, md: 8, lg: 12, xl: 16
};
const shadows = {
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2
  }
};

const SettingsScreen = ({ navigation, userInfo, onLogout }) => {
  const { theme, isDark, toggleTheme } = useTheme();
  const { confirmDanger, ConfirmationComponent } = useConfirmation();
  
  // Create themed styles
  const styles = createStyles(theme);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [autoRetryEnabled, setAutoRetryEnabled] = useState(false);

  const handleLogout = async () => {
    const confirmed = await confirmDanger({
      title: "Logout",
      message: "Are you sure you want to logout? This will clear all stored credentials and data.",
      confirmText: "Logout",
      icon: "🚪",
    });
    
    if (confirmed && onLogout) {
      onLogout();
    }
  };

  const handleClearData = async () => {
    const confirmed = await confirmDanger({
      title: "Clear All Data",
      message: "This will permanently delete all your groups, drafts, and settings. This action cannot be undone.",
      confirmText: "Clear Data",
      icon: "⚠️",
    });
    
    if (confirmed) {
      Alert.alert('Data Cleared', 'All app data has been cleared.');
      // Handle actual data clearing logic here
    }
  };

  const showAbout = () => {
    Alert.alert(
      'About Facebook Auto-Post',
      'Version 1.0.0\n\nA professional tool for posting to multiple Facebook groups efficiently.\n\nBuilt with React Native and Expo.',
      [{ text: 'OK' }]
    );
  };

  const showHelp = () => {
    Alert.alert(
      'Help & Support',
      'Facebook Posting Limits:\n\n• Maximum 20 posts per hour\n• Avoid posting identical content\n• Use varied post timing\n• Respect group rules\n\nFor support, contact: support@example.com',
      [{ text: 'OK' }]
    );
  };

  const SettingItem = ({ icon, title, subtitle, onPress, children, destructive = false }) => (
    <TouchableOpacity
      style={[styles.settingItem, { backgroundColor: theme.colors.surface }]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={styles.settingIcon}>
        <Text style={styles.settingIconText}>{icon}</Text>
      </View>
      
      <View style={styles.settingContent}>
        <Text style={[
          styles.settingTitle,
          { color: destructive ? theme.colors.error : theme.colors.text }
        ]}>
          {title}
        </Text>
        {subtitle && (
          <Text style={[styles.settingSubtitle, { color: theme.colors.textSecondary }]}>
            {subtitle}
          </Text>
        )}
      </View>
      
      {children && (
        <View style={styles.settingAction}>
          {children}
        </View>
      )}
      
      {onPress && !children && (
        <View style={styles.settingArrow}>
          <Text style={[styles.settingArrowText, { color: theme.colors.textTertiary }]}>
            →
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const SettingSection = ({ title, children }) => (
    <View style={styles.settingSection}>
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
        {title}
      </Text>
      <View style={styles.sectionContent}>
        {children}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <StatusBar 
        backgroundColor={theme.colors.surface} 
        barStyle={isDark ? "light-content" : "dark-content"} 
      />
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
            Settings
          </Text>
          <Text style={[styles.headerSubtitle, { color: theme.colors.textSecondary }]}>
            Manage your app preferences and account
          </Text>
        </View>

        {/* Appearance Section */}
        <SettingSection title="Appearance">
          <SettingItem
            icon="🌙"
            title="Dark Mode"
            subtitle={isDark ? "Dark theme enabled" : "Light theme enabled"}
          >
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
              thumbColor={isDark ? theme.colors.secondary : theme.colors.surface}
            />
          </SettingItem>
        </SettingSection>

        {/* Posting Section */}
        <SettingSection title="Posting">
          <SettingItem
            icon="🔔"
            title="Notifications"
            subtitle="Get notified when posts complete"
          >
            <Switch
              value={notificationsEnabled}
              onValueChange={setNotificationsEnabled}
              trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
              thumbColor={notificationsEnabled ? theme.colors.secondary : theme.colors.surface}
            />
          </SettingItem>
          
          <SettingItem
            icon="🔄"
            title="Auto Retry Failed Posts"
            subtitle="Automatically retry failed posts after 5 minutes"
          >
            <Switch
              value={autoRetryEnabled}
              onValueChange={setAutoRetryEnabled}
              trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
              thumbColor={autoRetryEnabled ? theme.colors.secondary : theme.colors.surface}
            />
          </SettingItem>
        </SettingSection>

        {/* Account Section */}
        <SettingSection title="Account">
          {userInfo && (
            <SettingItem
              icon="👤"
              title="Logged in as"
              subtitle={`User ID: ${userInfo.userId || 'Unknown'}`}
            />
          )}
          
          <SettingItem
            icon="🔑"
            title="Login Status"
            subtitle={userInfo ? `Last login: ${userInfo.capturedAt ? new Date(userInfo.capturedAt).toLocaleDateString() : 'Recently'}` : 'Not logged in'}
          />
          
          <SettingItem
            icon="📊"
            title="Post History"
            subtitle="View your posting activity and results"
            onPress={() => Alert.alert('Feature Coming Soon', 'Post history will be available in the next update.')}
          />
          
          <SettingItem
            icon="📱"
            title="Export Data"
            subtitle="Export your groups and settings"
            onPress={() => Alert.alert('Feature Coming Soon', 'Data export will be available in the next update.')}
          />
        </SettingSection>

        {/* Help Section */}
        <SettingSection title="Help & Support">
          <SettingItem
            icon="❓"
            title="Help & FAQ"
            subtitle="Learn about Facebook posting limits and best practices"
            onPress={showHelp}
          />
          
          <SettingItem
            icon="ℹ️"
            title="About"
            subtitle="App version and information"
            onPress={showAbout}
          />
          
          <SettingItem
            icon="📧"
            title="Contact Support"
            subtitle="Get help with issues or questions"
            onPress={() => Alert.alert('Contact Support', 'Email: support@example.com\n\nWe typically respond within 24 hours.')}
          />
        </SettingSection>

        {/* Danger Zone */}
        <SettingSection title="Danger Zone">
          <SettingItem
            icon="🗑️"
            title="Clear All Data"
            subtitle="Delete all groups, drafts, and settings"
            onPress={handleClearData}
            destructive
          />
          
          <SettingItem
            icon="🚪"
            title="Logout"
            subtitle="Sign out and clear credentials"
            onPress={handleLogout}
            destructive
          />
        </SettingSection>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.colors.textTertiary }]}>
            Facebook Auto-Post v1.0.0
          </Text>
          <Text style={[styles.footerText, { color: theme.colors.textTertiary }]}>
            Made with ❤️ for social media professionals
          </Text>
        </View>

        {/* Spacing for safe area */}
        <View style={{ height: spacing.xl }} />
      </ScrollView>
      
      <ConfirmationComponent />
    </SafeAreaView>
  );
};

const createStyles = (theme) => StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  header: {
    padding: spacing.lg,
    ...shadows.small,
  },
  headerTitle: {
    ...typography.h2,
    marginBottom: spacing.xs,
  },
  headerSubtitle: {
    ...typography.caption,
  },
  settingSection: {
    marginHorizontal: spacing.md,
    marginVertical: spacing.md,
  },
  sectionTitle: {
    ...typography.h4,
    marginBottom: spacing.md,
    marginLeft: spacing.sm,
  },
  sectionContent: {
    backgroundColor: 'transparent',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    marginBottom: spacing.sm,
    borderRadius: borderRadius.lg,
    ...shadows.small,
  },
  settingIcon: {
    width: 32,
    alignItems: 'center',
    marginRight: spacing.md,
  },
  settingIconText: {
    fontSize: 20,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    ...typography.bodySemibold,
    marginBottom: spacing.xs,
  },
  settingSubtitle: {
    ...typography.caption,
    lineHeight: 18,
  },
  settingAction: {
    marginLeft: spacing.md,
  },
  settingArrow: {
    marginLeft: spacing.md,
  },
  settingArrowText: {
    ...typography.h4,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  footerText: {
    ...typography.caption,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
});

export default SettingsScreen;