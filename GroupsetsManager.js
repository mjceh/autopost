import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
  Alert
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useToast } from './ToastContext';
import { useConfirmation } from './useConfirmation';

const GroupsetsManager = ({ 
  groups, 
  selectedGroups, 
  onLoadGroupset, 
  onGroupsetsChange 
}) => {
  const toast = useToast();
  const { confirmDanger, confirmWarning, ConfirmationComponent } = useConfirmation();
  const [groupsets, setGroupsets] = useState([]);
  const [newGroupsetName, setNewGroupsetName] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);

  // Load saved groupsets on component mount
  useEffect(() => {
    loadGroupsets();
  }, []);

  // Notify parent when groupsets change
  useEffect(() => {
    if (onGroupsetsChange) {
      onGroupsetsChange(groupsets);
    }
  }, [groupsets, onGroupsetsChange]);

  const loadGroupsets = async () => {
    try {
      const savedGroupsets = await SecureStore.getItemAsync('facebook_groupsets');
      if (savedGroupsets) {
        const parsed = JSON.parse(savedGroupsets);
        setGroupsets(parsed);
      }
    } catch (error) {
      console.error('Error loading groupsets:', error);
      toast.error('Failed to load saved groupsets');
    }
  };

  const saveGroupsets = async (updatedGroupsets) => {
    try {
      await SecureStore.setItemAsync('facebook_groupsets', JSON.stringify(updatedGroupsets));
      setGroupsets(updatedGroupsets);
    } catch (error) {
      console.error('Error saving groupsets:', error);
      toast.error('Failed to save groupset');
    }
  };

  const handleSaveGroupset = async () => {
    if (!newGroupsetName.trim()) {
      toast.warning('Please enter a name for the groupset');
      return;
    }

    if (selectedGroups.length === 0) {
      toast.warning('Please select at least one group to save');
      return;
    }

    // Check if name already exists
    const existingGroupset = groupsets.find(gs => gs.name.toLowerCase() === newGroupsetName.toLowerCase());
    if (existingGroupset) {
      const confirmed = await confirmWarning({
        title: 'Groupset Exists',
        message: `A groupset named "${newGroupsetName}" already exists. Do you want to overwrite it?`,
        confirmText: 'Overwrite',
        icon: '⚠️',
      });
      
      if (confirmed) {
        saveNewGroupset(true);
      }
      return;
    }

    saveNewGroupset(false);
  };

  const saveNewGroupset = (isOverwrite) => {
    const newGroupset = {
      id: isOverwrite ? 
        groupsets.find(gs => gs.name.toLowerCase() === newGroupsetName.toLowerCase()).id :
        Date.now().toString(),
      name: newGroupsetName,
      groupIds: selectedGroups.map(group => group.id),
      groupCount: selectedGroups.length,
      createdAt: new Date().toISOString(),
      lastUsed: new Date().toISOString()
    };

    let updatedGroupsets;
    if (isOverwrite) {
      updatedGroupsets = groupsets.map(gs => 
        gs.name.toLowerCase() === newGroupsetName.toLowerCase() ? newGroupset : gs
      );
    } else {
      updatedGroupsets = [...groupsets, newGroupset].sort((a, b) => a.name.localeCompare(b.name));
    }

    saveGroupsets(updatedGroupsets);
    setNewGroupsetName('');
    toast.success(`Groupset "${newGroupsetName}" saved successfully!`);
  };

  const handleLoadGroupset = (groupset) => {
    // Update last used timestamp
    const updatedGroupsets = groupsets.map(gs => 
      gs.id === groupset.id ? { ...gs, lastUsed: new Date().toISOString() } : gs
    );
    saveGroupsets(updatedGroupsets);

    // Find the actual group objects
    const groupsToSelect = groups.filter(group => groupset.groupIds.includes(group.id));
    
    if (groupsToSelect.length === 0) {
      toast.warning('No groups found for this groupset. The groups may have been removed from your account.');
      return;
    }

    if (groupsToSelect.length !== groupset.groupIds.length) {
      toast.warning(`Only ${groupsToSelect.length} of ${groupset.groupIds.length} groups were found. Some groups may have been removed from your account.`);
    }

    onLoadGroupset(groupsToSelect);
    toast.success(`Loaded "${groupset.name}" with ${groupsToSelect.length} groups`);
  };

  const handleDeleteGroupset = async (groupset) => {
    const confirmed = await confirmDanger({
      title: 'Delete Groupset',
      message: `Are you sure you want to delete "${groupset.name}"? This action cannot be undone.`,
      confirmText: 'Delete',
      icon: '🗑️',
    });
    
    if (confirmed) {
      const updatedGroupsets = groupsets.filter(gs => gs.id !== groupset.id);
      saveGroupsets(updatedGroupsets);
      toast.success(`Deleted "${groupset.name}"`);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <TouchableOpacity 
        style={styles.header}
        onPress={() => setIsExpanded(!isExpanded)}
      >
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>💾 Saved Groupsets</Text>
          <Text style={styles.headerSubtitle}>
            {groupsets.length} saved • Tap to {isExpanded ? 'collapse' : 'expand'}
          </Text>
        </View>
        <Text style={styles.expandIcon}>
          {isExpanded ? '📖' : '📚'}
        </Text>
      </TouchableOpacity>

      {isExpanded && (
        <View style={styles.expandedContent}>
          {/* Save New Groupset */}
          <View style={styles.saveSection}>
            <Text style={styles.sectionTitle}>Save Current Selection</Text>
            <View style={styles.saveForm}>
              <TextInput
                style={styles.nameInput}
                placeholder="Enter groupset name..."
                placeholderTextColor="#94a3b8"
                value={newGroupsetName}
                onChangeText={setNewGroupsetName}
              />
              <TouchableOpacity 
                style={[
                  styles.saveButton,
                  (!newGroupsetName.trim() || selectedGroups.length === 0) && styles.saveButtonDisabled
                ]}
                onPress={handleSaveGroupset}
                disabled={!newGroupsetName.trim() || selectedGroups.length === 0}
              >
                <Text style={[
                  styles.saveButtonText,
                  (!newGroupsetName.trim() || selectedGroups.length === 0) && styles.saveButtonTextDisabled
                ]}>
                  💾 Save
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.selectionInfo}>
              Current selection: {selectedGroups.length} groups
            </Text>
          </View>

          {/* Groupsets List */}
          {groupsets.length > 0 ? (
            <ScrollView style={styles.groupsetsList} showsVerticalScrollIndicator={false}>
              <Text style={styles.sectionTitle}>Your Groupsets</Text>
              {groupsets.map((groupset) => (
                <View key={groupset.id} style={styles.groupsetCard}>
                  <View style={styles.groupsetInfo}>
                    <Text style={styles.groupsetName}>{groupset.name}</Text>
                    <Text style={styles.groupsetDetails}>
                      {groupset.groupCount} groups • Created {formatDate(groupset.createdAt)}
                    </Text>
                    {groupset.lastUsed !== groupset.createdAt && (
                      <Text style={styles.groupsetLastUsed}>
                        Last used {formatDate(groupset.lastUsed)}
                      </Text>
                    )}
                  </View>
                  <View style={styles.groupsetActions}>
                    <TouchableOpacity 
                      style={styles.loadButton}
                      onPress={() => handleLoadGroupset(groupset)}
                    >
                      <Text style={styles.loadButtonText}>📥 Load</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={styles.deleteButton}
                      onPress={() => handleDeleteGroupset(groupset)}
                    >
                      <Text style={styles.deleteButtonText}>🗑️</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateTitle}>No Saved Groupsets</Text>
              <Text style={styles.emptyStateText}>
                Select some groups and save them as a groupset for quick access later
              </Text>
            </View>
          )}
        </View>
      )}
      <ConfirmationComponent />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'white',
    borderRadius: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 2,
  },
  expandIcon: {
    fontSize: 20,
    marginLeft: 12,
  },
  expandedContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  saveSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 12,
  },
  saveForm: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  nameInput: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: '#1a1a1a',
    backgroundColor: '#f8fafb',
  },
  saveButton: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#e2e8f0',
  },
  saveButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '700',
  },
  saveButtonTextDisabled: {
    color: '#94a3b8',
  },
  selectionInfo: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  groupsetsList: {
    maxHeight: 300,
  },
  groupsetCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8fafb',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  groupsetInfo: {
    flex: 1,
  },
  groupsetName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  groupsetDetails: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 2,
  },
  groupsetLastUsed: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '400',
    marginTop: 1,
  },
  groupsetActions: {
    flexDirection: 'row',
    gap: 8,
  },
  loadButton: {
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  loadButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '700',
  },
  deleteButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonText: {
    fontSize: 12,
  },
  emptyState: {
    alignItems: 'center',
    padding: 24,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 4,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default GroupsetsManager;