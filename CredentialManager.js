/**
 * Enhanced Credential Manager for Facebook Auto-Post
 * Uses native cookie capture and client-side fb_dtsg extraction
 * Eliminates server dependency by handling all credential management locally
 */

import { Platform } from 'react-native';
import NetworkingService from './NetworkingService';
import * as SecureStore from 'expo-secure-store';

// Conditionally import CookieManager only on mobile platforms
let CookieManager = null;
if (Platform.OS !== 'web') {
  try {
    const Cookies = require('@react-native-cookies/cookies');
    CookieManager = Cookies?.default ?? Cookies;
    
    if (!CookieManager || typeof CookieManager.get !== 'function') {
      throw new Error('CookieManager native module not properly linked - get method not available');
    }
    
    console.log('✅ CookieManager imported and validated successfully');
  } catch (error) {
    console.error('❌ CookieManager import/validation failed:', error);
    console.error('❌ Make sure @react-native-cookies/cookies is properly linked and New Architecture is disabled');
    CookieManager = null;
  }
}

class CredentialManager {
  constructor() {
    this.networkingService = new NetworkingService();
    this.retryAttempts = 0;
    this.maxRetries = 5;
    
    // SecureStore keys for local credential storage
    this.CREDENTIALS_KEY = 'facebook_credentials';
    this.FB_DTSG_KEY = 'facebook_dtsg';
  }

  /**
   * Capture Facebook cookies using native CookieManager
   * This bypasses HttpOnly restrictions that JavaScript injection cannot handle
   */
  async captureCookiesNatively() {
    try {
      // Check if we're on web platform
      if (Platform.OS === 'web') {
        throw new Error('Cookie capture is not available on web platform. Please use the mobile app (Android/iOS) for Facebook login and posting functionality.');
      }

      // Check if CookieManager is available
      if (!CookieManager) {
        const errorMsg = `CookieManager not available. Platform: ${Platform.OS}. Make sure @react-native-cookies/cookies is properly installed and linked.`;
        console.error('❌', errorMsg);
        throw new Error(errorMsg);
      }

      console.log('🔍 Capturing Facebook cookies natively...');
      console.log('🔍 Platform:', Platform.OS);
      console.log('🔍 CookieManager available:', !!CookieManager);
      
      // Add small delay to ensure cookies are set after login
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Get all cookies for Facebook domains
      const facebookDomains = [
        'https://www.facebook.com',
        'https://m.facebook.com', 
        'https://facebook.com',
        'https://mbasic.facebook.com',
        'https://touch.facebook.com',
        '.facebook.com', // Try domain variations
        '.m.facebook.com',
        '.mbasic.facebook.com',
        '.touch.facebook.com'
      ];
      
      let allCookies = {};
      let totalCookiesFound = 0;
      
      for (const domain of facebookDomains) {
        try {
          console.log(`🔍 Checking cookies for domain: ${domain}`);
          const cookies = await CookieManager.get(domain);
          const cookieCount = Object.keys(cookies).length;
          console.log(`📊 Found ${cookieCount} cookies from ${domain}`);
          
          if (cookieCount > 0) {
            totalCookiesFound += cookieCount;
            allCookies = { ...allCookies, ...cookies };
            
            // Log cookie names (not values) for debugging
            console.log(`📝 Cookie names from ${domain}:`, Object.keys(cookies));
          }
        } catch (error) {
          console.log(`⚠️ Could not get cookies from ${domain}:`, error.message);
        }
      }
      
      console.log(`📊 Total cookies found across all domains: ${totalCookiesFound}`);
      
      console.log('📊 Total unique cookies captured:', Object.keys(allCookies).length, '(cookie values hidden for security)');
      
      // Check if we have any cookies at all
      if (Object.keys(allCookies).length === 0) {
        throw new Error('No cookies found. Make sure you are logged into Facebook in the WebView first.');
      }
      
      // Convert cookies to header format expected by server
      const cookieHeader = Object.entries(allCookies)
        .map(([name, cookie]) => {
          const value = typeof cookie === 'object' ? cookie.value : cookie;
          return `${name}=${value}`;
        })
        .join('; ');
      
      // Extract critical authentication info
      const c_user = allCookies.c_user?.value || allCookies.c_user;
      const xs = allCookies.xs?.value || allCookies.xs;
      const sb = allCookies.sb?.value || allCookies.sb;
      
      // Log which critical cookies we found
      console.log('🔍 Critical cookies check:', {
        'c_user found': !!c_user,
        'xs found': !!xs, 
        'sb found': !!sb,
        'c_user value': c_user ? `${c_user.toString().substring(0, 5)}...` : 'missing'
      });
      
      const credentials = {
        cookie_header: cookieHeader,
        av_value: c_user, // User ID from c_user cookie
        c_user: c_user,
        xs: xs,
        sb: sb,
        captured_at: new Date().toISOString(),
        capture_method: 'native_cookie_manager',
        cookie_count: Object.keys(allCookies).length
      };
      
      console.log('✅ Native cookie capture completed:', {
        hasCUser: !!c_user,
        hasXs: !!xs,
        hasSb: !!sb,
        cookieHeaderLength: cookieHeader.length,
        totalCookies: Object.keys(allCookies).length
      });
      
      return credentials;
      
    } catch (error) {
      console.error('❌ Native cookie capture failed:', error);
      throw new Error(`Cookie capture failed: ${error.message}`);
    }
  }

