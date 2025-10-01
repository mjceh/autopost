import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
  Animated,
  Dimensions,
} from 'react-native';
import { WebView } from 'react-native-webview';
// Removed colors.js import - now using ThemeContext only
import { useTheme } from '../ThemeContext';
import CredentialManager from '../CredentialManager';

const { width: screenWidth } = Dimensions.get('window');

// Design system constants
const spacing = {
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32
};
const typography = {
  h1: { fontSize: 28, fontWeight: 'bold' },
  h2: { fontSize: 24, fontWeight: 'bold' },
  body: { fontSize: 16 },
  button: { fontSize: 16, fontWeight: '600' },
  small: { fontSize: 14 }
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
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 4
  },
  large: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8
  }
};

const LoginScreen = ({ onLoginSuccess }) => {
  const { theme, isDark } = useTheme();
  
  // Create themed styles
  const styles = createStyles(theme);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [showWebView, setShowWebView] = useState(false);
  const [loginProgress, setLoginProgress] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  
  const credentialManager = useRef(new CredentialManager());
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: false,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: false,
      }),
    ]).start();
  }, []);

  const startLogin = async () => {
    setIsLoading(true);
    setHasError(false);
    setLoadingMessage('🔐 Preparing secure Facebook login...');
    setLoginProgress(0);
    
    // Animate progress
    Animated.timing(progressAnim, {
      toValue: 0.3,
      duration: 1000,
      useNativeDriver: false,
    }).start();

    // Show webview after brief delay for UX
    setTimeout(() => {
      setLoadingMessage('🌐 Opening Facebook...');
      setShowWebView(true);
      
      Animated.timing(progressAnim, {
        toValue: 0.6,
        duration: 500,
        useNativeDriver: false,
      }).start();
    }, 1500);
  };


  const handleWebViewMessage = (event) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);
      console.log('📨 WebView message:', message);
      
      if (message.type === 'LOGIN_STATUS') {
        if (message.isLoggedIn) {
          setLoadingMessage('✅ Login detected! Waiting for cookies...');
          setLoginProgress(0.8);
          
          Animated.timing(progressAnim, {
            toValue: 0.8,
            duration: 300,
            useNativeDriver: false,
          }).start();
          
          // Wait longer for cookies to be properly set before capturing
          setTimeout(() => {
            setLoadingMessage('🔒 Capturing credentials...');
            setLoginProgress(0.9);
            
            Animated.timing(progressAnim, {
              toValue: 0.9,
              duration: 300,
              useNativeDriver: false,
            }).start();
            
            // Additional delay for cookie stabilization
            setTimeout(() => attemptCredentialCapture(), 2000);
          }, 3000);
        } else if (message.isOnLoginPage) {
          setLoadingMessage('📝 Please log into your Facebook account');
          setLoginProgress(0.7);
        }
      }
    } catch (error) {
      console.error('❌ Failed to parse WebView message:', error);
    }
  };

  const attemptCredentialCapture = async () => {
    setLoadingMessage('🔒 Securing your credentials...');
    
    try {
      console.log('🚀 Starting credential capture process...');
      
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: false,
      }).start();
      
      // Perform credential capture
      const result = await credentialManager.current.performCredentialCapture();
      
      if (result.success) {
        console.log('✅ Login successful:', result);
        setLoadingMessage('🎉 Success! Loading your app...');
        
        // Success animation and transition
        setTimeout(() => {
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 300,
            useNativeDriver: false,
          }).start(() => {
            onLoginSuccess({
              userId: result.userId,
              capturedAt: result.capturedAt
            });
          });
        }, 1000);
      } else {
        throw new Error(result.message || 'Credential capture failed');
      }
    } catch (error) {
      console.error('❌ Login error:', error);
      setHasError(true);
      setLoadingMessage('❌ Login failed. Please try again.');
      
      const newRetryCount = retryCount + 1;
      setRetryCount(newRetryCount);
      
      if (newRetryCount < 3) {
        setTimeout(() => {
          setHasError(false);
          setShowWebView(false);
          setIsLoading(false);
        }, 2000);
      } else {
        // Show error recovery after 3 attempts
        setTimeout(() => showErrorRecovery(), 2000);
      }
    }
  };

  const showErrorRecovery = () => {
    Alert.alert(
      'Login Assistance',
      'We\'re having trouble capturing your credentials. This might help:\n\n• Make sure you\'re fully logged into Facebook\n• Try clearing Facebook cookies and logging in again\n• Check your internet connection\n• Restart the app if needed',
      [
        { text: 'Try Again', onPress: () => resetLoginFlow() },
        { text: 'Start Over', onPress: () => resetLoginFlow(true) }
      ]
    );
  };

  const resetLoginFlow = (fullReset = false) => {
    setShowWebView(false);
    setIsLoading(false);
    setHasError(false);
    setLoadingMessage('');
    setLoginProgress(0);
    if (fullReset) {
      setRetryCount(0);
    }
    
    Animated.parallel([
      Animated.timing(progressAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: false,
      })
    ]).start();
  };

  if (showWebView && Platform.OS !== 'web') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <StatusBar 
          backgroundColor={theme.colors.surface} 
          barStyle={isDark ? "light-content" : "dark-content"} 
        />
        
        {/* WebView Header */}
        <View style={[styles.webViewHeader, { backgroundColor: theme.colors.surface }]}>
          <View style={styles.securityIndicator}>
            <Text style={styles.securityIcon}>🔒</Text>
            <Text style={[styles.securityText, { color: theme.colors.text }]}>
              Secure Facebook Login
            </Text>
          </View>
          <TouchableOpacity 
            style={styles.closeButton}
            onPress={() => resetLoginFlow()}
          >
            <Text style={[styles.closeButtonText, { color: theme.colors.textSecondary }]}>
              ✕
            </Text>
          </TouchableOpacity>
        </View>

        {/* Progress Bar */}
        <View style={[styles.progressContainer, { backgroundColor: theme.colors.background }]}>
          <Animated.View 
            style={[
              styles.progressBar, 
              { 
                backgroundColor: theme.colors.primary,
                width: progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%']
                })
              }
            ]} 
          />
        </View>

        {/* WebView */}
        <WebView
          source={{ uri: 'https://m.facebook.com/login' }}
          style={styles.webView}
          onMessage={handleWebViewMessage}
          injectedJavaScript={credentialManager.current.getLoginDetectionScript()}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          scalesPageToFit={true}
          allowsBackForwardNavigationGestures={false}
          mixedContentMode="compatibility"
          thirdPartyCookiesEnabled={true}
          sharedCookiesEnabled={true}
          incognito={false}
          cacheEnabled={true}
          userAgent="Mozilla/5.0 (Linux; Android 10; SM-G975F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.120 Mobile Safari/537.36"
          onLoadStart={() => {
            setLoadingMessage('🌐 Loading Facebook...');
          }}
          onLoadEnd={() => {
            setLoadingMessage('📝 Please log into your Facebook account');
            // Inject login detection script periodically
            setTimeout(() => {
              // Re-inject script to catch login state changes
            }, 2000);
          }}
          onNavigationStateChange={(navState) => {
            console.log('📍 Navigation changed:', navState.url);
            // Also detect login based on URL changes
            if (navState.url.includes('/home.php') || 
                navState.url.includes('facebook.com/') && !navState.url.includes('/login')) {
              console.log('📍 Detected login via navigation - URL indicates logged in state');
              // Trigger login detection
              setTimeout(() => {
                setLoadingMessage('✅ Login detected via navigation! Waiting for cookies...');
                setLoginProgress(0.8);
                
                Animated.timing(progressAnim, {
                  toValue: 0.8,
                  duration: 300,
                  useNativeDriver: false,
                }).start();
                
                setTimeout(() => attemptCredentialCapture(), 4000);
              }, 1000);
            }
          }}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            console.error('WebView error:', nativeEvent);
            setHasError(true);
            setLoadingMessage('❌ Failed to load Facebook. Check your connection.');
          }}
          renderLoading={() => (
            <View style={styles.webViewLoading}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text style={[styles.loadingText, { color: theme.colors.text }]}>
                Loading Facebook...
              </Text>
            </View>
          )}
        />

        {/* Loading Status */}
        {loadingMessage && (
          <View style={[styles.statusContainer, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.statusText, { color: theme.colors.text }]}>
              {loadingMessage}
            </Text>
            {!hasError && (
              <ActivityIndicator size="small" color={theme.colors.primary} style={styles.statusIndicator} />
            )}
          </View>
        )}
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <StatusBar 
          backgroundColor={theme.colors.surface} 
          barStyle={isDark ? "light-content" : "dark-content"} 
        />
        
        <Animated.View 
          style={[
            styles.loadingContainer,
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }]
            }
          ]}
        >
          <View style={[styles.brandedLoadingBox, { backgroundColor: theme.colors.surface }]}>
            {/* Facebook + App Logo */}
            <View style={styles.logoContainer}>
              <View style={[styles.facebookLogo, { backgroundColor: '#1877F2' }]}>
                <Text style={styles.facebookLogoText}>f</Text>
              </View>
              <Text style={styles.logoConnector}>+</Text>
              <View style={[styles.appLogo, { backgroundColor: theme.colors.primary + '20' }]}>
                <Text style={styles.appLogoText}>📱</Text>
              </View>
            </View>
            
            {/* Branded Progress */}
            <View style={styles.progressSection}>
              <Text style={[styles.brandedLoadingTitle, { color: theme.colors.text }]}>
                Facebook Auto-Post
              </Text>
              <Text style={[styles.brandedLoadingSubtitle, { color: theme.colors.textSecondary }]}>
                {loadingMessage}
              </Text>
              
              {/* Animated Progress Bar */}
              <View style={[styles.progressBarContainer, { backgroundColor: theme.colors.background }]}>
                <Animated.View 
                  style={[
                    styles.progressBarFill,
                    { 
                      backgroundColor: theme.colors.primary,
                      width: progressAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0%', '100%']
                      })
                    }
                  ]} 
                />
              </View>
              
              {/* Security badges */}
              <View style={styles.securityBadges}>
                <View style={styles.securityBadge}>
                  <Text style={styles.securityBadgeIcon}>🔒</Text>
                  <Text style={[styles.securityBadgeText, { color: theme.colors.textSecondary }]}>
                    Secure
                  </Text>
                </View>
                <View style={styles.securityBadge}>
                  <Text style={styles.securityBadgeIcon}>📱</Text>
                  <Text style={[styles.securityBadgeText, { color: theme.colors.textSecondary }]}>
                    Native
                  </Text>
                </View>
                <View style={styles.securityBadge}>
                  <Text style={styles.securityBadgeIcon}>⚡</Text>
                  <Text style={[styles.securityBadgeText, { color: theme.colors.textSecondary }]}>
                    Fast
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </Animated.View>
      </SafeAreaView>
    );
  }

  return (
    <Animated.View 
      style={[
        styles.container, 
        { 
          backgroundColor: theme.colors.background,
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }]
        }
      ]}
    >
      <SafeAreaView style={styles.safeArea}>
        <StatusBar 
          backgroundColor={theme.colors.surface} 
          barStyle={isDark ? "light-content" : "dark-content"} 
        />
        
        <View style={styles.content}>
          {/* Enhanced Logo/Icon */}
          <View style={[styles.mainLogoContainer, { backgroundColor: theme.colors.primary + '15' }]}>
            <View style={[styles.mainLogo, { backgroundColor: theme.colors.primary + '20' }]}>
              <Text style={styles.mainLogoIcon}>📱</Text>
            </View>
            {/* Security indicator */}
            <View style={styles.mainSecurityBadge}>
              <Text style={styles.mainSecurityIcon}>🔒</Text>
            </View>
          </View>

          {/* Enhanced Title */}
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Facebook Auto-Post
          </Text>
          
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Secure Facebook login with native credential protection
          </Text>

          {/* Enhanced Features */}
          <View style={styles.features}>
            <View style={[styles.feature, { backgroundColor: theme.colors.surface + '40' }]}>
              <Text style={styles.featureIcon}>🎯</Text>
              <Text style={[styles.featureText, { color: theme.colors.textSecondary }]}>
                Post to multiple groups simultaneously
              </Text>
            </View>
            
            <View style={[styles.feature, { backgroundColor: theme.colors.surface + '40' }]}>
              <Text style={styles.featureIcon}>📊</Text>
              <Text style={[styles.featureText, { color: theme.colors.textSecondary }]}>
                Track posting progress in real-time
              </Text>
            </View>
            
            <View style={[styles.feature, { backgroundColor: theme.colors.surface + '40' }]}>
              <Text style={styles.featureIcon}>🔒</Text>
              <Text style={[styles.featureText, { color: theme.colors.textSecondary }]}>
                Military-grade credential encryption
              </Text>
            </View>
          </View>

          {/* Enhanced Login Button */}
          <TouchableOpacity
            style={[styles.loginButton, { backgroundColor: theme.colors.primary }]}
            onPress={startLogin}
            activeOpacity={0.8}
          >
            <View style={styles.loginButtonContent}>
              <Text style={styles.loginButtonIcon}>🔗</Text>
              <Text style={styles.loginButtonText}>
                Connect Facebook Account
              </Text>
              <Text style={styles.loginButtonSecure}>Secure</Text>
            </View>
          </TouchableOpacity>

          {/* Enhanced Footer */}
          <View style={styles.footerContainer}>
            <Text style={[styles.footer, { color: theme.colors.textTertiary }]}>
              🛡️ Bank-level security • 🔐 Local storage only
            </Text>
            {hasError && (
              <TouchableOpacity onPress={() => setHasError(false)}>
                <Text style={[styles.errorText, { color: '#FF6B6B' }]}>
                  Had issues? Tap for help
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </SafeAreaView>
    </Animated.View>
  );
};

