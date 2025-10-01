/**
 * PostingOrchestrator - Manages Facebook Groups posting workflow
 * Handles queue management, progress tracking, and error handling
 * Replaces server-side posting logic with client-side implementation
 */

import NetworkingService from './NetworkingService';
import CredentialManager from './CredentialManager';

class PostingOrchestrator {
  constructor() {
    this.networkingService = new NetworkingService();
    this.credentialManager = new CredentialManager();
    
    // Posting state management
    this.currentRequest = null;
    this.isPosting = false;
    this.shouldStop = false;
    this.shouldSkipCurrent = false;
    
    // Progress tracking
    this.progressCallbacks = [];
    this.resultCallbacks = [];
    
    // Rate limiting configuration (from proxy-qwen.py)
    this.minDelay = 3000; // 3 seconds minimum
    this.maxDelay = 9000; // 9 seconds maximum
  }

  /**
   * Add progress update callback
   */
  onProgress(callback) {
    this.progressCallbacks.push(callback);
  }

  /**
   * Add result callback
   */
  onResult(callback) {
    this.resultCallbacks.push(callback);
  }

  /**
   * Notify progress listeners
   */
  notifyProgress(progress) {
    this.progressCallbacks.forEach(callback => {
      try {
        callback(progress);
      } catch (error) {
        console.error('Error in progress callback:', error);
      }
    });
  }

  /**
   * Notify result listeners
   */
  notifyResult(result) {
    this.resultCallbacks.forEach(callback => {
      try {
        callback(result);
      } catch (error) {
        console.error('Error in result callback:', error);
      }
    });
  }

  /**
   * Generate random delay between posts (anti-detection)
   */
  getRandomDelay() {
    return Math.floor(Math.random() * (this.maxDelay - this.minDelay + 1)) + this.minDelay;
  }

  /**
   * Stop current posting operation
   */
  stopPosting() {
    console.log('🛑 Stop posting requested');
    this.shouldStop = true;
  }

  /**
   * Skip current group posting
   */
  skipCurrent() {
    console.log('⏭️ Skip current group requested');
    this.shouldSkipCurrent = true;
  }