  /**
   * Extract fb_dtsg using NetworkingService (client-side)
   */
  async extractFbDtsgClientSide(cookieHeader) {
    try {
      console.log('🔍 Extracting fb_dtsg client-side...');
      
      const fbDtsg = await this.networkingService.extractFbDtsg(cookieHeader);
      
      if (fbDtsg) {
        console.log('✅ Successfully extracted fb_dtsg client-side');
        // Store fb_dtsg securely
        await SecureStore.setItemAsync(this.FB_DTSG_KEY, JSON.stringify({
          token: fbDtsg,
          extracted_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString() // 6 hours
        }));
        return fbDtsg;
      } else {
        console.log('⚠️ Could not extract fb_dtsg client-side');
        return null;
      }
    } catch (error) {
      console.error('❌ Client-side fb_dtsg extraction failed:', error);
      return null;
    }
  }

  /**
   * Store credentials securely using SecureStore
   */
  async storeCredentialsSecurely(credentials) {
    try {
      const credentialsData = {
        ...credentials,
        stored_at: new Date().toISOString()
      };
      
      await SecureStore.setItemAsync(this.CREDENTIALS_KEY, JSON.stringify(credentialsData));
      console.log('✅ Credentials stored securely in device');
      return true;
    } catch (error) {
      console.error('❌ Failed to store credentials securely:', error);
      return false;
    }
  }

  /**
   * Get stored credentials from SecureStore
   */
  async getStoredCredentials() {
    try {
      const credentialsString = await SecureStore.getItemAsync(this.CREDENTIALS_KEY);
      if (credentialsString) {
        const credentials = JSON.parse(credentialsString);
        console.log('📊 Retrieved stored credentials');
        return credentials;
      }
      return null;
    } catch (error) {
      console.error('❌ Failed to retrieve stored credentials:', error);
      return null;
    }
  }

  /**
   * Get normalized credentials for GroupsManager compatibility
   * Returns credentials in the format expected by GroupsManager
   */
  async getNormalizedCredentials() {
    try {
      const credentials = await this.getStoredCredentials();
      const fbDtsg = await this.getStoredFbDtsg();
      
      if (!credentials) {
        throw new Error('No stored credentials found');
      }
      
      // Normalize field names for compatibility
      return {
        cookieHeader: credentials.cookie_header,
        avValue: credentials.av_value,
        fbDtsg: fbDtsg,
        // Keep original fields for backward compatibility
        cookie_header: credentials.cookie_header,
        av_value: credentials.av_value,
        c_user: credentials.c_user,
        xs: credentials.xs,
        sb: credentials.sb
      };
    } catch (error) {
      console.error('Error getting normalized credentials:', error);
      throw error;
    }
  }

