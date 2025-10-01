import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
// Removed colors.js import - now using ThemeContext only
import { useTheme } from '../ThemeContext';
import { useToast } from '../ToastContext';
import { useSelectedGroups } from '../SelectedGroupsContext';
import CredentialManager from '../CredentialManager';
import NetworkingService from '../NetworkingService';

// Design system constants
const spacing = {
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32
};
const typography = {
  h2: { fontSize: 24, fontWeight: 'bold' },
  h4: { fontSize: 18, fontWeight: '600' },
  body: { fontSize: 16 },
  captionSemibold: { fontSize: 14, fontWeight: '600' },
  caption: { fontSize: 14 },
  buttonSmall: { fontSize: 14, fontWeight: '600' }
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
  }
};

const GroupsScreen = ({ navigation }) => {
  const { theme, isDark } = useTheme();
  
  // Create themed styles
  const styles = createStyles(theme);
  const toast = useToast();
  const {
    allGroups,
    filteredGroups,
    selectedGroups,
    selectedGroupIds,
    selectedCount,
    searchQuery,
    isLoading,
    toggleGroupSelection,
    selectAllGroups,
    deselectAllGroups,
    setSearchQuery,
    updateAllGroups,
    addGroups,
    removeGroup,
    isGroupSelected,
  } = useSelectedGroups();
  
  const [isFetching, setIsFetching] = useState(false);
  const [lastFetchError, setLastFetchError] = useState(null);
  
  const networkingService = useRef(new NetworkingService());
  const credentialManager = useRef(new CredentialManager());

  useEffect(() => {
    // Groups are now managed by context, just trigger a fetch if needed
    if (allGroups.length === 0) {
      fetchGroupsFromFacebook();
    }
  }, []);

  const fetchGroupsFromFacebook = async () => {
    try {
      setIsFetching(true);
      setLastFetchError(null);
      
      console.log('🚀 Fetching groups from Facebook...');
      
      // Real implementation
      const credentialStatus = await credentialManager.current.getCredentialStatus();
      if (credentialStatus.status !== 'valid') {
        throw new Error('Invalid credentials - please login first');
      }
      
      const credentials = await credentialManager.current.getNormalizedCredentials();
      if (!credentials.cookieHeader || !credentials.fbDtsg || !credentials.avValue) {
        throw new Error('Missing required credentials');
      }
      
      const result = await networkingService.current.fetchGroups(
        credentials.fbDtsg,
        credentials.avValue,
        credentials.cookieHeader
      );
      
      if (result.success && result.groups.length > 0) {
        const groupsWithMeta = result.groups.map(group => ({
          ...group,
          source: 'facebook',
          fetchedAt: new Date().toISOString()
        }));
        
        updateAllGroups(groupsWithMeta);
        console.log(`✅ Successfully fetched ${result.groups.length} groups from Facebook`);
        toast?.success(`🎉 Fetched ${result.groups.length} groups from Facebook!`);
        return true;
      } else {
        throw new Error(result.error || 'No groups found');
      }
    } catch (error) {
      console.error('Error fetching groups from Facebook:', error);
      setLastFetchError(error.message);
      toast?.error(`Failed to fetch groups: ${error.message}`);
      return false;
    } finally {
      setIsFetching(false);
    }
  };

  const renderGroupCard = ({ item }) => {
    const isSelected = isGroupSelected(item.id);
    const isDemoGroup = item.source === 'demo';

    return (
      <TouchableOpacity
        style={[
          styles.groupCard,
          { backgroundColor: theme.colors.surface },
          isSelected && styles.groupCardSelected
        ]}
        onPress={() => toggleGroupSelection(item.id)}
        activeOpacity={0.7}
      >
        {/* Group Avatar */}
        <View style={styles.groupAvatarContainer}>
          <View style={[styles.groupAvatar, { backgroundColor: theme.colors.primary + '20' }]}>
            <Text style={styles.groupAvatarText}>
              {item.name.substring(0, 2).toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Group Info */}
        <View style={styles.groupInfo}>
          <View style={styles.groupHeader}>
            <Text style={[styles.groupName, { color: theme.colors.text }]} numberOfLines={2}>
              {item.name}
            </Text>
            {isDemoGroup && (
              <View style={styles.demoBadge}>
                <Text style={styles.demoBadgeText}>Demo</Text>
              </View>
            )}
          </View>
          
          <View style={styles.groupMeta}>
            <View style={styles.metaItem}>
              <Text style={styles.metaIcon}>👥</Text>
              <Text style={[styles.metaText, { color: theme.colors.textSecondary }]}>
                {item.memberCount?.toLocaleString() || 'N/A'} members
              </Text>
            </View>
            {item.isAdmin && (
              <View style={styles.adminBadge}>
                <Text style={styles.adminBadgeText}>Admin</Text>
              </View>
            )}
          </View>

          <Text style={[styles.groupId, { color: theme.colors.textTertiary }]}>
            ID: {item.id}
          </Text>
        </View>

        {/* Selection Checkbox */}
        <View style={[
          styles.checkbox,
          isSelected && styles.checkboxSelected
        ]}>
          {isSelected && (
            <Text style={styles.checkmark}>✓</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // Fixed header without search - search is now separate
  const renderListHeader = () => (
    <View style={[styles.listHeader, { backgroundColor: theme.colors.surface }]}>
      {/* Selection Controls */}
      <View style={styles.selectionControls}>
        <View style={styles.selectionInfo}>
          <Text style={[styles.selectionCount, { color: theme.colors.primary }]}>
            {selectedCount} of {filteredGroups.length} selected
          </Text>
        </View>
        
        <View style={styles.selectionButtons}>
          <TouchableOpacity
            style={[styles.controlButton, styles.selectAllButton]}
            onPress={() => selectAllGroups(filteredGroups.map(g => g.id))}
          >
            <Text style={styles.selectAllButtonText}>Select All</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.controlButton, styles.clearAllButton]}
            onPress={deselectAllGroups}
          >
            <Text style={styles.clearAllButtonText}>Clear All</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Refresh Button */}
      <TouchableOpacity
        style={[styles.refreshButton, isFetching && styles.refreshButtonDisabled]}
        onPress={fetchGroupsFromFacebook}
        disabled={isFetching}
      >
        <Text style={styles.refreshButtonText}>
          {isFetching ? '🔄 Refreshing...' : '🔄 Refresh Groups'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      {isLoading ? (
        <>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
            Loading groups...
          </Text>
        </>
      ) : allGroups.length === 0 ? (
        <>
          <Text style={styles.emptyStateIcon}>📭</Text>
          <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
            No groups found. {lastFetchError ? 'Try refreshing or check your connection.' : 'Click "Refresh Groups" to fetch from Facebook!'}
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.emptyStateIcon}>🔍</Text>
          <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
            No groups match your search. Try a different search term.
          </Text>
        </>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <StatusBar 
        backgroundColor={theme.colors.surface} 
        barStyle={isDark ? "light-content" : "dark-content"} 
      />
      
      {/* Fixed Search Bar - Always mounted */}
      <View style={[styles.header, { backgroundColor: theme.colors.surface }]}>
        <View style={styles.headerTop}>
          <View>
            <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
              Your Groups
            </Text>
            <Text style={[styles.headerSubtitle, { color: theme.colors.textSecondary }]}>
              Select groups to post to
            </Text>
          </View>
        </View>

        {/* Search Bar - Never unmounts */}
        <View style={[styles.searchContainer, { backgroundColor: theme.colors.background }]}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={[styles.searchInput, { color: theme.colors.text }]}
            placeholder="Search groups..."
            placeholderTextColor={theme.colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            blurOnSubmit={false}
            returnKeyType="search"
          />
        </View>
      </View>

      {/* Groups List */}
      <FlatList
        data={filteredGroups}
        renderItem={renderGroupCard}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={renderEmptyState}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isFetching}
              onRefresh={fetchGroupsFromFacebook}
              colors={[theme.colors.primary]}
              tintColor={theme.colors.primary}
            />
          }
        />

      {/* Floating Action Button */}
      {selectedCount > 0 && (
        <View style={styles.fabContainer}>
          <TouchableOpacity
            style={styles.fab}
            onPress={() => navigation.navigate('Compose')}
          >
            <Text style={styles.fabIcon}>✍️</Text>
            <Text style={styles.fabText}>
              Compose Post for {selectedCount} Groups
            </Text>
          </TouchableOpacity>
        </View>
      )}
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
  listHeader: {
    padding: spacing.lg,
    paddingTop: 0,
  },
  headerTop: {
    marginBottom: spacing.lg,
  },
  headerTitle: {
    ...typography.h2,
    marginBottom: spacing.xs,
  },
  headerSubtitle: {
    ...typography.caption,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
  },
  selectionControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  selectionInfo: {
    flex: 1,
  },
  selectionCount: {
    ...typography.captionSemibold,
  },
  selectionButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  controlButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  selectAllButton: {
    backgroundColor: '#10b981' + '20',
  },
  selectAllButtonText: {
    ...typography.captionSemibold,
    color: '#10b981',
  },
  clearAllButton: {
    backgroundColor: '#ef4444' + '20',
  },
  clearAllButtonText: {
    ...typography.captionSemibold,
    color: '#ef4444',
  },
  refreshButton: {
    backgroundColor: '#6366f1',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    ...shadows.small,
  },
  refreshButtonDisabled: {
    opacity: 0.6,
  },
  refreshButtonText: {
    ...typography.buttonSmall,
    color: 'white',
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: 100, // Space for FAB
  },
  groupCard: {
    flexDirection: 'row',
    padding: spacing.md,
    marginVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    ...shadows.small,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  groupCardSelected: {
    borderColor: '#6366f1',
    ...shadows.medium,
  },
  groupAvatarContainer: {
    marginRight: spacing.md,
  },
  groupAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupAvatarText: {
    ...typography.captionSemibold,
    color: '#6366f1',
  },
  groupInfo: {
    flex: 1,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  groupName: {
    ...typography.h4,
    flex: 1,
    marginRight: spacing.sm,
  },
  demoBadge: {
    backgroundColor: theme.colors.info + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  demoBadgeText: {
    ...typography.smallSemibold,
    color: theme.colors.info,
  },
  groupMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaIcon: {
    fontSize: 12,
    marginRight: spacing.xs,
  },
  metaText: {
    ...typography.caption,
  },
  adminBadge: {
    backgroundColor: '#f59e0b' + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  adminBadgeText: {
    ...typography.smallSemibold,
    color: '#f59e0b',
  },
  groupId: {
    ...typography.small,
    fontFamily: 'monospace',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
  checkboxSelected: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  checkmark: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyStateIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  emptyStateText: {
    ...typography.body,
    textAlign: 'center',
    lineHeight: 24,
  },
  fabContainer: {
    position: 'absolute',
    bottom: spacing.lg,
    left: spacing.lg,
    right: spacing.lg,
  },
  fab: {
    backgroundColor: '#10b981',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
    color: 'white',
  },
});

export default GroupsScreen;