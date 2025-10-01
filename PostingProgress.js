/**
 * PostingProgress - Component for displaying real-time posting progress
 * Shows progress bar, current status, and posting results
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Animated,
  Alert,
  Linking
} from 'react-native';
import { useToast } from './ToastContext';

const PostingProgress = ({ 
  postingOrchestrator,
  isVisible,
  onClose,
  onStartPosting,
  groups = [],
  content = '',
  selectedImage = null,
  canStart = false
}) => {
  const toast = useToast();
  const [progress, setProgress] = useState(null);
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState(null);
  const [progressAnim] = useState(new Animated.Value(0));
  
  // Enhanced tracking state
  const startTimeRef = useRef(null);
  const timeIntervalRef = useRef(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [estimatedTimeRemaining, setEstimatedTimeRemaining] = useState(0);
  const [successRate, setSuccessRate] = useState(0);
  const [avgTimePerPost, setAvgTimePerPost] = useState(0);

  useEffect(() => {
    if (!postingOrchestrator) return;

    // Set up progress listener with enhanced calculations
    const progressCallback = (progressData) => {
      setProgress(progressData);
      
      // Update start time when posting begins
      if (progressData.status === 'processing' && !startTimeRef.current) {
        startTimeRef.current = Date.now();
        startElapsedTimer();
      }
      
      // Stop timer when posting completes or stops
      if (['completed', 'stopped', 'error'].includes(progressData.status)) {
        stopElapsedTimer();
      }
      
      // Calculate enhanced metrics with robustness guards
      const totalProcessed = (progressData.successful || 0) + (progressData.failed || 0);
      if (totalProcessed > 0) {
        const currentSuccessRate = Math.round(((progressData.successful || 0) / totalProcessed) * 100);
        setSuccessRate(currentSuccessRate);
        
        // Calculate average time per post and estimate remaining time
        if (startTimeRef.current && totalProcessed > 0) {
          const elapsed = Date.now() - startTimeRef.current;
          const avgTime = elapsed / totalProcessed;
          setAvgTimePerPost(avgTime);
          
          // Add robustness guards for total and remaining calculation
          const total = progressData.total || groups.length || 1;
          const remaining = Math.max(total - totalProcessed, 0);
          const estimatedRemaining = remaining > 0 ? Math.round((remaining * avgTime) / 1000) : 0;
          setEstimatedTimeRemaining(estimatedRemaining);
        }
      }
      
      // Animate progress bar
      if (progressData.percentage !== undefined) {
        Animated.timing(progressAnim, {
          toValue: progressData.percentage / 100,
          duration: 500,
          useNativeDriver: false,
        }).start();
      }
    };

    // Set up result listener
    const resultCallback = (resultData) => {
      setResults(prev => [...prev, resultData]);
    };

    postingOrchestrator.onProgress(progressCallback);
    postingOrchestrator.onResult(resultCallback);

    // Update status
    const updateStatus = () => {
      setStatus(postingOrchestrator.getStatus());
    };

    const statusInterval = setInterval(updateStatus, 1000);
    updateStatus();

    return () => {
      clearInterval(statusInterval);
      stopElapsedTimer();
      // Note: We don't remove callbacks as they're managed by the orchestrator
    };
  }, [postingOrchestrator]);

  /**
   * Start elapsed time tracking
   */
  const startElapsedTimer = () => {
    if (timeIntervalRef.current) {
      clearInterval(timeIntervalRef.current);
    }
    
    timeIntervalRef.current = setInterval(() => {
      if (startTimeRef.current) {
        setElapsedTime(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    }, 1000);
  };

  /**
   * Stop elapsed time tracking
   */
  const stopElapsedTimer = () => {
    if (timeIntervalRef.current) {
      clearInterval(timeIntervalRef.current);
      timeIntervalRef.current = null;
    }
  };

  /**
   * Reset enhanced tracking metrics
   */
  const resetMetrics = () => {
    startTimeRef.current = null;
    stopElapsedTimer();
    setElapsedTime(0);
    setEstimatedTimeRemaining(0);
    setSuccessRate(0);
    setAvgTimePerPost(0);
    setResults([]);
    setProgress(null);
  };

  /**
   * Start posting operation
   */
  const handleStartPosting = async () => {
    if (!canStart) {
      Alert.alert('Cannot Start', 'Please select groups and enter content first');
      return;
    }

    try {
      // Reset previous results and metrics
      resetMetrics();
      
      // Get selected group IDs
      const groupIds = groups.map(group => group.id);
      
      console.log(`🚀 Starting posting to ${groupIds.length} groups`);
      toast.info(`🚀 Starting to post to ${groupIds.length} groups...`);
      
      // Start posting
      const result = await postingOrchestrator.postToGroups(
        groupIds,
        content,
        selectedImage
      );
      
      console.log('✅ Posting completed:', result);
      
      // Show completion toast
      const { successful = 0, failed = 0, total = 0 } = result;
      if (failed === 0) {
        toast.success(`🎉 Successfully posted to all ${successful} groups!`);
      } else if (successful > 0) {
        toast.warning(`⚠️ Posted to ${successful} groups, ${failed} failed`);
      } else {
        toast.error(`❌ Posting failed for all ${total} groups`);
      }
      
    } catch (error) {
      console.error('❌ Posting failed:', error);
      toast.error(`Posting failed: ${error.message || 'An unexpected error occurred'}`);
    }
  };

  /**
   * Stop posting operation
   */
  const handleStopPosting = () => {
    Alert.alert(
      'Stop Posting',
      'Are you sure you want to stop the current posting operation?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Stop',
          style: 'destructive',
          onPress: () => {
            postingOrchestrator.stopPosting();
          }
        }
      ]
    );
  };

  /**
   * Skip current group
   */
  const handleSkipCurrent = () => {
    postingOrchestrator.skipCurrent();
  };

  /**
   * Render posting result item
   */
  const renderResultItem = ({ item }) => (
    <View style={[styles.resultItem, item.success ? styles.successItem : styles.failureItem]}>
      <View style={styles.resultHeader}>
        <Text style={styles.resultIcon}>
          {item.success ? '✅' : '❌'}
        </Text>
        <Text style={styles.resultGroup}>
          {groups.find(g => g.id === item.groupId)?.name || item.groupId}
        </Text>
        <Text style={styles.resultTime}>
          {new Date(item.timestamp).toLocaleTimeString()}
        </Text>
      </View>
      
      <Text style={styles.resultMessage}>{item.message}</Text>
      
      {item.postUrl && (
        <TouchableOpacity
          onPress={() => Linking.openURL(item.postUrl)}
          style={styles.postUrlContainer}
        >
          <Text style={styles.resultUrl}>📎 View Post</Text>
          <Text style={styles.postUrlText} numberOfLines={1}>{item.postUrl}</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  /**
   * Get status message and color
   */
  const getStatusInfo = () => {
    if (!progress) {
      return {
        message: 'Ready to start posting',
        color: '#666',
        showControls: false
      };
    }

    switch (progress.status) {
      case 'uploading_photo':
        return {
          message: 'Uploading photo to Facebook...',
          color: '#1877f2',
          showControls: false
        };
      case 'processing':
        return {
          message: progress.message || 'Posting to groups...',
          color: '#1877f2',
          showControls: true
        };
      case 'waiting':
        return {
          message: progress.message || 'Waiting between posts...',
          color: '#ff9800',
          showControls: true
        };
      case 'completed':
        return {
          message: 'Posting completed successfully!',
          color: '#4caf50',
          showControls: false
        };
      case 'stopped':
        return {
          message: 'Posting stopped by user',
          color: '#ff5722',
          showControls: false
        };
      case 'error':
        return {
          message: progress.message || 'Posting failed',
          color: '#f44336',
          showControls: false
        };
      default:
        return {
          message: 'Processing...',
          color: '#666',
          showControls: false
        };
    }
  };

  const statusInfo = getStatusInfo();
  const isPosting = status?.isPosting || false;
  const progressPercentage = progress?.percentage || 0;

  if (!isVisible) return null;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Posting Progress</Text>
        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
          <Text style={styles.closeButtonText}>×</Text>
        </TouchableOpacity>
      </View>

      {/* Status Section */}
      <View style={styles.statusSection}>
        <Text style={[styles.statusText, { color: statusInfo.color }]}>
          {statusInfo.message}
        </Text>

        {/* Progress Bar */}
        <View style={styles.progressBarContainer}>
          <View style={styles.progressBarBackground}>
            <Animated.View
              style={[
                styles.progressBarFill,
                {
                  width: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>
          <Text style={styles.progressText}>{progressPercentage}%</Text>
        </View>

        {/* Enhanced Progress Details */}
        {progress && (
          <View style={styles.progressDetails}>
            <View style={styles.progressRow}>
              <Text style={styles.progressDetail}>
                📊 {progress.processed || 0} / {progress.total || 0} groups
              </Text>
              <Text style={styles.progressDetail}>
                ✅ {progress.successful || 0} successful
              </Text>
              <Text style={styles.progressDetail}>
                ❌ {progress.failed || 0} failed
              </Text>
            </View>
            
            {/* Enhanced Metrics Row - Show during processing even if no successful posts yet */}
            {(progress?.status === 'processing' || progress?.status === 'waiting' || successRate > 0 || elapsedTime > 0) && (
              <View style={styles.progressRowSecondary}>
                {successRate > 0 && (
                  <Text style={styles.progressDetailSecondary}>
                    📈 {successRate}% success rate
                  </Text>
                )}
                {elapsedTime > 0 && (
                  <Text style={styles.progressDetailSecondary}>
                    ⏱️ {Math.floor(elapsedTime / 60)}:{(elapsedTime % 60).toString().padStart(2, '0')} elapsed
                  </Text>
                )}
                {estimatedTimeRemaining > 0 && progress?.status === 'processing' && (
                  <Text style={styles.progressDetailSecondary}>
                    🔮 ~{Math.floor(estimatedTimeRemaining / 60)}:{(estimatedTimeRemaining % 60).toString().padStart(2, '0')} remaining
                  </Text>
                )}
              </View>
            )}
          </View>
        )}

        {/* Waiting Timer */}
        {progress?.status === 'waiting' && progress.waitingSeconds && (
          <View style={styles.waitingTimer}>
            <Text style={styles.waitingText}>
              ⏰ Next post in {progress.waitingSeconds} seconds
            </Text>
          </View>
        )}
      </View>

      {/* Control Buttons */}
      <View style={styles.controlsSection}>
        {!isPosting ? (
          <TouchableOpacity
            style={[styles.startButton, !canStart && styles.disabledButton]}
            onPress={handleStartPosting}
            disabled={!canStart}
          >
            <Text style={styles.startButtonText}>
              🚀 Start Posting to {groups.length} Groups
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.postingControls}>
            <TouchableOpacity style={styles.stopButton} onPress={handleStopPosting}>
              <Text style={styles.stopButtonText}>🛑 Stop</Text>
            </TouchableOpacity>
            
            {statusInfo.showControls && (
              <TouchableOpacity style={styles.skipButton} onPress={handleSkipCurrent}>
                <Text style={styles.skipButtonText}>⏭️ Skip Current</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {!canStart && (
          <Text style={styles.cannotStartText}>
            ⚠️ Please select groups and enter content to start posting
          </Text>
        )}
      </View>

      {/* Results List */}
      {results.length > 0 && (
        <View style={styles.resultsSection}>
          <Text style={styles.resultsTitle}>
            Posting Results ({results.length})
          </Text>
          
          <FlatList
            data={results}
            renderItem={renderResultItem}
            keyExtractor={(item) => `${item.groupId}-${item.timestamp}`}
            style={styles.resultsList}
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    backgroundColor: '#f8f9fa',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ddd',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 18,
    color: '#666',
    fontWeight: 'bold',
  },
  statusSection: {
    padding: 16,
    backgroundColor: '#f8f9fa',
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  progressBarContainer: {
    marginBottom: 12,
  },
  progressBarBackground: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#1877f2',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  progressDetails: {
    marginTop: 8,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 6,
  },
  progressRowSecondary: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#e8e8e8',
  },
  progressDetail: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
  },
  progressDetailSecondary: {
    fontSize: 11,
    color: '#888',
    fontWeight: '500',
  },
  waitingTimer: {
    marginTop: 12,
    padding: 8,
    backgroundColor: '#fff3cd',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ffeaa7',
  },
  waitingText: {
    fontSize: 14,
    color: '#856404',
    textAlign: 'center',
    fontWeight: '500',
  },
  controlsSection: {
    padding: 16,
  },
  startButton: {
    backgroundColor: '#1877f2',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  startButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  postingControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: 12,
  },
  stopButton: {
    flex: 1,
    backgroundColor: '#dc3545',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  stopButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  skipButton: {
    flex: 1,
    backgroundColor: '#6c757d',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  skipButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  cannotStartText: {
    fontSize: 12,
    color: '#dc3545',
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
  resultsSection: {
    flex: 1,
    padding: 16,
    paddingTop: 0,
  },
  resultsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  resultsList: {
    flex: 1,
  },
  resultItem: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
  },
  successItem: {
    backgroundColor: '#d4edda',
    borderColor: '#c3e6cb',
  },
  failureItem: {
    backgroundColor: '#f8d7da',
    borderColor: '#f5c6cb',
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  resultIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  resultGroup: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  resultTime: {
    fontSize: 10,
    color: '#666',
  },
  resultMessage: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  postUrlContainer: {
    marginTop: 4,
    padding: 8,
    backgroundColor: '#f0f8ff',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#1877f2',
  },
  resultUrl: {
    fontSize: 12,
    color: '#1877f2',
    fontWeight: 'bold',
    marginBottom: 2,
  },
  postUrlText: {
    fontSize: 10,
    color: '#666',
    fontFamily: 'monospace',
  },
});

export default PostingProgress;