import React, { useState, useCallback } from 'react';
import ConfirmationModal from './ConfirmationModal';

// Hook for managing confirmation modals
export const useConfirmation = () => {
  const [confirmationState, setConfirmationState] = useState({
    visible: false,
    title: '',
    message: '',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    type: 'default',
    icon: null,
    onConfirm: null,
    onCancel: null,
    children: null,
  });

  const showConfirmation = useCallback((options) => {
    return new Promise((resolve, reject) => {
      setConfirmationState({
        visible: true,
        title: options.title || '',
        message: options.message || '',
        confirmText: options.confirmText || 'Confirm',
        cancelText: options.cancelText || 'Cancel',
        type: options.type || 'default',
        icon: options.icon || null,
        children: options.children || null,
        onConfirm: () => {
          setConfirmationState(prev => ({ ...prev, visible: false }));
          resolve(true);
        },
        onCancel: () => {
          setConfirmationState(prev => ({ ...prev, visible: false }));
          resolve(false);
        },
      });
    });
  }, []);

  const hideConfirmation = useCallback(() => {
    setConfirmationState(prev => ({ ...prev, visible: false }));
  }, []);

  // Convenience methods for different confirmation types
  const confirmDanger = useCallback((options) => {
    return showConfirmation({
      type: 'danger',
      confirmText: 'Delete',
      icon: '⚠️',
      ...options,
    });
  }, [showConfirmation]);

  const confirmWarning = useCallback((options) => {
    return showConfirmation({
      type: 'warning',
      confirmText: 'Continue',
      icon: '⚠️',
      ...options,
    });
  }, [showConfirmation]);

  const confirmAction = useCallback((options) => {
    return showConfirmation({
      type: 'default',
      confirmText: 'OK',
      icon: '✓',
      ...options,
    });
  }, [showConfirmation]);

  const ConfirmationComponent = () => (
    <ConfirmationModal
      visible={confirmationState.visible}
      title={confirmationState.title}
      message={confirmationState.message}
      confirmText={confirmationState.confirmText}
      cancelText={confirmationState.cancelText}
      type={confirmationState.type}
      icon={confirmationState.icon}
      onConfirm={confirmationState.onConfirm}
      onCancel={confirmationState.onCancel}
    >
      {confirmationState.children}
    </ConfirmationModal>
  );

  return {
    showConfirmation,
    hideConfirmation,
    confirmDanger,
    confirmWarning,
    confirmAction,
    ConfirmationComponent,
  };
};

export default useConfirmation;