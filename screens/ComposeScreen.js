import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
// Removed colors.js import - now using ThemeContext only
import { useTheme } from '../ThemeContext';

// Import design system constants
const spacing = {
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32
};
const typography = {
  h2: { fontSize: 24, fontWeight: 'bold' },
  h4: { fontSize: 18, fontWeight: '600' },
  body: { fontSize: 16 },
  button: { fontSize: 16, fontWeight: '600' },
  caption: { fontSize: 14 }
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
  large: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8
  }
};
import { useSelectedGroups } from '../SelectedGroupsContext';

const ComposeScreen = ({ navigation, route }) => {
  const { theme, isDark } = useTheme();
  
  // Create dynamic styles function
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
    contentInput: {
      borderWidth: 1,
      borderRadius: borderRadius.md,
      padding: spacing.md,
      height: 120,
      ...typography.body,
    },
    contentMeta: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      marginTop: spacing.sm,
    },
    characterCount: {
      ...typography.caption,
    },
    imagesContainer: {
      gap: spacing.md,
    },
    imagesScrollView: {
      maxHeight: 200,
    },
    imagesScrollContent: {
      gap: spacing.md,
      paddingRight: spacing.md,
    },
    imageItem: {
      width: 160,
    },
    imageContainer: {
      position: 'relative',
    },
    imageIndexBadge: {
      position: 'absolute',
      bottom: spacing.sm,
      left: spacing.sm,
      backgroundColor: 'rgba(0, 0, 0, 0.7)',
      borderRadius: 12,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    imageIndexText: {
      color: 'white',
      fontSize: 12,
      fontWeight: 'bold',
    },
    imagesSummary: {
      backgroundColor: theme.colors.surfaceSecondary,
      padding: spacing.md,
      borderRadius: borderRadius.md,
      gap: spacing.sm,
    },
    imagesSummaryText: {
      ...typography.caption,
      textAlign: 'center',
    },
    imagesActions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    addMoreImagesButton: {
      flex: 1,
      backgroundColor: theme.colors.primary,
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      alignItems: 'center',
    },
    addMoreImagesButtonText: {
      ...typography.caption,
      color: 'white',
      fontWeight: '600',
    },
    removeAllImagesButton: {
      flex: 1,
      backgroundColor: theme.colors.secondary,
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      alignItems: 'center',
    },
    removeAllImagesButtonText: {
      ...typography.caption,
      color: 'white',
      fontWeight: '600',
    },
    selectedImage: {
      width: '100%',
      height: 200,
      borderRadius: borderRadius.md,
    },
    imageOverlay: {
      position: 'absolute',
      top: spacing.sm,
      right: spacing.sm,
    },
    removeImageButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: 'rgba(0, 0, 0, 0.7)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    removeImageButtonText: {
      color: 'white',
      fontSize: 20,
      fontWeight: 'bold',
    },
    imageInfo: {
      marginTop: spacing.sm,
    },
    imageInfoText: {
      ...typography.caption,
      textAlign: 'center',
    },
    addImageButton: {
      borderWidth: 2,
      borderColor: theme.colors.border,
      borderStyle: 'dashed',
      borderRadius: borderRadius.md,
      paddingVertical: spacing.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addImageIcon: {
      fontSize: 32,
      marginBottom: spacing.sm,
    },
    addImageText: {
      ...typography.body,
    },
    changeImageButton: {
      backgroundColor: theme.colors.primary,
      padding: spacing.md,
      borderRadius: borderRadius.md,
      alignItems: 'center',
      marginTop: spacing.md,
    },
    changeImageButtonText: {
      ...typography.button,
      color: 'white',
    },
    groupsBadgeContainer: {
      backgroundColor: theme.colors.selectionLight,
      padding: spacing.md,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: theme.colors.selection,
    },
    groupsBadgeText: {
      ...typography.body,
      textAlign: 'center',
    },
    selectGroupsButton: {
      backgroundColor: theme.colors.secondary,
      padding: spacing.md,
      borderRadius: borderRadius.md,
      alignItems: 'center',
    },
    selectGroupsButtonText: {
      ...typography.button,
      color: 'white',
    },
    fabContainer: {
      position: 'absolute',
      bottom: spacing.lg,
      left: spacing.lg,
      right: spacing.lg,
      alignItems: 'center',
    },
    fab: {
      backgroundColor: theme.colors.secondary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.xl,
      ...shadows.large,
      minWidth: 200,
    },
    fabDisabled: {
      backgroundColor: theme.colors.border,
      opacity: 0.5,
    },
    fabIcon: {
      fontSize: 20,
      marginRight: spacing.sm,
    },
    fabText: {
      ...typography.button,
      color: 'white',
    },
    fabHintContainer: {
      marginTop: spacing.md,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
    },
    fabHint: {
      ...typography.caption,
      color: 'white',
      textAlign: 'center',
    },
  });
  
  const styles = createStyles(theme);
  const { selectedGroups, selectedCount } = useSelectedGroups();
  const [content, setContent] = useState('');
  const [selectedImages, setSelectedImages] = useState([]);

  const characterLimit = 2000;
  const remainingChars = characterLimit - content.length;

  const pickImageFromGallery = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (!permissionResult.granted) {
        Alert.alert(
          'Permission Required',
          'Please grant access to your photo library to select images.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.8,
        base64: true,
        selectionLimit: 10,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        // Validate and filter images
        const validImages = [];
        const invalidImages = [];
        
        for (const asset of result.assets) {
          // Check file size (limit to 10MB per image)
          if (asset.fileSize && asset.fileSize > 10 * 1024 * 1024) {
            invalidImages.push(`Image too large (${(asset.fileSize / 1024 / 1024).toFixed(1)}MB)`);
            continue;
          }
          
          // Check if base64 data exists
          if (!asset.base64) {
            invalidImages.push('Invalid image data');
            continue;
          }
          
          // Check image type
          const mimeType = asset.mimeType || 'image/jpeg';
          if (!['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'].includes(mimeType.toLowerCase())) {
            invalidImages.push(`Unsupported format: ${mimeType}`);
            continue;
          }
          
          validImages.push({
            id: `${Date.now()}_${Math.random()}`,
            uri: asset.uri,
            data: asset.base64,
            type: mimeType,
            width: asset.width || 0,
            height: asset.height || 0,
            fileSize: asset.fileSize || 0
          });
        }
        
        if (validImages.length > 0) {
          setSelectedImages(prevImages => {
            const totalImages = prevImages.length + validImages.length;
            
            // Check total image limit
            if (totalImages > 10) {
              Alert.alert(
                'Too Many Images',
                `You can only upload up to 10 images total. Only adding first ${10 - prevImages.length} image(s).`
              );
              return [...prevImages, ...validImages.slice(0, 10 - prevImages.length)];
            }
            
            return [...prevImages, ...validImages];
          });
          
          console.log(`📸 ${validImages.length} image(s) selected from gallery`);
          
          if (invalidImages.length > 0) {
            Alert.alert(
              'Some Images Skipped',
              `Added ${validImages.length} images.\n\nSkipped ${invalidImages.length}:\n${invalidImages.slice(0, 3).join('\n')}${invalidImages.length > 3 ? '\n...' : ''}`
            );
          }
        } else {
          Alert.alert(
            'No Valid Images',
            `No images could be processed:\n${invalidImages.slice(0, 3).join('\n')}${invalidImages.length > 3 ? '\n...' : ''}`
          );
        }
      }
    } catch (error) {
      console.error('Error picking image from gallery:', error);
      Alert.alert('Error', `Failed to select images: ${error.message || 'Unknown error'}`);
    }
  };

  const takePhotoWithCamera = async () => {
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      
      if (!permissionResult.granted) {
        Alert.alert(
          'Permission Required',
          'Please grant camera access to take photos.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0]; // Camera only takes one photo
        
        // Check if we've reached the image limit
        if (selectedImages.length >= 10) {
          Alert.alert(
            'Maximum Images Reached',
            'You can only upload up to 10 images. Please remove some images first.'
          );
          return;
        }
        
        // Validate camera photo
        if (!asset.base64) {
          Alert.alert('Error', 'Failed to capture photo data. Please try again.');
          return;
        }
        
        // Check file size (limit to 10MB)
        if (asset.fileSize && asset.fileSize > 10 * 1024 * 1024) {
          Alert.alert(
            'Photo Too Large',
            `Photo is too large (${(asset.fileSize / 1024 / 1024).toFixed(1)}MB). Maximum size is 10MB.`
          );
          return;
        }
        
        const imageData = {
          id: `${Date.now()}_${Math.random()}`,
          uri: asset.uri,
          data: asset.base64,
          type: asset.mimeType || 'image/jpeg',
          width: asset.width || 0,
          height: asset.height || 0,
          fileSize: asset.fileSize || 0
        };
        
        setSelectedImages(prevImages => [...prevImages, imageData]);
        console.log('📸 Photo taken with camera');
      }
    } catch (error) {
      console.error('Error taking photo with camera:', error);
      Alert.alert('Error', `Failed to take photo: ${error.message || 'Unknown error'}`);
    }
  };

  const showImagePicker = () => {
    // Full functionality - show all options
    Alert.alert(
      'Select Image',
      'Choose how you want to add an image to your post',
      [
        { text: 'Camera', onPress: takePhotoWithCamera },
        { text: 'Photo Library', onPress: pickImageFromGallery },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };


  const removeImage = (imageId) => {
    setSelectedImages(prevImages => prevImages.filter(img => img.id !== imageId));
  };

  const removeAllImages = () => {
    setSelectedImages([]);
  };

  const canProceed = () => {
    return content.trim().length > 0 && selectedCount > 0;
  };

  const proceedToPost = () => {
    if (!canProceed()) {
      Alert.alert(
        'Missing Information',
        'Please add content to your post and ensure groups are selected.'
      );
      return;
    }

    navigation.navigate('Post', {
      content: content.trim(),
      selectedImages,
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <StatusBar 
        backgroundColor={theme.colors.surface} 
        barStyle={isDark ? "light-content" : "dark-content"} 
      />
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
            Compose Post
          </Text>
          <Text style={[styles.headerSubtitle, { color: theme.colors.textSecondary }]}>
            Create content for {selectedCount} selected group{selectedCount !== 1 ? 's' : ''}
          </Text>
        </View>

        {/* Content Section */}
        <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            📝 Post Content
          </Text>
          
          <TextInput
            style={[
              styles.contentInput,
              { 
                backgroundColor: theme.colors.background,
                color: theme.colors.text,
                borderColor: theme.colors.border,
              }
            ]}
            placeholder="What's on your mind? Share your thoughts with your groups..."
            placeholderTextColor={theme.colors.textTertiary}
            value={content}
            onChangeText={setContent}
            multiline
            textAlignVertical="top"
            maxLength={characterLimit}
          />
          
          <View style={styles.contentMeta}>
            <Text style={[
              styles.characterCount,
              { 
                color: remainingChars < 100 ? theme.colors.warning : theme.colors.textSecondary 
              }
            ]}>
              {remainingChars} characters remaining
            </Text>
          </View>
        </View>

        {/* Image Section */}
        <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            📷 Add Images (Optional)
          </Text>
          
          {selectedImages.length > 0 ? (
            <View style={styles.imagesContainer}>
              {/* Images Grid */}
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                style={styles.imagesScrollView}
                contentContainerStyle={styles.imagesScrollContent}
              >
                {selectedImages.map((image, index) => (
                  <View key={image.id} style={styles.imageItem}>
                    <View style={styles.imageContainer}>
                      <Image 
                        source={{ uri: image.uri }} 
                        style={styles.selectedImage}
                        resizeMode="cover"
                      />
                      <View style={styles.imageOverlay}>
                        <TouchableOpacity 
                          style={styles.removeImageButton}
                          onPress={() => removeImage(image.id)}
                        >
                          <Text style={styles.removeImageButtonText}>×</Text>
                        </TouchableOpacity>
                      </View>
                      <View style={styles.imageIndexBadge}>
                        <Text style={styles.imageIndexText}>{index + 1}</Text>
                      </View>
                    </View>
                    <View style={styles.imageInfo}>
                      <Text style={[styles.imageInfoText, { color: theme.colors.textSecondary }]}>
                        {image.width} × {image.height}
                        {image.fileSize && ` • ${(image.fileSize / 1024 / 1024).toFixed(1)}MB`}
                      </Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
              
              {/* Summary and Actions */}
              <View style={styles.imagesSummary}>
                <Text style={[styles.imagesSummaryText, { color: theme.colors.textSecondary }]}>
                  {selectedImages.length} image{selectedImages.length !== 1 ? 's' : ''} selected
                </Text>
                <View style={styles.imagesActions}>
                  <TouchableOpacity 
                    style={styles.addMoreImagesButton}
                    onPress={showImagePicker}
                  >
                    <Text style={styles.addMoreImagesButtonText}>+ Add More</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.removeAllImagesButton}
                    onPress={removeAllImages}
                  >
                    <Text style={styles.removeAllImagesButtonText}>Remove All</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : (
            <TouchableOpacity 
              style={[styles.addImageButton, { backgroundColor: theme.colors.background }]}
              onPress={showImagePicker}
            >
              <Text style={styles.addImageIcon}>📸</Text>
              <Text style={[styles.addImageText, { color: theme.colors.textSecondary }]}>
                Tap to add images • Multiple selection supported
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Target Groups Section */}
        <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            🎯 Target Groups ({selectedCount})
          </Text>
          
          {selectedCount > 0 ? (
            <View style={styles.groupsBadgeContainer}>
              <Text style={[styles.groupsBadgeText, { color: theme.colors.textSecondary }]}>
                Your post will be shared to {selectedCount} selected group{selectedCount !== 1 ? 's' : ''}
              </Text>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.selectGroupsButton}
              onPress={() => navigation.navigate('Groups')}
            >
              <Text style={styles.selectGroupsButtonText}>
                Select Groups First
              </Text>
            </TouchableOpacity>
          )}
        </View>


        {/* Spacing for FAB */}
        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Floating Action Button */}
      <View style={styles.fabContainer}>
        <TouchableOpacity
          style={[
            styles.fab,
            !canProceed() && styles.fabDisabled
          ]}
          onPress={proceedToPost}
          disabled={!canProceed()}
        >
          <Text style={styles.fabIcon}>🚀</Text>
          <Text style={styles.fabText}>
            Review & Post
          </Text>
        </TouchableOpacity>
        
        {!canProceed() && (
          <View style={styles.fabHintContainer}>
            <Text style={styles.fabHint}>
              {selectedCount === 0 ? 'Select groups first' : 'Add content to continue'}
            </Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

export default ComposeScreen;