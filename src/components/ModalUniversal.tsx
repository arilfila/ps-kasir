import React from 'react';
import { 
  Modal, 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  KeyboardAvoidingView, 
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent
} from 'react-native';
import { useTokoTheme } from '../styles/theme';

interface ModalProps {
  visible: boolean;
  onClose: () => void;
  onShow?: () => void; 
  headerContent?: React.ReactNode; 
  subHeaderContent?: React.ReactNode; 
  children: React.ReactNode;      
  footerContent?: React.ReactNode; 
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollEventThrottle?: number;
  scrollable?: boolean; 
  position?: 'top' | 'center' | 'bottom'; 
}

export default function ModalUniversal({ 
  visible, 
  onClose, 
  onShow, 
  headerContent, 
  subHeaderContent, 
  children, 
  footerContent,
  onScroll,          
  scrollEventThrottle,
  scrollable = true,
  position = 'center'
}: ModalProps) {
  const { colors } = useTokoTheme();

  // 🌟 1. Menentukan gaya penempatan & padding overlay secara dinamis
  const getAlignmentStyle = () => {
    switch (position) {
      case 'top':
        return {
          justifyContent: 'flex-start' as const,
          paddingTop: Platform.select({ ios: 50, android: 12 }),
          paddingBottom: Platform.select({ ios: 24, android: 10 }), // 🌟 Dibuat lebih tipis agar bagian bawah bisa turun lebih maksimal
        };
      case 'bottom':
        return {
          justifyContent: 'flex-end' as const,
          paddingTop: 20,
          paddingBottom: Platform.select({ ios: 34, android: 16 }),
        };
      case 'center':
      default:
        return {
          justifyContent: 'center' as const,
          paddingTop: 20,
          paddingBottom: 20,
        };
    }
  };

  // 🌟 2. Menentukan kapasitas maksimal tinggi modal (maxHeight) secara dinamis
  const getDynamicContainerStyle = () => {
    const baseStyle: any = {};

    // Skenario border radius berdasarkan posisi
    if (position === 'bottom') {
      baseStyle.borderBottomLeftRadius = 0,
      baseStyle.borderBottomRightRadius = 0,
      baseStyle.borderTopLeftRadius = 20,
      baseStyle.borderTopRightRadius = 20;
    } else {
      baseStyle.borderRadius = 16;
    }

    // Skenario batas tinggi maksimal modal
    if (position === 'top') {
      baseStyle.maxHeight = '97%'; // 🌟 Ditambah menjadi 93% agar bagian bawah melar maksimal mendekati ujung layar
    } else {
      baseStyle.maxHeight = '86%'; // Batas aman untuk posisi center dan bottom
    }

    return baseStyle;
  };

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
      onShow={onShow} 
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.overlay, getAlignmentStyle()]}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={StyleSheet.absoluteFillObject} />
        </TouchableWithoutFeedback>

        {/* CONTAINER MODAL */}
        <View style={[
          styles.modalContainer, 
          getDynamicContainerStyle(), // 🌟 Memakai style dinamis terintegrasi
          { backgroundColor: colors.card, borderColor: colors.border }
        ]}>
          
          {/* 1. HEADER UTAMA */}
          <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: subHeaderContent ? 'transparent' : colors.border }]}>
            <View style={styles.headerTitleContainer}>
              {headerContent}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButtonContainer}>
              <Text style={[styles.closeButtonText, { color: colors.textMuted }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* 1.5 SUB-HEADER */}
          {subHeaderContent && (
            <View style={[styles.subHeader, { borderBottomColor: colors.border }]}>
              {subHeaderContent}
            </View>
          )}

          {/* 2. BODY KONDISIONAL */}
          {scrollable ? (
            <ScrollView 
              bounces={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}
              style={{ backgroundColor: colors.card }}
              onScroll={onScroll}
              scrollEventThrottle={scrollEventThrottle || 16}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.bodyNonScroll, { backgroundColor: colors.card }]}>
              {children}
            </View>
          )}

          {/* 3. FOOTER */}
          {footerContent && (
            <View style={[styles.footer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
              {footerContent}
            </View>
          )}

        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0, 0, 0, 0.6)', 
    alignItems: 'center', 
    paddingHorizontal: 20,
  },
  modalContainer: { 
    width: '100%', 
    maxWidth: 400, 
    overflow: 'hidden', 
    borderWidth: 1, 
    elevation: 8, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.15, 
    shadowRadius: 10 
  },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 20, 
    paddingTop: 16,
    paddingBottom: 10
  },
  headerTitleContainer: { 
    flex: 1 
  },
  closeButtonContainer: { 
    padding: 4,
    marginLeft: 10
  },
  closeButtonText: { 
    fontSize: 16, 
    fontWeight: 'bold' 
  },
  subHeader: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  body: { 
    paddingHorizontal: 20, 
    paddingTop: 12, 
    paddingBottom: 24 
  },
  bodyNonScroll: { 
    paddingHorizontal: 20, 
    paddingTop: 12, 
    paddingBottom: 20
  }, 
  footer: { 
    paddingHorizontal: 20, 
    paddingVertical: 16, 
    borderTopWidth: 1 
  },
});