  /**
   * Get stored fb_dtsg token
   */
  async getStoredFbDtsg() {
    try {
      const dtsgString = await SecureStore.getItemAsync(this.FB_DTSG_KEY);
      if (dtsgString) {
        const dtsgData = JSON.parse(dtsgString);
        
        // Check if token is expired
        const expiresAt = new Date(dtsgData.expires_at);
        if (new Date() > expiresAt) {
          console.log('⚠️ Stored fb_dtsg token has expired');
          return null;
        }
        
        console.log('✅ Retrieved valid stored fb_dtsg token');
        return dtsgData.token;
      }
      return null;
    } catch (error) {
      console.error('❌ Failed to retrieve stored fb_dtsg:', error);
      return null;
    }
  }

  /**
   * Clear all stored credentials
   */
  async clearStoredCredentials() {
    try {
      await SecureStore.deleteItemAsync(this.CREDENTIALS_KEY);
      await SecureStore.deleteItemAsync(this.FB_DTSG_KEY);
      console.log('✅ All stored credentials cleared');
      return true;
    } catch (error) {
      console.error('❌ Failed to clear stored credentials:', error);
      return false;
    }
  }

  /**
   * Check if user is logged in by examining current page
   * Much simpler approach - just check for login indicators in URL/title
   */
  getLoginDetectionScript() {
    return `
      (function() {
        try {
          // Simple login detection based on URL and page content
          const isOnLoginPage = 
            window.location.href.includes('/login') ||
            window.location.href.includes('/checkpoint') ||
            window.location.pathname === '/login.php' ||
            document.querySelector('[data-testid="royal_login_form"]') ||
            document.querySelector('#loginform') ||
            document.title.toLowerCase().includes('log in');
          
          const isLoggedIn = !isOnLoginPage && (
            window.location.href.includes('facebook.com') &&
            !window.location.href.includes('login') &&
            (document.cookie.length > 100 || // Has substantial cookies
             document.querySelector('[data-testid="USER_MENU"]') || // Desktop user menu
             document.querySelector('[data-sigil]')) // Mobile FB elements
          );
          
          // Send status to React Native
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'LOGIN_STATUS',
            isLoggedIn: isLoggedIn,
            isOnLoginPage: isOnLoginPage,
            url: window.location.href,
            title: document.title,
            cookieLength: document.cookie.length
          }));
          
          console.log('📊 Login status:', {
            isLoggedIn: isLoggedIn,
            isOnLoginPage: isOnLoginPage,
            url: window.location.href
          });
          
        } catch (error) {
          console.error('❌ Login detection error:', error);
        }
      })();
      true;
    `;
  }

  /**
   * Process credentials entirely client-side (replaces server dependency)
   */
  async processCredentialsClientSide(credentials) {
    console.log('🔧 Processing credentials client-side...');
    
    try {
      // Store credentials securely
      const stored = await this.storeCredentialsSecurely(credentials);
      if (!stored) {
        throw new Error('Failed to store credentials securely');
      }
      
      // Extract fb_dtsg client-side
      const fbDtsg = await this.extractFbDtsgClientSide(credentials.cookie_header);
      
      return {
        success: true,
        message: 'Credentials processed and stored locally',
        hasFbDtsg: !!fbDtsg,
        userId: credentials.c_user
      };
      
    } catch (error) {
      console.error('❌ Failed to process credentials client-side:', error);
      
      return {
        success: false,
        message: `Client-side processing failed: ${error.message}`,
        error: error.toString()
      };
    }
  }

