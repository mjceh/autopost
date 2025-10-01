import ReactNativeForegroundService from "@supersami/rn-foreground-service";
import { Platform } from "react-native";

class ForegroundPostingService {
  constructor(postingOrchestrator) {
    this.orchestrator = postingOrchestrator;
    this.isRunning = false;
    this.currentTaskId = null;
    this.progressCallback = null;
    this.resultCallback = null;

    // Store posting data for task execution
    this.currentPostingData = null;
  }

  async startBackgroundPosting(
    groups,
    content,
    images,
    progressCallback,
    resultCallback,
  ) {
    console.log("🚀 Starting background posting service...");

    // Store callbacks for UI updates
    this.progressCallback = progressCallback;
    this.resultCallback = resultCallback;

    // Store posting data for the task
    this.currentPostingData = { groups, content, images };

    // Enhanced service availability check
    if (!global.foregroundServiceAvailable) {
      console.log("🔄 Service not available, falling back to foreground");
      return this.fallbackToForeground(
        groups,
        content,
        images,
        progressCallback,
        resultCallback,
      );
    }

    if (Platform.OS !== "android") {
      console.log("ℹ️ Background posting only available on Android");
      return this.fallbackToForeground(
        groups,
        content,
        images,
        progressCallback,
        resultCallback,
      );
    }

    return new Promise(async (resolve, reject) => {
      this.completionResolve = resolve;
      this.completionReject = reject;

      this.currentTaskId = `posting_task_${Date.now()}`;

      try {
        console.log("🔧 Step 1: Setting up background task...");

        // Add the task that will execute when service starts
        ReactNativeForegroundService.add_task(
          () => {
            console.log("🎯 Background task triggered - executing posting...");
            this.executePostingTask();
          },
          {
            delay: 100,
            onLoop: false,
            taskId: this.currentTaskId,
            onError: (error) => {
              console.error("❌ Background task error:", error);
              this.handleTaskError(error);
            },
          },
        );

        console.log(
          "🔧 Step 2: Starting foreground service with notification...",
        );

        // Start the service - this will trigger the task we just added
        await ReactNativeForegroundService.start({
          id: 1001,
          title: "Facebook Auto-Post",
          message: "Starting to post to groups...",
          icon: "ic_launcher",
          button: true,
          button2: true,
          buttonText: "Pause",
          button2Text: "Stop",
          buttonOnPress: "cray",
          button2OnPress: "cray",
          setOnlyAlertOnce: true,
          color: "#0066FF",
          progress: {
            max: groups.length,
            curr: 0,
          },
          // 🔥 CRITICAL FIX: Add serviceType for Android 10+
          ServiceType: "dataSync", // ✅ CORRECT - ADD COMMA after progress object
        });

        console.log("✅ Foreground service started successfully!");
        this.isRunning = true;

        // The task will now execute automatically due to the service start
        // No need to manually call executePostingTask
      } catch (error) {
        console.error("❌ Failed to start background service:", error);
        console.error("❌ Error details:", error.message, error.stack);
        this.handleTaskError(error);
      }
    });
  }

  executePostingTask() {
    console.log("🔄 executePostingTask called - starting actual posting...");

    if (!this.currentPostingData) {
      console.error("❌ No posting data available!");
      this.handleTaskError(new Error("No posting data available"));
      return;
    }

    const { groups, content, images } = this.currentPostingData;

    console.log(`📤 Posting to ${groups.length} groups in background...`);

    // Update notification to show we're starting
    this.updateNotificationProgress({
      processed: 0,
      total: groups.length,
      status: "starting",
      message: "Starting to post...",
      currentGroup: "",
    });

    // Clear existing listeners to prevent memory leaks
    if (this.orchestrator.progressCallbacks) {
      this.orchestrator.progressCallbacks = [];
    }
    if (this.orchestrator.resultCallbacks) {
      this.orchestrator.resultCallbacks = [];
    }

    // Set up progress monitoring BEFORE calling postToGroups
    this.orchestrator.onProgress((progress) => {
      console.log("📊 Progress update:", progress);

      // Bridge progress to notification updates
      this.updateNotificationProgress(progress);

      // Also call the original UI progress callback
      if (this.progressCallback) {
        this.progressCallback(progress);
      }
    });

    // Set up result monitoring for individual group results
    this.orchestrator.onResult((result) => {
      console.log("📝 Result update:", result);
      if (this.resultCallback) {
        this.resultCallback(result);
      }
    });

    // Use your EXISTING PostingOrchestrator
    this.orchestrator
      .postToGroups(groups, content, images)
      .then((finalResult) => {
        console.log(
          "✅ Background posting completed successfully!",
          finalResult,
        );

        // Update notification to show completion
        this.updateNotificationProgress({
          processed: groups.length,
          total: groups.length,
          status: "completed",
          message: "Posting completed!",
          currentGroup: "",
        });

        // Wait a moment so user can see completion message
        setTimeout(() => {
          this.stopService();

          // Resolve the main promise with final results
          if (this.completionResolve) {
            this.completionResolve(finalResult);
          }
        }, 2000);
      })
      .catch((error) => {
        console.error("❌ Background posting failed:", error);

        // Update notification to show failure
        this.updateNotificationProgress({
          processed: 0,
          total: groups.length,
          status: "error",
          message: "Posting failed!",
          currentGroup: "",
        });

        this.stopService();

        if (this.completionReject) {
          this.completionReject(error);
        }
      });
  }

