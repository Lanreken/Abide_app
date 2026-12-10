import { StyleSheet } from 'react-native';
import type { useTheme } from '../../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    marginBottom16: { marginBottom: 16 },
    marginBottom8: { marginBottom: 8 },
    safeAreaViewStyle1: { backgroundColor: colors.background, flex: 1 },
    viewStyle2: { flex: 1, padding: 24 },
    viewStyle3: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    buttonStyle4: { paddingVertical: 8, paddingHorizontal: 16 },
    viewStyle5: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 80 },
  });