  /**
   * Main credential capture process
   * 1. User logs into Facebook in WebView
   * 2. We detect login completion
   * 3. We capture cookies natively (bypassing HttpOnly restrictions)  
   * 4. We send cookies to server for fb_dtsg computation
   */
  async performCredentialCapture() {
    console.log('🚀 Starting native credential capture process...');
    
    try {
      // Capture cookies using native CookieManager
      const credentials = await this.captureCookiesNatively();
      
      // Validate we have essential authentication cookies
      if (!credentials.c_user || !credentials.cookie_header) {
        throw new Error('Missing essential Facebook authentication cookies (c_user)');
      }
      
      console.log('✅ Essential cookies found, processing client-side...');
      
      // Process entirely client-side (no server needed)
      const result = await this.processCredentialsClientSide(credentials);
      
      if (result.success) {
        console.log('🎯 Credential capture completed successfully');
        return {
          success: true,
          message: 'Facebook credentials captured successfully',
          userId: credentials.c_user,
          capturedAt: credentials.captured_at
        };
      } else {
        throw new Error(result.message);
      }
      
    } catch (error) {
      console.error('❌ Credential capture failed:', error);
      console.error('❌ Error details:', {
        message: error.message,
        stack: error.stack,
        platform: Platform.OS,
        hasCookieManager: !!CookieManager
      });
      
      return {
        success: false,
        message: `Credential capture failed: ${error.message}`,
        error: error.toString(),
        details: {
          platform: Platform.OS,
          hasCookieManager: !!CookieManager,
          errorType: error.name || 'Unknown'
        }
      };
    }
  }

  /**
   * Get credential status from local storage (replaces server check)
   */
  async getCredentialStatus() {
    try {
      const credentials = await this.getStoredCredentials();
      const fbDtsg = await this.getStoredFbDtsg();
      
      if (!credentials || !credentials.c_user) {
        return {
          status: 'none',
          message: 'No credentials stored',
          hasCredentials: false,
          hasFbDtsg: false
        };
      }
      
      // Check if credentials are expired (6 hours)
      const storedAt = new Date(credentials.stored_at);
      const expiresAt = new Date(storedAt.getTime() + 6 * 60 * 60 * 1000);
      
      if (new Date() > expiresAt) {
        return {
          status: 'expired',
          message: 'Stored credentials have expired',
          hasCredentials: true,
          hasFbDtsg: !!fbDtsg,
          userId: credentials.c_user
        };
      }
      
      return {
        status: 'valid',
        message: 'Credentials are valid and ready for posting',
        hasCredentials: true,
        hasFbDtsg: !!fbDtsg,
        userId: credentials.c_user,
        lastUpdated: storedAt
      };
      
    } catch (error) {
      return {
        status: 'error',
        message: `Credential check failed: ${error.message}`,
        hasCredentials: false,
        hasFbDtsg: false
      };
    }
  }

  /**
   * Refresh fb_dtsg token if needed
   */
  async refreshFbDtsgIfNeeded() {
    try {
      const storedFbDtsg = await this.getStoredFbDtsg();
      if (storedFbDtsg) {
        console.log('✅ Valid fb_dtsg token available');
        return storedFbDtsg;
      }
      
      console.log('🔄 fb_dtsg token missing or expired, refreshing...');
      const credentials = await this.getStoredCredentials();
      if (!credentials || !credentials.cookie_header) {
        throw new Error('No stored credentials available for fb_dtsg refresh');
      }
      
      const newFbDtsg = await this.extractFbDtsgClientSide(credentials.cookie_header);
      if (!newFbDtsg) {
        throw new Error('Failed to refresh fb_dtsg token');
      }
      
      return newFbDtsg;
      
    } catch (error) {
      console.error('❌ Failed to refresh fb_dtsg:', error);
      throw error;
    }
  }
}

export default CredentialManager;