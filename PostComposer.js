/**
 * PostComposer - Component for composing Facebook posts
 * Handles text content and image selection
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  StyleSheet,
  ScrollView
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';

const PostComposer = ({ 
  content, 
  onContentChange, 
  selectedImages, 
  onImagesChange,
  selectedGroupsCount = 0 
}) => {
  const [isImagePickerVisible, setIsImagePickerVisible] = useState(false);

  /**
   * Pick image from gallery
   */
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
        selectionLimit: 10, // Limit to 10 images to prevent memory issues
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
          const currentImages = selectedImages || [];
          const totalImages = currentImages.length + validImages.length;
          
          // Check total image limit
          if (totalImages > 10) {
            Alert.alert(
              'Too Many Images',
              `You can only upload up to 10 images total. Please remove ${totalImages - 10} image(s) first.`
            );
            return;
          }
          
          const updatedImages = [...currentImages, ...validImages];
          onImagesChange && onImagesChange(updatedImages);
          console.log(`📸 ${validImages.length} image(s) selected from gallery`);
          
          if (invalidImages.length > 0) {
            Alert.alert(
              'Some Images Skipped',
              `${validImages.length} images added successfully.\n\nSkipped ${invalidImages.length} images:\n${invalidImages.slice(0, 3).join('\n')}${invalidImages.length > 3 ? '\n...' : ''}`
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
      Alert.alert('Error', `Failed to select images from gallery: ${error.message || 'Unknown error'}`);
    }
  };

  /**
   * Take photo with camera
   */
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

      const currentImages = selectedImages || [];
      if (currentImages.length >= 10) {
        Alert.alert(
          'Maximum Images Reached',
          'You can only upload up to 10 images. Please remove some images first.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0]; // Camera only takes one photo
        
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
        
        const updatedImages = [...currentImages, imageData];
        onImagesChange && onImagesChange(updatedImages);
        console.log('📷 Photo taken with camera');
      }
    } catch (error) {
      console.error('Error taking photo with camera:', error);
      Alert.alert('Error', `Failed to take photo: ${error.message || 'Unknown error'}`);
    }
  };

  /**
   * Show image picker options
   */
  const showImagePicker = () => {
    Alert.alert(
      'Select Image',
      'Choose how you want to add an image to your post',
      [
        { text: 'Camera', onPress: takePhotoWithCamera },
        { text: 'Gallery', onPress: pickImageFromGallery },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  /**
   * Remove specific image by ID
   */
  const removeImage = (imageId) => {
    Alert.alert(
      'Remove Image',
      'Are you sure you want to remove this image from your post?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Remove', 
          style: 'destructive',
          onPress: () => {
            const updatedImages = (selectedImages || []).filter(img => img.id !== imageId);
            onImagesChange && onImagesChange(updatedImages);
            console.log('🗑️ Image removed from post');
          }
        }
      ]
    );
  };

  /**
   * Remove all images
   */
  const removeAllImages = () => {
    Alert.alert(
      'Remove All Images',
      'Are you sure you want to remove all images from your post?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Remove All', 
          style: 'destructive',
          onPress: () => {
            onImagesChange && onImagesChange([]);
            console.log('🗑️ All images removed from post');
          }
        }
      ]
    );
  };

  /**
   * Format file size
   */
  const formatFileSize = (bytes) => {
    if (!bytes) return '';
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <View style={styles.modernContainer}>
      {/* Modern Header */}
      <View style={styles.modernHeader}>
        <View style={styles.headerContent}>
          <Text style={styles.modernTitle}>Compose Post</Text>
          <Text style={styles.modernSubtitle}>Share your thoughts with multiple groups</Text>
        </View>
        
        {/* Groups Status Badge */}
        <View style={[
          styles.groupsBadge,
          selectedGroupsCount === 0 && styles.groupsBadgeWarning
        ]}>
          <Text style={[
            styles.groupsBadgeText,
            selectedGroupsCount === 0 && styles.groupsBadgeTextWarning
          ]}>
            {selectedGroupsCount === 0 ? '⚠️ Select Groups' : `📮 ${selectedGroupsCount} Groups`}
          </Text>
        </View>
      </View>

      {/* Modern Content Container */}
      <View style={styles.modernContentContainer}>
        {/* Modern Text Content Card */}
        <View style={styles.modernContentCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>What's on your mind?</Text>
            <View style={[
              styles.characterBadge,
              content && content.length > 4500 && styles.characterBadgeWarning,
              content && content.length === 5000 && styles.characterBadgeError
            ]}>
              <Text style={[
                styles.characterBadgeText,
                content && content.length > 4500 && styles.characterBadgeTextWarning,
                content && content.length === 5000 && styles.characterBadgeTextError
              ]}>
                {content ? content.length : 0}/5000
              </Text>
            </View>
          </View>
          
          <View style={styles.modernTextInputContainer}>
            <TextInput
              style={styles.modernTextInput}
              placeholder="Share your thoughts, ideas, or updates..."
              placeholderTextColor="#94a3b8"
              value={content}
              onChangeText={onContentChange}
              multiline
              numberOfLines={8}
              textAlignVertical="top"
              maxLength={5000}
            />
          </View>
        </View>

        {/* Modern Image Card */}
        <View style={styles.modernImageCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Add Images</Text>
            <Text style={styles.cardSubtitle}>Optional - Make your post more engaging</Text>
          </View>

          {(!selectedImages || selectedImages.length === 0) ? (
            <TouchableOpacity style={styles.modernImageSelector} onPress={showImagePicker}>
              <View style={styles.imageSelectorIcon}>
                <Text style={styles.imageSelectorIconText}>📷</Text>
              </View>
              <Text style={styles.imageSelectorTitle}>Add Photos</Text>
              <Text style={styles.imageSelectorSubtitle}>Camera or Gallery • Multiple Selection</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.modernSelectedImagesContainer}>
              {/* Images Grid */}
              <View style={styles.imagesGrid}>
                {selectedImages.map((image, index) => (
                  <View key={image.id} style={styles.imageGridItem}>
                    <View style={styles.imagePreviewContainer}>
                      <Image source={{ uri: image.uri }} style={styles.gridImagePreview} />
                      <TouchableOpacity 
                        style={styles.modernRemoveButton} 
                        onPress={() => removeImage(image.id)}
                      >
                        <Text style={styles.modernRemoveButtonText}>×</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.imageIndexLabel}>{index + 1}</Text>
                  </View>
                ))}
              </View>
              
              {/* Images Summary */}
              <View style={styles.modernImagesSummary}>
                <View style={styles.imagesSummaryRow}>
                  <View style={styles.imagesSummaryItem}>
                    <Text style={styles.imagesSummaryLabel}>Total Images</Text>
                    <Text style={styles.imagesSummaryValue}>{selectedImages.length}</Text>
                  </View>
                  <View style={styles.imagesSummaryItem}>
                    <Text style={styles.imagesSummaryLabel}>Total Size</Text>
                    <Text style={styles.imagesSummaryValue}>
                      {formatFileSize(selectedImages.reduce((sum, img) => sum + (img.fileSize || 0), 0))}
                    </Text>
                  </View>
                </View>
                
                <View style={styles.imagesActionRow}>
                  <TouchableOpacity style={styles.addMoreButton} onPress={showImagePicker}>
                    <Text style={styles.addMoreButtonText}>+ Add More</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.removeAllButton} onPress={removeAllImages}>
                    <Text style={styles.removeAllButtonText}>Remove All</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  // Modern PostComposer Styles
  modernContainer: {
    flex: 1,
    backgroundColor: '#f8fafb',
  },
  modernHeader: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  headerContent: {
    flex: 1,
  },
  modernTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1a1a1a',
    letterSpacing: -0.5,
  },
  modernSubtitle: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 2,
  },
  groupsBadge: {
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginLeft: 12,
  },
  groupsBadgeWarning: {
    backgroundColor: '#f59e0b',
  },
  groupsBadgeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  groupsBadgeTextWarning: {
    color: 'white',
  },
  modernContentContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  modernContentCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    marginTop: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  modernImageCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a1a',
    flex: 1,
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 4,
  },
  characterBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  characterBadgeWarning: {
    backgroundColor: '#fef3c7',
  },
  characterBadgeError: {
    backgroundColor: '#fee2e2',
  },
  characterBadgeText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  characterBadgeTextWarning: {
    color: '#d97706',
  },
  characterBadgeTextError: {
    color: '#dc2626',
  },
  modernTextInputContainer: {
    borderWidth: 2,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    backgroundColor: '#f8fafb',
  },
  modernTextInput: {
    padding: 16,
    fontSize: 16,
    color: '#1a1a1a',
    minHeight: 140,
    lineHeight: 24,
  },
  modernImageSelector: {
    borderWidth: 2,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    backgroundColor: '#f8fafb',
  },
  imageSelectorIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#6366f1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  imageSelectorIconText: {
    fontSize: 28,
  },
  imageSelectorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  imageSelectorSubtitle: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  modernSelectedImageContainer: {
    gap: 16,
  },
  modernSelectedImagesContainer: {
    gap: 16,
  },
  imagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'flex-start',
  },
  imageGridItem: {
    width: '48%',
    alignItems: 'center',
  },
  gridImagePreview: {
    width: '100%',
    height: 120,
    resizeMode: 'cover',
    borderRadius: 12,
  },
  imageIndexLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 4,
  },
  modernImagesSummary: {
    backgroundColor: '#f8fafb',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  imagesSummaryRow: {
    flexDirection: 'row',
    gap: 16,
  },
  imagesSummaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  imagesSummaryLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 4,
  },
  imagesSummaryValue: {
    fontSize: 14,
    color: '#1a1a1a',
    fontWeight: '700',
  },
  imagesActionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  addMoreButton: {
    flex: 1,
    backgroundColor: '#6366f1',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  addMoreButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  removeAllButton: {
    flex: 1,
    backgroundColor: '#ef4444',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  removeAllButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  imagePreviewContainer: {
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
  },
  modernSelectedImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  modernRemoveButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modernRemoveButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    lineHeight: 18,
  },
  modernImageInfo: {
    gap: 12,
  },
  imageInfoRow: {
    flexDirection: 'row',
    gap: 16,
  },
  imageInfoItem: {
    flex: 1,
    backgroundColor: '#f8fafb',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  imageInfoLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 4,
  },
  imageInfoValue: {
    fontSize: 14,
    color: '#1a1a1a',
    fontWeight: '700',
  },
  changeImageButton: {
    backgroundColor: '#6366f1',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  changeImageButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  // Keep legacy styles for any remaining references
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  groupsInfo: {
    backgroundColor: '#e3f2fd',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bbdefb',
  },
  groupsText: {
    fontSize: 16,
    color: '#1565c0',
    fontWeight: '600',
    marginBottom: 4,
  },
  warningText: {
    fontSize: 14,
    color: '#f57c00',
    fontWeight: '500',
  },
  contentSection: {
    backgroundColor: 'white',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fafafa',
    minHeight: 120,
  },
  characterCount: {
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
    marginTop: 4,
  },
  imageSection: {
    backgroundColor: 'white',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  imageSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  addImageButton: {
    backgroundColor: '#1877f2',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  addImageButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
  removeImageButton: {
    backgroundColor: '#fee',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fcc',
  },
  removeImageButtonText: {
    color: '#c33',
    fontWeight: '600',
    fontSize: 14,
  },
  selectedImageContainer: {
    alignItems: 'center',
  },
  selectedImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginBottom: 8,
    resizeMode: 'cover',
  },
  imageInfo: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    paddingVertical: 8,
    backgroundColor: '#f5f5f5',
    borderRadius: 6,
  },
  imageInfoText: {
    fontSize: 12,
    color: '#666',
  },
  noImageContainer: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#eee',
    borderStyle: 'dashed',
  },
  noImageText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  previewSection: {
    backgroundColor: 'white',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  postPreview: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#fafafa',
  },
  previewText: {
    fontSize: 16,
    color: '#333',
    lineHeight: 22,
    marginBottom: 8,
  },
  previewPlaceholder: {
    fontSize: 16,
    color: '#999',
    fontStyle: 'italic',
    marginBottom: 8,
  },
  previewImage: {
    width: '100%',
    height: 150,
    borderRadius: 6,
    resizeMode: 'cover',
  },
  tipsSection: {
    backgroundColor: '#fff3e0',
    marginHorizontal: 16,
    marginBottom: 32,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ffcc02',
  },
  tipsList: {
    gap: 8,
  },
  tipItem: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
});

export default PostComposer;