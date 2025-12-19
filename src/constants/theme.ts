/**
 * Centralized theme configuration for the app
 * All colors, spacing, and styling constants should be defined here
 */

export const Colors = {
  // Primary colors
  primary: '#234f9d',
  primaryDark: '#1a3d7a',
  primaryLight: '#3B82F6',
  
  // Background colors
  background: '#f2f4f7',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  
  // Text colors
  textDark: '#020617',
  textMuted: '#475569',
  textLight: '#94a3b8',
  
  // Border colors
  border: '#E2E8F0',
  borderLight: '#F1F5F9',
  
  // Status colors
  success: '#388e3c',
  error: '#d32f2f',
  warning: '#FFC107',
  info: '#3B82F6',
  
  // Transaction colors
  sent: '#d32f2f', // Red for sent (you owe)
  received: '#388e3c', // Green for received (they owe you)
  settled: '#666666',
  
  // Button colors
  buttonPrimary: '#3B82F6',
  buttonSuccess: '#388e3c',
  buttonDanger: '#d32f2f',
  buttonDisabled: '#94a3b8',
  
  // Header colors
  headerBackground: '#234f9d',
  headerText: '#FFFFFF',
  
  // Loading/Activity indicator
  loadingIndicator: '#234f9d',
  
  // White and black
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const BorderRadius = {
  sm: 8,
  md: 10,
  lg: 12,
  xl: 16,
  xxl: 24,
  round: 9999,
} as const;

export const FontSizes = {
  xs: 11,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 18,
  xxl: 24,
  xxxl: 28,
  title: 26,
} as const;

export const FontWeights = {
  normal: 'normal' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: 'bold' as const,
  heavy: '800' as const,
  black: '900' as const,
} as const;

export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
} as const;

// Export theme object for easy access
export const Theme = {
  colors: Colors,
  spacing: Spacing,
  borderRadius: BorderRadius,
  fontSizes: FontSizes,
  fontWeights: FontWeights,
  shadows: Shadows,
} as const;

export default Theme;