  updateNotificationProgress(progress) {
    if (!this.isRunning) {
      console.log("ℹ️ Not updating notification - service not running");
      return;
    }

    console.log("🔔 Updating notification with progress:", progress);

    const progressPercent = progress.processed
      ? Math.round((progress.processed / progress.total) * 100)
      : 0;

    let message = "Processing...";
    if (progress.status === "starting") message = "Starting to post...";
    else if (progress.status === "processing")
      message = `Posting to groups (${progressPercent}%) - ${progress.currentGroup || ""}`;
    else if (progress.status === "completed") message = "Posting completed!";
    else if (progress.status === "error") message = "Posting failed!";
    else if (progress.message) message = progress.message;

    try {
      ReactNativeForegroundService.update({
        id: 1001,
        title: "Facebook Auto-Post",
        message: message,
        progress: {
          max: progress.total || 1,
          curr: progress.processed || 0,
        },
      });
      console.log("✅ Notification updated successfully");
    } catch (error) {
      console.error("❌ Failed to update notification:", error);
    }
  }

  stopService() {
    if (this.isRunning) {
      console.log("🛑 Stopping foreground service...");
      try {
        ReactNativeForegroundService.stop();
        this.isRunning = false;
        this.currentTaskId = null;
        this.currentPostingData = null;
        console.log("✅ Service stopped successfully");
      } catch (error) {
        console.error("❌ Error stopping service:", error);
      }
    }
  }

  pausePosting() {
    console.log("⏸️ Pause posting requested");
    if (this.currentTaskId) {
      try {
        ReactNativeForegroundService.remove_task(this.currentTaskId);
        this.updateNotificationProgress({
          processed: 0,
          total: 1,
          message: "Paused",
          status: "paused",
        });
        console.log("✅ Posting paused");
      } catch (error) {
        console.error("❌ Error pausing posting:", error);
      }
    }
  }

  fallbackToForeground(
    groups,
    content,
    images,
    progressCallback,
    resultCallback,
  ) {
    console.log("🔄 Using foreground-only fallback");

    return new Promise((resolve, reject) => {
      // Clear existing listeners
      if (this.orchestrator.progressCallbacks) {
        this.orchestrator.progressCallbacks = [];
      }
      if (this.orchestrator.resultCallbacks) {
        this.orchestrator.resultCallbacks = [];
      }

      // Set up callbacks
      if (progressCallback) {
        this.orchestrator.onProgress(progressCallback);
      }

      if (resultCallback) {
        this.orchestrator.onResult(resultCallback);
      }

      // Use existing PostingOrchestrator directly
      this.orchestrator
        .postToGroups(groups, content, images)
        .then(resolve)
        .catch(reject);
    });
  }

  handleTaskError(error, groups, content, images) {
    console.error("🔴 Task error handler called:", error);

    // If we have specific data, use fallback, otherwise generic error
    if (groups && content && images) {
      this.fallbackToForeground(
        groups,
        content,
        images,
        this.progressCallback,
        this.resultCallback,
      )
        .then(this.completionResolve)
        .catch(this.completionReject);
    } else if (this.completionReject) {
      this.completionReject(error);
    }

    this.stopService();
  }

  // Utility methods for external control
  getStatus() {
    return {
      isRunning: this.isRunning,
      taskId: this.currentTaskId,
      serviceAvailable: global.foregroundServiceAvailable,
      hasPostingData: !!this.currentPostingData,
    };
  }

  isBackgroundModeAvailable() {
    return global.foregroundServiceAvailable && Platform.OS === "android";
  }
}

export default ForegroundPostingService;
