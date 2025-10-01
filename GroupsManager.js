/**
 * GroupsManager - Component for managing Facebook groups
 * Automatically fetches groups from Facebook and allows search/filter/selection
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  StyleSheet,
  Switch,
  ActivityIndicator,
  RefreshControl
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useTheme } from './ThemeContext';
import { useToast } from './ToastContext';
import NetworkingService from './NetworkingService';
import CredentialManager from './CredentialManager';
import GroupsetsManager from './GroupsetsManager';

// Design tokens
const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

const typography = {
  h3: { fontSize: 20, fontWeight: '700', lineHeight: 26 },
  h4: { fontSize: 18, fontWeight: '600', lineHeight: 24 },
  body: { fontSize: 16, fontWeight: '400', lineHeight: 22 },
  bodyMedium: { fontSize: 16, fontWeight: '500', lineHeight: 22 },
  bodySemibold: { fontSize: 16, fontWeight: '600', lineHeight: 22 },
  caption: { fontSize: 14, fontWeight: '400', lineHeight: 18 },
  captionMedium: { fontSize: 14, fontWeight: '500', lineHeight: 18 },
  captionSemibold: { fontSize: 14, fontWeight: '600', lineHeight: 18 },
  small: { fontSize: 12, fontWeight: '400', lineHeight: 16 },
  smallMedium: { fontSize: 12, fontWeight: '500', lineHeight: 16 },
  smallSemibold: { fontSize: 12, fontWeight: '600', lineHeight: 16 },
  tiny: { fontSize: 11, fontWeight: '500', lineHeight: 14 },
  button: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
};

const GroupsManager = ({ onGroupsChange, selectedGroups, onSelectedGroupsChange, postComposer }) => {
  const { theme, isDark } = useTheme();
  const toast = useToast();
  const [groups, setGroups] = useState([]);
  const [filteredGroups, setFilteredGroups] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name'); // 'name', 'nameDesc', 'members', 'recent'
  const [newGroupId, setNewGroupId] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [showManualAdd, setShowManualAdd] = useState(false);
  const [lastFetchError, setLastFetchError] = useState(null);
  
  const networkingService = new NetworkingService();
  const credentialManager = new CredentialManager();

  // SecureStore keys
  const GROUPS_KEY = 'facebook_groups';
  const GROUPS_FETCH_KEY = 'facebook_groups_fetched';

  useEffect(() => {
    initializeGroups();
  }, []);

  useEffect(() => {
    if (onGroupsChange) {
      onGroupsChange(groups);
    }
  }, [groups]);
  
  useEffect(() => {
    applyFiltersAndSort();
  }, [groups, searchQuery, sortBy]);

  /**
   * Initialize groups - try to fetch from Facebook first, fall back to stored
   */
  const initializeGroups = async () => {
    try {
      setIsLoading(true);
      
      // Try to fetch fresh groups from Facebook first
      const fetchSuccess = await fetchGroupsFromFacebook();
      
      if (!fetchSuccess) {
        // Fall back to stored groups
        console.log('📁 Fetching failed, loading stored groups...');
        await loadStoredGroups();
      }
    } catch (error) {
      console.error('Error initializing groups:', error);
      await loadStoredGroups();
    } finally {
      setIsLoading(false);
    }
  };
  
  /**
   * Load groups from SecureStore
   */
  const loadStoredGroups = async () => {
    try {
      const storedGroups = await SecureStore.getItemAsync(GROUPS_KEY);
      if (storedGroups) {
        const parsedGroups = JSON.parse(storedGroups);
        setGroups(parsedGroups);
        console.log(`📁 Loaded ${parsedGroups.length} stored groups`);
      }
    } catch (error) {
      console.error('Failed to load stored groups:', error);
    }
  };
  
  /**
   * Fetch groups directly from Facebook
   */
  const fetchGroupsFromFacebook = async () => {
    try {
      setIsFetching(true);
      setLastFetchError(null);
      
      console.log('🚀 Fetching groups from Facebook...');
      
      // Get credentials
      const credentialStatus = await credentialManager.getCredentialStatus();
      if (credentialStatus.status !== 'valid') {
        throw new Error('Invalid credentials - please login first');
      }
      
      const credentials = await credentialManager.getNormalizedCredentials();
      if (!credentials.cookieHeader || !credentials.fbDtsg || !credentials.avValue) {
        throw new Error('Missing required credentials');
      }
      
      // Fetch groups
      const result = await networkingService.fetchGroups(
        credentials.fbDtsg,
        credentials.avValue,
        credentials.cookieHeader
      );
      
      if (result.success && result.groups.length > 0) {
        // Add fetched timestamp to groups
        const groupsWithMeta = result.groups.map(group => ({
          ...group,
          source: 'facebook',
          fetchedAt: new Date().toISOString()
        }));
        
        setGroups(groupsWithMeta);
        await saveGroups(groupsWithMeta);
        
        console.log(`✅ Successfully fetched ${result.groups.length} groups from Facebook`);
        toast.success(`🎉 Fetched ${result.groups.length} groups from Facebook!`);
        return true;
      } else {
        throw new Error(result.error || 'No groups found');
      }
    } catch (error) {
      console.error('Error fetching groups from Facebook:', error);
      setLastFetchError(error.message);
      toast.error(`Failed to fetch groups: ${error.message}`);
      return false;
    } finally {
      setIsFetching(false);
    }
  };
  
  /**
   * Apply search filter and sorting
   */
  const applyFiltersAndSort = () => {
    let filtered = [...groups];
    
    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(group => 
        group.name.toLowerCase().includes(query) ||
        group.id.includes(query)
      );
    }
    
    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'nameDesc':
          return b.name.localeCompare(a.name);
        case 'members':
          return (b.memberCount || 0) - (a.memberCount || 0);
        case 'recent':
          // Sort by fetchedAt (most recent first), then by addedAt, then by name
          const aTime = new Date(a.fetchedAt || a.addedAt || 0).getTime();
          const bTime = new Date(b.fetchedAt || b.addedAt || 0).getTime();
          return bTime - aTime;
        case 'name':
        default:
          return a.name.localeCompare(b.name);
      }
    });
    
    setFilteredGroups(filtered);
  };

  /**
   * Save groups to SecureStore
   */
  const saveGroups = async (updatedGroups) => {
    try {
      await SecureStore.setItemAsync(GROUPS_KEY, JSON.stringify(updatedGroups));
      console.log(`✅ Saved ${updatedGroups.length} groups to storage`);
    } catch (error) {
      console.error('Failed to save groups:', error);
      Alert.alert('Error', 'Failed to save groups to storage');
    }
  };

  /**
   * Add new group
   */
  const addGroup = () => {
    if (!newGroupId.trim()) {
      Alert.alert('Error', 'Please enter a Group ID');
      return;
    }

    const groupId = newGroupId.trim();
    const groupName = newGroupName.trim() || `Group ${groupId}`;

    // Check if group already exists
    if (groups.find(group => group.id === groupId)) {
      Alert.alert('Error', 'This group is already in your list');
      return;
    }

    const newGroup = {
      id: groupId,
      name: groupName,
      addedAt: new Date().toISOString()
    };

    const updatedGroups = [...groups, newGroup];
    setGroups(updatedGroups);
    saveGroups(updatedGroups);

    // Clear inputs
    setNewGroupId('');
    setNewGroupName('');

    console.log(`✅ Added group: ${groupName} (${groupId})`);
  };

  /**
   * Remove group
   */
  const removeGroup = (groupId) => {
    Alert.alert(
      'Remove Group',
      'Are you sure you want to remove this group from your list?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            const updatedGroups = groups.filter(group => group.id !== groupId);
            setGroups(updatedGroups);
            saveGroups(updatedGroups);

            // Remove from selected groups if selected
            if (selectedGroups && selectedGroups.includes(groupId)) {
              const updatedSelected = selectedGroups.filter(id => id !== groupId);
              onSelectedGroupsChange && onSelectedGroupsChange(updatedSelected);
            }

            console.log(`🗑️ Removed group: ${groupId}`);
          }
        }
      ]
    );
  };

  /**
   * Toggle group selection
   */
  const toggleGroupSelection = (groupId) => {
    if (!onSelectedGroupsChange) return;

    const currentSelected = selectedGroups || [];
    let updatedSelected;

    if (currentSelected.includes(groupId)) {
      updatedSelected = currentSelected.filter(id => id !== groupId);
    } else {
      updatedSelected = [...currentSelected, groupId];
    }

    onSelectedGroupsChange(updatedSelected);
  };

  /**
   * Select all groups
   */
  const selectAllGroups = () => {
    if (!onSelectedGroupsChange) return;
    
    const allGroupIds = groups.map(group => group.id);
    onSelectedGroupsChange(allGroupIds);
    toast.success(`✅ Selected all ${groups.length} groups`);
  };

  /**
   * Deselect all groups
   */
  const deselectAllGroups = () => {
    if (!onSelectedGroupsChange) return;
    onSelectedGroupsChange([]);
    toast.info(`🔄 Deselected all groups`);
  };

  /**
   * Handle loading a groupset - select the groups in that groupset
   */
  const handleLoadGroupset = (groupsToSelect) => {
    if (!onSelectedGroupsChange) return;
    
    // Extract just the group IDs for selection
    const groupIds = groupsToSelect.map(group => group.id);
    onSelectedGroupsChange(groupIds);
  };

  /**
   * Render group item - Modern card-based design
   */
  const renderGroupItem = ({ item }) => {
    const isSelected = selectedGroups && selectedGroups.includes(item.id);
    const isFacebookGroup = item.source === 'facebook';

    return (
      <TouchableOpacity 
        style={[
          styles.groupCard,
          isSelected && styles.groupCardSelected
        ]}
        onPress={() => toggleGroupSelection(item.id)}
        activeOpacity={0.7}
      >
        {/* Selection Indicator */}
        <View style={[
          styles.selectionIndicator,
          isSelected && styles.selectionIndicatorActive
        ]}>
          <View style={[
            styles.checkCircle,
            isSelected && styles.checkCircleActive
          ]}>
            {isSelected && (
              <Text style={styles.checkMark}>✓</Text>
            )}
          </View>
        </View>

        {/* Group Content */}
        <View style={styles.groupContent}>
          {/* Header */}
          <View style={styles.groupCardHeader}>
            <View style={styles.groupTitleRow}>
              <Text style={styles.groupNameNew} numberOfLines={2}>
                {item.name}
              </Text>
              {isFacebookGroup && (
                <View style={styles.fbBadgeNew}>
                  <Text style={styles.fbBadgeText}>FB</Text>
                </View>
              )}
            </View>
            
            <TouchableOpacity
              style={styles.removeButtonNew}
              onPress={(e) => {
                e.stopPropagation();
                removeGroup(item.id);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.removeButtonTextNew}>×</Text>
            </TouchableOpacity>
          </View>

          {/* Meta Info */}
          <View style={styles.groupMetaNew}>
            {item.memberCount && (
              <View style={styles.metaItem}>
                <Text style={styles.metaIcon}>👥</Text>
                <Text style={styles.metaText}>
                  {item.memberCount.toLocaleString()}
                </Text>
              </View>
            )}
            {item.isAdmin && (
              <View style={styles.adminBadgeNew}>
                <Text style={styles.adminBadgeText}>Admin</Text>
              </View>
            )}
          </View>

          {/* Footer */}
          <View style={styles.groupFooter}>
            <Text style={styles.groupIdNew}>
              ID: {item.id}
            </Text>
            <Text style={styles.groupDateNew}>
              {isFacebookGroup ? 'Fetched' : 'Added'} {new Date(item.fetchedAt || item.addedAt).toLocaleDateString()}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Create themed styles
  const styles = createStyles(theme);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Facebook Groups Manager</Text>

      {/* Status and Controls */}
      <View style={styles.statusSection}>
        {isFetching && (
          <View style={styles.fetchingIndicator}>
            <ActivityIndicator size="small" color="#1877f2" />
            <Text style={styles.fetchingText}>Fetching groups from Facebook...</Text>
          </View>
        )}
        
        {lastFetchError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>⚠️ {lastFetchError}</Text>
          </View>
        )}
        
        <View style={styles.controlsRow}>
          <TouchableOpacity 
            style={[styles.refreshButton, isFetching && styles.disabledButton]} 
            onPress={fetchGroupsFromFacebook}
            disabled={isFetching}
          >
            <Text style={styles.refreshButtonText}>
              {isFetching ? 'Fetching...' : '🔄 Refresh Groups'}
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.manualAddButton} 
            onPress={() => setShowManualAdd(!showManualAdd)}
          >
            <Text style={styles.manualAddButtonText}>
              {showManualAdd ? '✕ Cancel' : '+ Add Manual'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search and Sort */}
      <View style={styles.searchSection}>
        <View style={styles.searchInputContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="🔍 Search groups by name or ID..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity 
              style={styles.clearSearchButton}
              onPress={() => setSearchQuery('')}
            >
              <Text style={styles.clearSearchText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
        
        {searchQuery.trim() && (
          <Text style={styles.searchResults}>
            {filteredGroups.length} group{filteredGroups.length !== 1 ? 's' : ''} found
          </Text>
        )}
        
        <View style={styles.sortControls}>
          <Text style={styles.sortLabel}>Sort:</Text>
          {['name', 'nameDesc', 'members', 'recent'].map((option) => (
            <TouchableOpacity
              key={option}
              style={[styles.sortOption, sortBy === option && styles.sortOptionActive]}
              onPress={() => setSortBy(option)}
            >
              <Text style={[styles.sortOptionText, sortBy === option && styles.sortOptionTextActive]}>
                {option === 'name' ? '🔤 A-Z' : 
                 option === 'nameDesc' ? '🔤 Z-A' : 
                 option === 'members' ? '👥 Members' : 
                 '🕒 Recent'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Manual Add Group Section */}
      {showManualAdd && (
        <View style={styles.addGroupSection}>
          <Text style={styles.sectionTitle}>Add Group Manually</Text>
        
        <TextInput
          style={styles.input}
          placeholder="Facebook Group ID (required)"
          value={newGroupId}
          onChangeText={setNewGroupId}
          autoCapitalize="none"
        />
        
        <TextInput
          style={styles.input}
          placeholder="Group Name (optional)"
          value={newGroupName}
          onChangeText={setNewGroupName}
        />

        <TouchableOpacity style={styles.addButton} onPress={addGroup}>
          <Text style={styles.addButtonText}>Add Group</Text>
        </TouchableOpacity>

          <Text style={styles.helpText}>
            💡 To find Group ID: Go to the group on Facebook, copy the ID from the URL
          </Text>
        </View>
      )}

      {/* Groups List Section */}
      <View style={styles.groupsListSection}>
        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>
            Your Groups ({filteredGroups.length}{groups.length !== filteredGroups.length ? ` of ${groups.length}` : ''})
          </Text>
          
          {onSelectedGroupsChange && filteredGroups.length > 0 && (
            <View style={styles.selectionControls}>
              <TouchableOpacity
                style={[styles.controlButton, styles.selectAllButton]}
                onPress={selectAllGroups}
              >
                <Text style={[styles.controlButtonText, styles.selectAllButtonText]}>
                  ✅ Select All
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.controlButton, styles.clearAllButton]}
                onPress={deselectAllGroups}
              >
                <Text style={[styles.controlButtonText, styles.clearAllButtonText]}>
                  ❌ Clear All
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {selectedGroups && (
          <Text style={styles.selectedCount}>
            {selectedGroups.length} of {groups.length} groups selected
          </Text>
        )}

        {/* Groupsets Manager */}
        <GroupsetsManager
          groups={groups}
          selectedGroups={groups.filter(group => selectedGroups && selectedGroups.includes(group.id))}
          onLoadGroupset={handleLoadGroupset}
        />

        {filteredGroups.length === 0 ? (
          <View style={styles.emptyState}>
            {isLoading ? (
              <>
                <ActivityIndicator size="large" color="#1877f2" />
                <Text style={styles.emptyStateText}>Loading groups...</Text>
              </>
            ) : groups.length === 0 ? (
              <>
                <Text style={styles.emptyStateText}>
                  No groups found. {lastFetchError ? 'Try refreshing or add groups manually.' : 'Click "Refresh Groups" to fetch from Facebook!'}
                </Text>
              </>
            ) : (
              <Text style={styles.emptyStateText}>
                No groups match your search. Try a different search term.
              </Text>
            )}
          </View>
        ) : (
          <FlatList
            data={filteredGroups}
            renderItem={renderGroupItem}
            keyExtractor={(item) => item.id}
            style={styles.groupsList}
            showsVerticalScrollIndicator={false}
            numColumns={2}
            columnWrapperStyle={styles.groupRow}
            contentContainerStyle={styles.groupsContainer}
            ListFooterComponent={postComposer}
            ListFooterComponentStyle={styles.postComposerContainer}
            refreshControl={
              <RefreshControl
                refreshing={isFetching}
                onRefresh={fetchGroupsFromFacebook}
                colors={['#6366f1']}
                tintColor={'#6366f1'}
              />
            }
          />
        )}
      </View>
    </View>
  );
};

const createStyles = (theme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  statusSection: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  fetchingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.info + '20',
    padding: borderRadius.md,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.sm,
  },
  fetchingText: {
    marginLeft: spacing.sm,
    color: theme.colors.info,
    ...typography.caption,
  },
  errorBanner: {
    backgroundColor: theme.colors.error + '20',
    padding: borderRadius.md,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.sm,
  },
  errorText: {
    color: theme.colors.error,
    ...typography.caption,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  refreshButton: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    padding: spacing.md - 2,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  refreshButtonText: {
    color: 'white',
    ...typography.button,
    letterSpacing: 0.5,
  },
  manualAddButton: {
    backgroundColor: theme.colors.success,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md - 2,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    shadowColor: theme.colors.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  manualAddButtonText: {
    color: 'white',
    ...typography.button,
    letterSpacing: 0.5,
  },
  disabledButton: {
    backgroundColor: theme.colors.border,
  },
  searchSection: {
    backgroundColor: theme.colors.surface,
    marginHorizontal: spacing.md,
    padding: spacing.lg - 4,
    borderRadius: spacing.md,
    marginBottom: spacing.md,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  searchInputContainer: {
    position: 'relative',
    marginBottom: spacing.sm,
  },
  searchInput: {
    borderWidth: 2,
    borderColor: theme.colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    paddingRight: 50,
    backgroundColor: theme.colors.input,
    color: theme.colors.text,
    ...typography.bodyMedium,
  },
  clearSearchButton: {
    position: 'absolute',
    right: spacing.md,
    top: spacing.md,
    width: spacing.lg,
    height: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.border,
    borderRadius: borderRadius.md,
  },
  clearSearchText: {
    color: theme.colors.textSecondary,
    ...typography.captionSemibold,
    lineHeight: 14,
  },
  searchResults: {
    color: theme.colors.primary,
    ...typography.smallSemibold,
    marginBottom: borderRadius.md,
    fontStyle: 'italic',
  },
  sortControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sortLabel: {
    color: theme.colors.textSecondary,
    ...typography.captionMedium,
  },
  sortOption: {
    backgroundColor: theme.colors.surfaceSecondary,
    paddingHorizontal: borderRadius.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: spacing.xs + 2,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  sortOptionActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  sortOptionText: {
    color: theme.colors.textSecondary,
    ...typography.small,
  },
  sortOptionTextActive: {
    color: 'white',
    ...typography.smallSemibold,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: spacing.lg,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  addGroupSection: {
    backgroundColor: theme.colors.surface,
    marginHorizontal: spacing.md,
    padding: spacing.lg - 4,
    borderRadius: spacing.md,
    marginBottom: spacing.lg - 4,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  sectionTitle: {
    color: theme.colors.text,
    marginBottom: borderRadius.md,
    ...typography.h4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
    backgroundColor: '#fafafa',
  },
  addButton: {
    backgroundColor: '#1877f2',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    marginBottom: 8,
  },
  addButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  helpText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  groupsListSection: {
    flex: 1,
    backgroundColor: 'white',
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    marginBottom: 16,
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  selectionControls: {
    flexDirection: 'row',
    gap: 8,
  },
  controlButton: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  controlButtonText: {
    color: '#1565c0',
    fontSize: 12,
    fontWeight: '500',
  },
  selectAllButton: {
    backgroundColor: '#dcfce7',
  },
  selectAllButtonText: {
    color: '#166534',
  },
  clearAllButton: {
    backgroundColor: '#fee2e2',
  },
  clearAllButtonText: {
    color: '#dc2626',
  },
  selectedCount: {
    fontSize: 14,
    color: '#1877f2',
    marginBottom: 12,
    fontWeight: '500',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
  },
  groupsList: {
    flex: 1,
  },
  groupItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  groupSwitch: {
    marginRight: 12,
  },
  groupInfo: {
    flex: 1,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  groupName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  facebookBadge: {
    backgroundColor: '#1877f2',
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  groupMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  groupMembers: {
    fontSize: 11,
    color: '#666',
  },
  adminBadge: {
    fontSize: 10,
    color: '#ff9800',
  },
  groupId: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  groupDate: {
    fontSize: 10,
    color: '#999',
  },
  removeButton: {
    backgroundColor: '#fee',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fcc',
  },
  removeButtonText: {
    color: '#c33',
    fontSize: 12,
    fontWeight: '500',
  },
  
  // Modern Card-based Group Item Styles
  groupCard: {
    backgroundColor: 'white',
    marginHorizontal: 4,
    marginVertical: 6,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 2,
    borderColor: '#f1f5f9',
    flex: 1,
  },
  groupCardSelected: {
    borderColor: '#6366f1',
    shadowColor: '#6366f1',
    shadowOpacity: 0.15,
    elevation: 4,
    transform: [{ scale: 1.02 }],
  },
  selectionIndicator: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 1,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#d1d5db',
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  checkMark: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  groupContent: {
    padding: 16,
    paddingRight: 50,
  },
  groupCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  groupTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  groupNameNew: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1a1a1a',
    flex: 1,
    lineHeight: 22,
  },
  fbBadgeNew: {
    backgroundColor: '#1877f2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginLeft: 8,
  },
  fbBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  removeButtonNew: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  removeButtonTextNew: {
    color: '#dc2626',
    fontSize: 16,
    fontWeight: 'bold',
    lineHeight: 16,
  },
  groupMetaNew: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    flexWrap: 'wrap',
    gap: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafb',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metaIcon: {
    fontSize: 12,
    marginRight: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  adminBadgeNew: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  adminBadgeText: {
    color: '#d97706',
    fontSize: 11,
    fontWeight: '700',
  },
  groupFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  groupIdNew: {
    fontSize: 11,
    color: '#94a3b8',
    fontFamily: 'monospace',
    fontWeight: '500',
  },
  groupDateNew: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },
  groupRow: {
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  groupsContainer: {
    paddingBottom: 100, // Extra space for FAB
  },
  postComposerContainer: {
    marginTop: 16,
  },
});

export default GroupsManager;