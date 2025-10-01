import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar, Platform, View, ActivityIndicator } from 'react-native';
import { ThemeProvider, useTheme } from './ThemeContext';
import { ToastProvider } from './ToastContext';
import { SelectedGroupsProvider } from './SelectedGroupsContext';
import TabNavigator from './TabNavigator';
import LoginScreen from './screens/LoginScreen';
import CredentialManager from './CredentialManager';

// Main App component with authentication flow
function AppContent() {
  const { theme } = useTheme();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [userInfo, setUserInfo] = useState(null);

  const credentialManager = new CredentialManager();

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      console.log('🔍 Checking authentication status...');
      
      const status = await credentialManager.getCredentialStatus();
      console.log('📊 Auth status:', status);
      
      if (status.status === 'valid' && status.hasCredentials && status.hasFbDtsg) {
        console.log('✅ User is authenticated');
        setUserInfo({
          userId: status.userId,
          lastUpdated: status.lastUpdated
        });
        setIsAuthenticated(true);
      } else {
        console.log('❌ No valid authentication found');
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error('❌ Auth check failed:', error);
      setIsAuthenticated(false);
    } finally {
      setIsCheckingAuth(false);
    }
  };

  const handleLoginSuccess = (loginData) => {
    console.log('🎯 Login successful:', loginData);
    setUserInfo(loginData);
    setIsAuthenticated(true);
  };

  const handleLogout = async () => {
    try {
      await credentialManager.clearStoredCredentials();
      setIsAuthenticated(false);
      setUserInfo(null);
      console.log('🚪 User logged out');
    } catch (error) {
      console.error('❌ Logout error:', error);
    }
  };

  // Show loading screen while checking authentication
  if (isCheckingAuth) {
    return (
      <View style={{ 
        flex: 1, 
        justifyContent: 'center', 
        alignItems: 'center', 
        backgroundColor: theme.colors.background 
      }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar 
        backgroundColor={theme.colors.surface}
        barStyle={theme.name === 'dark' ? 'light-content' : 'dark-content'}
        translucent={false}
      />
      {isAuthenticated ? (
        <NavigationContainer>
          <TabNavigator userInfo={userInfo} onLogout={handleLogout} />
        </NavigationContainer>
      ) : (
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      )}
    </>
  );
}

// App wrapper with providers
export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <SelectedGroupsProvider>
          <AppContent />
        </SelectedGroupsProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}