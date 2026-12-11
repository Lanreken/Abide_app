import { StyleSheet } from 'react-native';
import type { useTheme } from '../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeAreaViewStyle1: { backgroundColor: colors.background, flex: 1 },
    viewStyle2: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
    marginBottom16: { marginBottom: 16 },
    marginBottom24: { marginBottom: 24 },
  });
