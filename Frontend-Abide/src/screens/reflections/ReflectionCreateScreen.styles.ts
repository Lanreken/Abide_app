import { StyleSheet } from 'react-native';
import type { useTheme } from '../../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeAreaViewStyle1: { backgroundColor: colors.background, flex: 1 },
    flex1: { flex: 1 },
    scrollViewStyle2: { flex: 1, padding: 24 },
    viewStyle3: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    inputStyle4: { marginBottom: 16, backgroundColor: 'transparent', borderWidth: 0, fontSize: 20, fontWeight: '700' },
    viewStyle5: { flex: 1, marginBottom: 24, minHeight: 200 },
    marginBottom16: { marginBottom: 16 },
    viewStyle6: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 32 },
    marginBottom32: { marginBottom: 32 },
  });
