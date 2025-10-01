/**
 * Web version of CredentialManager
 * Cookie capture is not available on web platform
 */

class CredentialManager {
  constructor() {
    this.networkingService = null;
  }

  /**
   * Web platforms cannot access native cookies
   * This method throws an appropriate error for web users
   */
  async captureCookiesNatively() {
    throw new Error('Cookie capture is not available on web platform. Please use the mobile app (Android/iOS) built with EAS Dev Client for Facebook login and posting functionality.');
  }

  /**
   * Not supported on web platform
   */
  async performCredentialCapture() {
    throw new Error('Credential capture requires native cookie access. Please use the mobile app built with EAS Dev Client.');
  }

  /**
   * Not supported on web platform  
   */
  async getStoredCredentials() {
    throw new Error('Facebook credentials are only available on mobile platforms with EAS Dev Client builds.');
  }

  /**
   * Not supported on web platform
   */
  async clearStoredCredentials() {
    throw new Error('Credential management is only available on mobile platforms.');
  }
}

export default CredentialManager;