import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SelectedGroupsContext = createContext();

// Custom hook to use the context
export const useSelectedGroups = () => {
  const context = useContext(SelectedGroupsContext);
  if (!context) {
    throw new Error('useSelectedGroups must be used within a SelectedGroupsProvider');
  }
  return context;
};

// Provider component
export const SelectedGroupsProvider = ({ children }) => {
  const [allGroups, setAllGroups] = useState([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Storage keys
  const GROUPS_KEY = 'selected_groups_v1';
  const GROUPS_DATA_KEY = 'groups_data_v1';

  // Load stored data on init
  useEffect(() => {
    loadStoredData();
  }, []);

  // Save data whenever selection changes
  useEffect(() => {
    saveSelectedGroups();
  }, [selectedGroupIds]);

  useEffect(() => {
    saveGroupsData();
  }, [allGroups]);

  const loadStoredData = async () => {
    try {
      setIsLoading(true);
      
      // Load selected groups
      const storedSelection = await getStoredValue(GROUPS_KEY);
      if (storedSelection) {
        const parsed = JSON.parse(storedSelection);
        setSelectedGroupIds(parsed);
      }

      // Load groups data
      const storedGroups = await getStoredValue(GROUPS_DATA_KEY);
      if (storedGroups) {
        const parsed = JSON.parse(storedGroups);
        setAllGroups(parsed);
      } else {
        // No stored groups - they will be fetched when user navigates to Groups screen
        console.log('📭 No stored groups found - user needs to fetch from Facebook');
      }
    } catch (error) {
      console.error('Failed to load stored data:', error);
      // Don't initialize demo data - let user fetch real groups
      console.log('📭 Error loading stored data - user needs to fetch real groups from Facebook');
    } finally {
      setIsLoading(false);
    }
  };


  const getStoredValue = async (key) => {
    try {
      if (Platform.OS === 'web') {
        // Use localStorage for web
        return localStorage.getItem(key);
      } else {
        // Use SecureStore for mobile
        return await SecureStore.getItemAsync(key);
      }
    } catch (error) {
      console.error(`Failed to get stored value for ${key}:`, error);
      return null;
    }
  };

  const setStoredValue = async (key, value) => {
    try {
      if (Platform.OS === 'web') {
        // Use localStorage for web
        localStorage.setItem(key, value);
      } else {
        // Use SecureStore for mobile
        await SecureStore.setItemAsync(key, value);
      }
    } catch (error) {
      console.error(`Failed to store value for ${key}:`, error);
    }
  };

  const saveSelectedGroups = async () => {
    try {
      await setStoredValue(GROUPS_KEY, JSON.stringify(selectedGroupIds));
    } catch (error) {
      console.error('Failed to save selected groups:', error);
    }
  };

  const saveGroupsData = async () => {
    try {
      if (allGroups.length > 0) {
        await setStoredValue(GROUPS_DATA_KEY, JSON.stringify(allGroups));
      }
    } catch (error) {
      console.error('Failed to save groups data:', error);
    }
  };

  // Context methods
  const toggleGroupSelection = (groupId) => {
    setSelectedGroupIds(prev => {
      if (prev.includes(groupId)) {
        return prev.filter(id => id !== groupId);
      } else {
        return [...prev, groupId];
      }
    });
  };

  const selectAllGroups = (groupIds = null) => {
    const idsToSelect = groupIds || allGroups.map(group => group.id);
    setSelectedGroupIds(idsToSelect);
  };

  const deselectAllGroups = () => {
    setSelectedGroupIds([]);
  };

  const selectGroups = (groupIds) => {
    setSelectedGroupIds(groupIds);
  };

  const updateAllGroups = (groups) => {
    setAllGroups(groups);
  };

  const addGroups = (newGroups) => {
    setAllGroups(prev => {
      // Merge new groups, avoiding duplicates
      const existingIds = new Set(prev.map(g => g.id));
      const uniqueNewGroups = newGroups.filter(g => !existingIds.has(g.id));
      return [...prev, ...uniqueNewGroups];
    });
  };

  const removeGroup = (groupId) => {
    setAllGroups(prev => prev.filter(g => g.id !== groupId));
    setSelectedGroupIds(prev => prev.filter(id => id !== groupId));
  };

  // Computed values
  const selectedGroups = allGroups.filter(group => selectedGroupIds.includes(group.id));
  const filteredGroups = allGroups.filter(group => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return group.name.toLowerCase().includes(query) || 
           group.id.includes(query);
  });

  const contextValue = {
    // State
    allGroups,
    selectedGroupIds,
    selectedGroups,
    filteredGroups,
    searchQuery,
    isLoading,
    
    // Computed
    selectedCount: selectedGroupIds.length,
    totalCount: allGroups.length,
    filteredCount: filteredGroups.length,
    
    // Actions
    toggleGroupSelection,
    selectAllGroups,
    deselectAllGroups,
    selectGroups,
    updateAllGroups,
    addGroups,
    removeGroup,
    setSearchQuery,
    
    // Utilities
    isGroupSelected: (groupId) => selectedGroupIds.includes(groupId),
    getGroupById: (groupId) => allGroups.find(g => g.id === groupId),
    
    // Persistence
    loadStoredData,
    saveSelectedGroups,
  };

  return (
    <SelectedGroupsContext.Provider value={contextValue}>
      {children}
    </SelectedGroupsContext.Provider>
  );
};

export default SelectedGroupsProvider;