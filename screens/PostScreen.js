import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Modal,
  ActivityIndicator,
  Platform,
  Linking,
  Switch,
} from "react-native";
import { useTheme } from "../ThemeContext";
import { useSelectedGroups } from "../SelectedGroupsContext";
import PostingOrchestrator from "../PostingOrchestrator";
import ForegroundPostingService from "../services/ForegroundPostingService";

// Design system constants
const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};
const typography = {
  h2: { fontSize: 24, fontWeight: "bold" },
  h3: { fontSize: 20, fontWeight: "bold" },
  h4: { fontSize: 18, fontWeight: "600" },
  body: { fontSize: 16 },
  bodySemibold: { fontSize: 16, fontWeight: "600" },
  captionSemibold: { fontSize: 14, fontWeight: "600" },
  caption: { fontSize: 14 },
  small: { fontSize: 12 },
  button: { fontSize: 16, fontWeight: "600" },
};
const borderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
};
const shadows = {
  small: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  large: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
  },
};

const PostScreen = ({ navigation, route }) => {
  const { theme, isDark } = useTheme();
  const { selectedGroups, selectedCount } = useSelectedGroups();

  // Create themed styles
  const styles = createStyles(theme);
  const [isPosting, setIsPosting] = useState(false);
  const [postingProgress, setPostingProgress] = useState([]);
  const [postingComplete, setPostingComplete] = useState(false);
  const [postingResults, setPostingResults] = useState(null);
  const [overallProgress, setOverallProgress] = useState(null);
  const [useBackgroundMode, setUseBackgroundMode] = useState(false);
  const [serviceStatus, setServiceStatus] = useState("checking");

  const postingOrchestrator = useRef(new PostingOrchestrator());
  const foregroundService = useRef(
    new ForegroundPostingService(postingOrchestrator.current),
  );

  const { content, selectedImages } = route.params || {};

  // Check service status on component mount
  useEffect(() => {
    const checkServiceStatus = () => {
      if (Platform.OS !== "android") {
        setServiceStatus("android-only");
        return;
      }

      if (global.foregroundServiceAvailable) {
        setServiceStatus("available");
      } else {
        setServiceStatus("unavailable");

        // Enhanced debug info
        console.log("🔍 Service Debug Info:", {
          globalAvailable: global.foregroundServiceAvailable,
          debugInfo: global.foregroundServiceDebug,
          platform: Platform.OS,
        });
      }
    };

    checkServiceStatus();
  }, []);

  // Extract foreground posting logic for reusability
  const executeForegroundPosting = async (
    groupIds,
    content,
    selectedImages,
  ) => {
    console.log("🔄 Using foreground posting...");
    const orchestrator = postingOrchestrator.current;

    // Clear existing listeners to prevent memory leaks
    orchestrator.progressCallbacks = [];
    orchestrator.resultCallbacks = [];

    // Set up progress tracking for overall status
    orchestrator.onProgress((progress) => {
      setOverallProgress(progress);

      // Update current group being processed
      if (progress.currentGroup) {
        const group = selectedGroups.find(
          (g) => g.id === progress.currentGroup,
        );
        if (group) {
          setPostingProgress((prev) => {
            const existing = prev.find(
              (p) => p.groupId === progress.currentGroup,
            );
            if (!existing) {
              return [
                ...prev,
                {
                  groupId: progress.currentGroup,
                  groupName: group.name,
                  status: "posting",
                  error: null,
                },
              ];
            }
            return prev;
          });
        }
      }
    });

    // Set up per-group result handling
    orchestrator.onResult((result) => {
      // result = { groupId, success, message, postUrl, timestamp }
      const group = selectedGroups.find((g) => g.id === result.groupId);

      setPostingProgress((prev) => {
        const updated = prev.map((p) =>
          p.groupId === result.groupId
            ? {
                ...p,
                status: result.success ? "success" : "failed",
                error: result.success ? null : result.message,
                postUrl: result.postUrl,
                timestamp: result.timestamp,
              }
            : p,
        );

        // If group not in progress yet, add it
        if (!prev.find((p) => p.groupId === result.groupId)) {
          updated.push({
            groupId: result.groupId,
            groupName: group ? group.name : result.groupId,
            status: result.success ? "success" : "failed",
            error: result.success ? null : result.message,
            postUrl: result.postUrl,
            timestamp: result.timestamp,
          });
        }

        return updated;
      });
    });

    // Start real posting and wait for completion
    const finalResult = await orchestrator.postToGroups(
      groupIds,
      content,
      selectedImages || [],
    );

    // Handle final results
    setPostingResults({
      total: finalResult.total,
      successful: finalResult.successful,
      failed: finalResult.failed,
      stopped: finalResult.status === "stopped",
      results: finalResult.results || [],
    });
    setPostingComplete(true);
  };

  const startPosting = async () => {
    if (!content || selectedCount === 0) {
      Alert.alert("Error", "Missing content or groups");
      return;
    }

    setIsPosting(true);
    setPostingProgress([]);
    setPostingComplete(false);
    setPostingResults(null);
    setOverallProgress(null);

    try {
      const groupIds = selectedGroups.map((g) => g.id);

      // Enhanced service check with detailed logging
      const shouldUseBackground =
        useBackgroundMode && global.foregroundServiceAvailable;

      console.log("🚀 Starting posting with config:", {
        useBackgroundMode,
        serviceAvailable: global.foregroundServiceAvailable,
        shouldUseBackground,
        groupCount: groupIds.length,
        hasContent: !!content,
        imageCount: (selectedImages || []).length,
      });

      if (shouldUseBackground) {
        // Use background service
        console.log("🚀 Starting background posting...");

        try {
          const finalResult =
            await foregroundService.current.startBackgroundPosting(
              groupIds,
              content,
              selectedImages || [],
              (progress) => {
                console.log("📊 Background progress:", progress);
                setOverallProgress(progress);

                // Update current group being processed
                if (progress.currentGroup) {
                  const group = selectedGroups.find(
                    (g) => g.id === progress.currentGroup,
                  );
                  if (group) {
                    setPostingProgress((prev) => {
                      const existing = prev.find(
                        (p) => p.groupId === progress.currentGroup,
                      );
                      if (!existing) {
                        return [
                          ...prev,
                          {
                            groupId: progress.currentGroup,
                            groupName: group.name,
                            status: "posting",
                            error: null,
                          },
                        ];
                      }
                      return prev;
                    });
                  }
                }
              },
              (result) => {
                console.log("📝 Background result:", result);
                // Handle individual group results - same logic as foreground mode
                const group = selectedGroups.find(
                  (g) => g.id === result.groupId,
                );

                setPostingProgress((prev) => {
                  const updated = prev.map((p) =>
                    p.groupId === result.groupId
                      ? {
                          ...p,
                          status: result.success ? "success" : "failed",
                          error: result.success ? null : result.message,
                          postUrl: result.postUrl,
                          timestamp: result.timestamp,
                        }
                      : p,
                  );

                  // If group not in progress yet, add it
                  if (!prev.find((p) => p.groupId === result.groupId)) {
                    updated.push({
                      groupId: result.groupId,
                      groupName: group ? group.name : result.groupId,
                      status: result.success ? "success" : "failed",
                      error: result.success ? null : result.message,
                      postUrl: result.postUrl,
                      timestamp: result.timestamp,
                    });
                  }

                  return updated;
                });
              },
            );

          // Handle final results for background posting
          setPostingResults({
            total: finalResult.total,
            successful: finalResult.successful,
            failed: finalResult.failed,
            stopped: finalResult.status === "stopped",
            results: finalResult.results || [],
          });
          setPostingComplete(true);
        } catch (backgroundError) {
          console.error(
            "❌ Background service failed, falling back to foreground:",
            backgroundError,
          );
          // Fallback to foreground posting
          await executeForegroundPosting(groupIds, content, selectedImages);
        }
      } else {
        // Use foreground posting
        await executeForegroundPosting(groupIds, content, selectedImages);
      }
    } catch (error) {
      console.error("Posting error:", error);
      Alert.alert(
        "Posting Failed",
        error.message || "An unexpected error occurred",
      );
    } finally {
      setIsPosting(false);
    }
  };

  const stopPosting = () => {
    Alert.alert(
      "Stop Posting",
      "Are you sure you want to stop the posting process? Any groups already posted to will remain posted.",
      [
        { text: "Continue Posting", style: "cancel" },
        {
          text: "Stop",
          style: "destructive",
          onPress: () => {
            // Use real orchestrator stop
            postingOrchestrator.current.stopPosting();

            // Also stop foreground service if running in background mode
            if (useBackgroundMode && global.foregroundServiceAvailable) {
              foregroundService.current.stopService();
            }

            console.log("🛑 Posting stop requested");
          },
        },
      ],
    );
  };

  const retryFailedPosts = async () => {
    if (!postingResults) return;

    const failedGroups = postingResults.results.filter(
      (r) => r.status === "failed",
    );

    Alert.alert(
      "Retry Failed Posts",
      `Retry posting to ${failedGroups.length} failed groups?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Retry",
          onPress: () => {
            // Reset and retry only failed groups
            setPostingComplete(false);
            setPostingResults(null);
            setPostingProgress([]);
            startPosting();
          },
        },
      ],
    );
  };

  const getServiceStatusText = () => {
    switch (serviceStatus) {
      case "available":
        return "Available - Post in background when app is minimized";
      case "unavailable":
        return "Service unavailable - will use foreground mode";
      case "android-only":
        return "Background posting only available on Android";
      case "checking":
        return "Checking service availability...";
      default:
        return "Service status unknown";
    }
  };

  const getServiceStatusColor = () => {
    switch (serviceStatus) {
      case "available":
        return theme.colors.success || "#10b981";
      case "unavailable":
        return theme.colors.error;
      case "android-only":
        return theme.colors.warning;
      case "checking":
        return theme.colors.textSecondary;
      default:
        return theme.colors.textTertiary;
    }
  };

  const renderPostPreview = () => (
    <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
        👁️ Post Preview
      </Text>

      <View
        style={[
          styles.postPreview,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <Text style={[styles.previewContent, { color: theme.colors.text }]}>
          {content}
        </Text>
        {selectedImages && selectedImages.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.previewImagesContainer}
            contentContainerStyle={styles.previewImagesContent}
          >
            {selectedImages.map((image, index) => (
              <View key={image.id} style={styles.previewImageContainer}>
                <Image
                  source={{ uri: image.uri }}
                  style={styles.previewImage}
                  resizeMode="cover"
                />
                <View style={styles.previewImageIndex}>
                  <Text style={styles.previewImageIndexText}>{index + 1}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </View>
  );

  const renderTargetGroups = () => (
    <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
        🎯 Target Groups ({selectedCount})
      </Text>

      <ScrollView
        style={styles.groupsList}
        showsVerticalScrollIndicator={false}
      >
        {selectedGroups.map((group, index) => (
          <View
            key={group.id}
            style={[
              styles.groupItem,
              { backgroundColor: theme.colors.background },
            ]}
          >
            <View
              style={[
                styles.groupAvatar,
                { backgroundColor: theme.colors.primary + "20" },
              ]}
            >
              <Text style={styles.groupAvatarText}>
                {group.name.substring(0, 2).toUpperCase()}
              </Text>
            </View>
            <View style={styles.groupInfo}>
              <Text style={[styles.groupName, { color: theme.colors.text }]}>
                {group.name}
              </Text>
              <Text
                style={[styles.groupId, { color: theme.colors.textTertiary }]}
              >
                ID: {group.id}
              </Text>
            </View>
            <View style={styles.groupIndex}>
              <Text
                style={[
                  styles.groupIndexText,
                  { color: theme.colors.textSecondary },
                ]}
              >
                {index + 1}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );

  const renderPostingOptions = () => (
    <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
        ⚙️ Posting Options
      </Text>

      <View
        style={[
          styles.optionsContainer,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <View style={styles.optionRow}>
          <View style={styles.optionInfo}>
            <Text style={[styles.optionTitle, { color: theme.colors.text }]}>
              Background Posting
            </Text>
            <Text
              style={[
                styles.optionDescription,
                {
                  color: getServiceStatusColor(),
                },
              ]}
            >
              {getServiceStatusText()}
            </Text>
            {serviceStatus === "unavailable" && (
              <Text
                style={[
                  styles.optionHint,
                  { color: theme.colors.textTertiary },
                ]}
              >
                Check console for debug information
              </Text>
            )}
          </View>
          <Switch
            value={useBackgroundMode}
            onValueChange={setUseBackgroundMode}
            disabled={serviceStatus !== "available"}
            trackColor={{
              false: theme.colors.border,
              true: theme.colors.primary + "40",
            }}
            thumbColor={
              useBackgroundMode
                ? theme.colors.primary
                : theme.colors.textSecondary
            }
          />
        </View>
      </View>
    </View>
  );

  const renderPostingProgress = () => {
    if (!isPosting && !postingComplete) return null;

    return (
      <Modal visible={true} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.progressModal,
              { backgroundColor: theme.colors.surface },
            ]}
          >
            <Text style={[styles.progressTitle, { color: theme.colors.text }]}>
              {isPosting ? "Posting to Groups..." : "Posting Complete!"}
            </Text>

            {isPosting && (
              <View style={styles.progressHeader}>
                <View style={styles.progressHeaderInfo}>
                  <ActivityIndicator
                    size="large"
                    color={theme.colors.primary}
                  />
                  <Text
                    style={[
                      styles.progressText,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    {overallProgress?.message ||
                      `Posting to ${postingProgress.length} of ${selectedCount} groups`}
                  </Text>
                  {overallProgress?.percentage !== undefined &&
                    overallProgress.percentage !== null && (
                      <Text
                        style={[
                          styles.progressPercentage,
                          { color: theme.colors.textSecondary },
                        ]}
                      >
                        {overallProgress.percentage}% complete
                      </Text>
                    )}
                </View>
                <TouchableOpacity
                  style={[
                    styles.stopButton,
                    { backgroundColor: theme.colors.error },
                  ]}
                  onPress={stopPosting}
                >
                  <Text style={styles.stopButtonText}>🛑 Stop</Text>
                </TouchableOpacity>
              </View>
            )}

            <ScrollView
              style={styles.progressList}
              showsVerticalScrollIndicator={false}
            >
              {postingProgress.map((item, index) => (
                <View
                  key={item.groupId}
                  style={[
                    styles.progressItem,
                    { backgroundColor: theme.colors.background },
                  ]}
                >
                  <View style={styles.progressIcon}>
                    {item.status === "posting" && (
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.primary}
                      />
                    )}
                    {item.status === "success" && (
                      <Text style={styles.successIcon}>✅</Text>
                    )}
                    {item.status === "failed" && (
                      <Text style={styles.errorIcon}>❌</Text>
                    )}
                    {item.status === "cancelled" && (
                      <Text style={styles.cancelledIcon}>⏹️</Text>
                    )}
                  </View>

                  <View style={styles.progressInfo}>
                    <Text
                      style={[
                        styles.progressGroupName,
                        { color: theme.colors.text },
                      ]}
                    >
                      {item.groupName}
                    </Text>
                    <Text
                      style={[
                        styles.progressStatus,
                        {
                          color:
                            item.status === "success"
                              ? theme.colors.secondary
                              : item.status === "failed"
                                ? theme.colors.error
                                : item.status === "cancelled"
                                  ? theme.colors.warning
                                  : theme.colors.textSecondary,
                        },
                      ]}
                    >
                      {item.status === "posting"
                        ? "Posting..."
                        : item.status === "success"
                          ? "Posted successfully"
                          : item.status === "cancelled"
                            ? "Stopped by user"
                            : item.error || "Failed to post"}
                    </Text>

                    {item.postUrl && item.status === "success" && (
                      <TouchableOpacity
                        onPress={() => Linking.openURL(item.postUrl)}
                        style={styles.viewPostButton}
                      >
                        <Text style={styles.viewPostText}>📎 View Post</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))}
            </ScrollView>

            {postingComplete && postingResults && (
              <View style={styles.progressFooter}>
                <View style={styles.resultsSummary}>
                  <Text
                    style={[styles.resultsText, { color: theme.colors.text }]}
                  >
                    ✅ {postingResults.successful || 0} successful
                  </Text>
                  {(postingResults.failed || 0) > 0 && (
                    <Text
                      style={[
                        styles.resultsText,
                        { color: theme.colors.error },
                      ]}
                    >
                      ❌ {postingResults.failed || 0} failed
                    </Text>
                  )}
                </View>

                <View style={styles.progressActions}>
                  {postingResults.failed > 0 && (
                    <TouchableOpacity
                      style={[
                        styles.retryButton,
                        { backgroundColor: theme.colors.warning },
                      ]}
                      onPress={retryFailedPosts}
                    >
                      <Text style={styles.retryButtonText}>Retry Failed</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.doneButton,
                      { backgroundColor: theme.colors.secondary },
                    ]}
                    onPress={() => {
                      setPostingComplete(false);
                      navigation.navigate("Groups");
                    }}
                  >
                    <Text style={styles.doneButtonText}>Done</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>
    );
  };

  if (!content || selectedCount === 0) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.colors.background }]}
      >
        <View style={styles.errorState}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={[styles.errorText, { color: theme.colors.text }]}>
            Missing post content or selected groups
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.navigate("Groups")}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <StatusBar
        backgroundColor={theme.colors.surface}
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View
          style={[styles.header, { backgroundColor: theme.colors.surface }]}
        >
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
            Review & Post
          </Text>
          <Text
            style={[
              styles.headerSubtitle,
              { color: theme.colors.textSecondary },
            ]}
          >
            Confirm your post before publishing to groups
          </Text>
        </View>

        {renderPostPreview()}
        {renderTargetGroups()}
        {renderPostingOptions()}

        {/* Confirmation Section */}
        <View
          style={[styles.section, { backgroundColor: theme.colors.surface }]}
        >
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            ⚠️ Confirmation
          </Text>

          <View
            style={[
              styles.confirmationBox,
              { backgroundColor: theme.colors.background },
            ]}
          >
            <Text
              style={[
                styles.confirmationText,
                { color: theme.colors.textSecondary },
              ]}
            >
              You are about to post this content to {selectedCount} groups
              {useBackgroundMode && global.foregroundServiceAvailable
                ? " in background mode"
                : ""}
              . This action cannot be undone. Please review everything
              carefully.
            </Text>
          </View>
        </View>

        {/* Spacing for FAB */}
        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Floating Action Button */}
      <View style={styles.fabContainer}>
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: theme.colors.secondary }]}
          onPress={startPosting}
          disabled={isPosting}
        >
          <Text style={styles.fabIcon}>🚀</Text>
          <Text style={styles.fabText}>
            Confirm & Post to {selectedCount} Groups
          </Text>
        </TouchableOpacity>
      </View>

      {renderPostingProgress()}
    </SafeAreaView>
  );
};

const createStyles = (theme) =>
  StyleSheet.create({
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
    section: {
      margin: spacing.md,
      padding: spacing.lg,
      borderRadius: borderRadius.lg,
      ...shadows.small,
    },
    sectionTitle: {
      ...typography.h4,
      marginBottom: spacing.md,
    },
    postPreview: {
      padding: spacing.md,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    previewContent: {
      ...typography.body,
      marginBottom: spacing.md,
    },
    previewImagesContainer: {
      maxHeight: 200,
    },
    previewImagesContent: {
      gap: spacing.md,
      paddingRight: spacing.md,
    },
    previewImageContainer: {
      position: "relative",
      width: 160,
    },
    previewImage: {
      width: "100%",
      height: 120,
      borderRadius: borderRadius.sm,
    },
    previewImageIndex: {
      position: "absolute",
      bottom: spacing.sm,
      right: spacing.sm,
      backgroundColor: "rgba(0, 0, 0, 0.7)",
      borderRadius: 12,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    previewImageIndexText: {
      color: "white",
      fontSize: 12,
      fontWeight: "bold",
    },
    groupsList: {
      maxHeight: 300,
    },
    groupItem: {
      flexDirection: "row",
      alignItems: "center",
      padding: spacing.md,
      marginBottom: spacing.sm,
      borderRadius: borderRadius.md,
    },
    groupAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      marginRight: spacing.md,
    },
    groupAvatarText: {
      ...typography.captionSemibold,
      color: "#6366f1",
    },
    groupInfo: {
      flex: 1,
    },
    groupName: {
      ...typography.bodySemibold,
      marginBottom: spacing.xs,
    },
    groupId: {
      ...typography.small,
      fontFamily: "monospace",
    },
    groupIndex: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: "#6366f1" + "20",
      alignItems: "center",
      justifyContent: "center",
    },
    groupIndexText: {
      ...typography.captionSemibold,
    },
    confirmationBox: {
      padding: spacing.md,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: "#f59e0b" + "50",
    },
    confirmationText: {
      ...typography.body,
      textAlign: "center",
      lineHeight: 22,
    },
    // Background posting option styles
    optionsContainer: {
      padding: spacing.md,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    optionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    optionInfo: {
      flex: 1,
      marginRight: spacing.md,
    },
    optionTitle: {
      ...typography.bodySemibold,
      marginBottom: spacing.xs,
    },
    optionDescription: {
      ...typography.caption,
      lineHeight: 18,
    },
    optionHint: {
      ...typography.small,
      marginTop: 4,
      fontStyle: "italic",
    },
    fabContainer: {
      position: "absolute",
      bottom: spacing.lg,
      left: spacing.lg,
      right: spacing.lg,
    },
    fab: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.xl,
      ...shadows.large,
    },
    fabIcon: {
      fontSize: 20,
      marginRight: spacing.sm,
    },
    fabText: {
      ...typography.button,
      color: "white",
      textAlign: "center",
    },
    errorState: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: spacing.xl,
    },
    errorIcon: {
      fontSize: 48,
      marginBottom: spacing.md,
    },
    errorText: {
      ...typography.h4,
      textAlign: "center",
      marginBottom: spacing.lg,
    },
    backButton: {
      backgroundColor: "#6366f1",
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
    },
    backButtonText: {
      ...typography.button,
      color: "white",
    },
    // Modal styles
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: spacing.lg,
    },
    progressModal: {
      width: "100%",
      maxHeight: "80%",
      borderRadius: borderRadius.lg,
      padding: spacing.lg,
      ...shadows.large,
    },
    progressTitle: {
      ...typography.h3,
      textAlign: "center",
      marginBottom: spacing.lg,
    },
    progressHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: spacing.lg,
    },
    progressHeaderInfo: {
      flex: 1,
      alignItems: "center",
    },
    progressText: {
      ...typography.body,
      marginTop: spacing.sm,
      textAlign: "center",
    },
    progressPercentage: {
      ...typography.caption,
      marginTop: spacing.xs,
      textAlign: "center",
    },
    stopButton: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
      ...shadows.small,
    },
    stopButtonText: {
      ...typography.captionSemibold,
      color: "white",
    },
    progressList: {
      maxHeight: 300,
    },
    progressItem: {
      flexDirection: "row",
      alignItems: "center",
      padding: spacing.md,
      marginBottom: spacing.sm,
      borderRadius: borderRadius.md,
    },
    progressIcon: {
      width: 32,
      alignItems: "center",
      marginRight: spacing.md,
    },
    successIcon: {
      fontSize: 20,
    },
    errorIcon: {
      fontSize: 20,
    },
    cancelledIcon: {
      fontSize: 20,
    },
    progressInfo: {
      flex: 1,
    },
    progressGroupName: {
      ...typography.bodySemibold,
      marginBottom: spacing.xs,
    },
    progressStatus: {
      ...typography.caption,
    },
    progressFooter: {
      marginTop: spacing.lg,
      paddingTop: spacing.lg,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
    },
    resultsSummary: {
      flexDirection: "row",
      justifyContent: "center",
      marginBottom: spacing.lg,
      gap: spacing.lg,
    },
    resultsText: {
      ...typography.bodySemibold,
    },
    progressActions: {
      flexDirection: "row",
      gap: spacing.md,
    },
    retryButton: {
      flex: 1,
      padding: spacing.md,
      borderRadius: borderRadius.md,
      alignItems: "center",
    },
    retryButtonText: {
      ...typography.button,
      color: "white",
    },
    doneButton: {
      flex: 1,
      padding: spacing.md,
      borderRadius: borderRadius.md,
      alignItems: "center",
    },
    doneButtonText: {
      ...typography.button,
      color: "white",
    },
    viewPostButton: {
      marginTop: spacing.xs,
      padding: spacing.xs,
      backgroundColor: "#6366f1" + "15",
      borderRadius: borderRadius.sm,
      borderWidth: 1,
      borderColor: "#6366f1" + "40",
    },
    viewPostText: {
      ...typography.caption,
      color: "#6366f1",
      fontWeight: "bold",
      textAlign: "center",
    },
  });

export default PostScreen;