  /**
   * Main posting function - post to multiple Facebook groups
   */
  async postToGroups(groupIds, content, photosData = []) {
    if (this.isPosting) {
      throw new Error('Posting operation already in progress');
    }

    const requestId = `post_${Date.now()}`;
    this.currentRequest = requestId;
    this.isPosting = true;
    this.shouldStop = false;
    this.shouldSkipCurrent = false;

    console.log(`🚀 Starting posting operation ${requestId} to ${groupIds.length} groups`);

    try {
      // Get credentials and tokens
      const credentials = await this.credentialManager.getStoredCredentials();
      if (!credentials || !credentials.cookie_header || !credentials.c_user) {
        throw new Error('No valid credentials available. Please log in first.');
      }

      // Ensure we have a valid fb_dtsg token
      const fbDtsg = await this.credentialManager.refreshFbDtsgIfNeeded();
      if (!fbDtsg) {
        throw new Error('Could not obtain fb_dtsg token. Please try logging in again.');
      }

      console.log('✅ Credentials and fb_dtsg token ready');

      // Upload photos if provided
      let photoIds = [];
      if (photosData && photosData.length > 0) {
        console.log(`📸 Uploading ${photosData.length} photo(s)...`);
        
        for (let i = 0; i < photosData.length; i++) {
          const photoData = photosData[i];
          console.log(`📸 Uploading photo ${i + 1} of ${photosData.length}...`);
          
          this.notifyProgress({
            requestId,
            status: 'uploading_photos',
            message: `Uploading photo ${i + 1} of ${photosData.length} to Facebook...`,
            processed: 0,
            total: groupIds.length,
            photoProgress: {
              current: i + 1,
              total: photosData.length
            }
          });

          const photoId = await this.networkingService.uploadPhoto(
            photoData,
            fbDtsg,
            credentials.cookie_header
          );

          if (!photoId) {
            throw new Error(`Failed to upload photo ${i + 1} of ${photosData.length} to Facebook`);
          }

          photoIds.push(photoId);
          console.log(`✅ Photo ${i + 1} uploaded successfully: ${photoId}`);
          
          // Small delay between photo uploads to be respectful
          if (i < photosData.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }

        console.log(`✅ All ${photoIds.length} photos uploaded successfully`);
      }

      // Initialize progress tracking
      let successful = 0;
      let failed = 0;
      const results = [];

      this.notifyProgress({
        requestId,
        status: 'processing',
        message: 'Starting to post to groups...',
        processed: 0,
        total: groupIds.length,
        successful: 0,
        failed: 0,
        percentage: 0
      });

      // Post to each group
      for (let i = 0; i < groupIds.length; i++) {
        // Check for stop request
        if (this.shouldStop) {
          console.log('🛑 Posting stopped by user request');
          break;
        }

        const groupId = groupIds[i];
        console.log(`📮 Posting to group ${groupId} (${i + 1}/${groupIds.length})`);

        this.notifyProgress({
          requestId,
          status: 'processing',
          message: `Posting to group ${i + 1} of ${groupIds.length}...`,
          processed: i,
          total: groupIds.length,
          successful,
          failed,
          percentage: Math.floor((i / groupIds.length) * 100),
          currentGroup: groupId
        });

        // Check for skip current request
        if (this.shouldSkipCurrent) {
          console.log(`⏭️ Skipping group ${groupId} by user request`);
          this.shouldSkipCurrent = false;
          
          results.push({
            groupId,
            success: false,
            message: 'Skipped by user',
            timestamp: new Date().toISOString()
          });
          
          failed++;
          continue;
        }

        try {
          // Create post in group
          const result = await this.networkingService.createPost(
            groupId,
            content,
            photoIds,
            fbDtsg,
            credentials.c_user,
            credentials.cookie_header
          );

          if (result.success) {
            successful++;
            const postResult = {
              groupId,
              success: true,
              message: 'Post created successfully',
              postUrl: result.postUrl,
              timestamp: new Date().toISOString()
            };
            
            results.push(postResult);
            this.notifyResult(postResult);
            
            console.log(`✅ Successfully posted to group ${groupId}`);
          } else {
            failed++;
            const postResult = {
              groupId,
              success: false,
              message: 'Failed to create post',
              timestamp: new Date().toISOString()
            };
            
            results.push(postResult);
            this.notifyResult(postResult);
            
            console.log(`❌ Failed to post to group ${groupId}`);
          }

        } catch (error) {
          failed++;
          const postResult = {
            groupId,
            success: false,
            message: error.message || 'Unknown error occurred',
            timestamp: new Date().toISOString()
          };
          
          results.push(postResult);
          this.notifyResult(postResult);
          
          console.error(`❌ Error posting to group ${groupId}:`, error);
        }

        // Update progress
        this.notifyProgress({
          requestId,
          status: 'processing',
          message: `Completed ${i + 1} of ${groupIds.length} groups`,
          processed: i + 1,
          total: groupIds.length,
          successful,
          failed,
          percentage: Math.floor(((i + 1) / groupIds.length) * 100)
        });

        // Add delay between posts (except for last post)
        if (i < groupIds.length - 1 && !this.shouldStop) {
          const delay = this.getRandomDelay();
          console.log(`⏰ Waiting ${delay}ms before next post...`);
          
          this.notifyProgress({
            requestId,
            status: 'waiting',
            message: `Waiting ${Math.floor(delay/1000)} seconds before next post...`,
            processed: i + 1,
            total: groupIds.length,
            successful,
            failed,
            percentage: Math.floor(((i + 1) / groupIds.length) * 100),
            waitingSeconds: Math.floor(delay/1000)
          });

          await this.sleep(delay);
        }
      }

      // Final progress update
      const finalStatus = this.shouldStop ? 'stopped' : 'completed';
      this.notifyProgress({
        requestId,
        status: finalStatus,
        message: this.shouldStop ? 
          `Posting stopped. Completed ${successful + failed} of ${groupIds.length} groups` :
          `Posting completed. ${successful} successful, ${failed} failed`,
        processed: groupIds.length,
        total: groupIds.length,
        successful,
        failed,
        percentage: 100,
        results
      });

      console.log(`🎯 Posting operation ${requestId} completed:`, {
        total: groupIds.length,
        successful,
        failed,
        stopped: this.shouldStop
      });

      return {
        requestId,
        status: finalStatus,
        total: groupIds.length,
        successful,
        failed,
        results
      };

    } catch (error) {
      console.error(`❌ Posting operation ${requestId} failed:`, error);
      
      this.notifyProgress({
        requestId,
        status: 'error',
        message: error.message || 'Posting operation failed',
        error: error.toString()
      });

      throw error;

    } finally {
      this.isPosting = false;
      this.currentRequest = null;
      this.shouldStop = false;
      this.shouldSkipCurrent = false;
    }
  }

  /**
   * Get posting status
   */
  getStatus() {
    return {
      isPosting: this.isPosting,
      currentRequest: this.currentRequest,
      canStop: this.isPosting,
      canSkip: this.isPosting
    };
  }

  /**
   * Test posting to a single group (for debugging)
   */
  async testPostToGroup(groupId, content, photosData = []) {
    console.log(`🧪 Testing post to group ${groupId}`);
    
    try {
      const result = await this.postToGroups([groupId], content, photosData);
      console.log('✅ Test post completed:', result);
      return result;
    } catch (error) {
      console.error('❌ Test post failed:', error);
      throw error;
    }
  }

  /**
   * Validate credentials before posting
   */
  async validateCredentials() {
    try {
      const status = await this.credentialManager.getCredentialStatus();
      
      if (status.status !== 'valid') {
        return {
          valid: false,
          message: status.message,
          status: status.status
        };
      }

      // Try to refresh fb_dtsg to ensure it's working
      const fbDtsg = await this.credentialManager.refreshFbDtsgIfNeeded();
      if (!fbDtsg) {
        return {
          valid: false,
          message: 'Could not obtain fb_dtsg token',
          status: 'invalid_token'
        };
      }

      return {
        valid: true,
        message: 'Credentials are valid and ready for posting',
        userId: status.userId,
        hasFbDtsg: true
      };

    } catch (error) {
      return {
        valid: false,
        message: error.message || 'Credential validation failed',
        status: 'error'
      };
    }
  }

  /**
   * Clear all stored credentials
   */
  async clearCredentials() {
    try {
      await this.credentialManager.clearStoredCredentials();
      console.log('✅ All credentials cleared');
      return true;
    } catch (error) {
      console.error('❌ Failed to clear credentials:', error);
      return false;
    }
  }

  // Helper methods
  
  /**
   * Cancellable sleep that checks shouldStop periodically
   * Returns early if shouldStop becomes true during the delay
   */
  async sleep(ms) {
    const checkInterval = 500; // Check every 500ms
    const startTime = Date.now();
    
    while (Date.now() - startTime < ms) {
      // Check if we should stop immediately
      if (this.shouldStop) {
        console.log('🛑 Sleep interrupted by stop request');
        return;
      }
      
      // Calculate remaining time
      const remainingTime = ms - (Date.now() - startTime);
      
      // Wait for the shorter of checkInterval or remainingTime
      const waitTime = Math.min(checkInterval, remainingTime);
      
      if (waitTime > 0) {
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }
}

export default PostingOrchestrator;