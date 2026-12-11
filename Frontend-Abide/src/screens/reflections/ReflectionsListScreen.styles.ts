import { StyleSheet } from 'react-native';
import type { useTheme } from '../../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    marginBottom16: { marginBottom: 16 },
    viewStyle1: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    viewStyle2: { flexDirection: 'row', marginBottom: 12 },
    safeAreaViewStyle3: { backgroundColor: colors.background, flex: 1 },
    viewStyle4: { flex: 1, padding: 24 },
    viewStyle5: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    buttonStyle6: { paddingVertical: 8, paddingHorizontal: 16 },
    viewStyle7: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 80 },
  });