const createStyles = (theme) => StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  
  // Enhanced main logo
  mainLogoContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
    position: 'relative',
  },
  mainLogo: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainLogoIcon: {
    fontSize: 48,
  },
  mainSecurityBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainSecurityIcon: {
    fontSize: 16,
  },
  
  // Legacy logo (kept for compatibility)
  logoContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  logoIcon: {
    fontSize: 48,
  },
  title: {
    ...typography.h1,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  subtitle: {
    ...typography.body,
    textAlign: 'center',
    marginBottom: spacing.xl,
    lineHeight: 24,
  },
  features: {
    width: '100%',
    marginBottom: spacing.xl,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  featureIcon: {
    fontSize: 20,
    marginRight: spacing.md,
  },
  featureText: {
    ...typography.body,
    flex: 1,
  },
  loginButton: {
    width: '100%',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    marginBottom: spacing.lg,
    ...shadows.large,
    elevation: 8,
  },
  loginButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginButtonIcon: {
    fontSize: 18,
    marginRight: spacing.sm,
  },
  loginButtonText: {
    ...typography.button,
    color: 'white',
    fontSize: 16,
    flex: 1,
    textAlign: 'center',
  },
  loginButtonSecure: {
    ...typography.small,
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
  },
  footerContainer: {
    alignItems: 'center',
    marginTop: spacing.md,
  },
  footer: {
    ...typography.small,
    textAlign: 'center',
  },
  errorText: {
    ...typography.small,
    textAlign: 'center',
    marginTop: spacing.sm,
    textDecorationLine: 'underline',
  },
  
  // Enhanced Loading styles
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  
  // Branded loading box
  brandedLoadingBox: {
    padding: spacing.xl,
    borderRadius: borderRadius.xl,
    alignItems: 'center',
    minWidth: screenWidth * 0.8,
    maxWidth: 350,
    ...shadows.large,
    elevation: 12,
  },
  
  // Logo section for loading
  facebookLogo: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  facebookLogoText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  logoConnector: {
    fontSize: 20,
    marginHorizontal: spacing.md,
    color: '#666',
  },
  appLogo: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appLogoText: {
    fontSize: 24,
  },
  
  // Progress section
  progressSection: {
    width: '100%',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  brandedLoadingTitle: {
    ...typography.h2,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  brandedLoadingSubtitle: {
    ...typography.body,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  
  // Progress bar
  progressBarContainer: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  
  // Security badges
  securityBadges: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  securityBadge: {
    alignItems: 'center',
  },
  securityBadgeIcon: {
    fontSize: 20,
    marginBottom: spacing.xs,
  },
  securityBadgeText: {
    ...typography.small,
    fontSize: 12,
  },
  
  // WebView styles
  webViewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  securityIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  securityIcon: {
    fontSize: 16,
    marginRight: spacing.xs,
  },
  securityText: {
    ...typography.small,
    fontWeight: '600',
  },
  closeButton: {
    padding: spacing.sm,
  },
  closeButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  
  progressContainer: {
    height: 3,
    width: '100%',
  },
  progressBar: {
    height: '100%',
  },
  
  webView: {
    flex: 1,
  },
  webViewLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'white',
  },
  
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  statusText: {
    ...typography.small,
    textAlign: 'center',
  },
  statusIndicator: {
    marginLeft: spacing.sm,
  },
  
  // Legacy loading styles (kept for compatibility)
  loadingBox: {
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    minWidth: 250,
    ...shadows.large,
  },
  loadingText: {
    ...typography.body,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  captureButton: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    ...shadows.medium,
  },
  captureButtonText: {
    ...typography.button,
    color: 'white',
  },
});

export default LoginScreen;