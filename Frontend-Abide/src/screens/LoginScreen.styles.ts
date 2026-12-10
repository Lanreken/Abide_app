import { StyleSheet } from 'react-native';
import type { useTheme } from '../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeAreaViewStyle1: { backgroundColor: colors.background, flex: 1 },
    viewStyle2: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
    viewStyle3: { alignItems: 'center', marginBottom: 32 },
    marginBottom8: { marginBottom: 8 },
    marginBottom24: { marginBottom: 24 },
    marginBottom16: { marginBottom: 16 },
    padding24: { padding: 24 },
    gap12: { gap: 12 },
  });
