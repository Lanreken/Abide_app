import { StyleSheet } from 'react-native';
import type { useTheme } from '../../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    urgencyDot: { width: 12, height: 12, borderRadius: 9999 },
    filterButton: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 6 },
    activeFilterButton: {
      backgroundColor: colors.surface,
      shadowColor: '#000',
      shadowOpacity: 0.1,
      shadowRadius: 2,
      shadowOffset: { width: 0, height: 1 },
      elevation: 1,
    },
    marginBottom16: { marginBottom: 16 },
    viewStyle1: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    row: { flexDirection: 'row' },
    safeAreaViewStyle2: { backgroundColor: colors.background, flex: 1 },
    viewStyle3: { flex: 1, padding: 24 },
    viewStyle4: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    buttonStyle5: { paddingVertical: 8, paddingHorizontal: 16 },
    viewStyle6: { flexDirection: 'row', marginBottom: 24, backgroundColor: colors.background, borderRadius: 8, padding: 4 },
    viewStyle7: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 80 },
  });
