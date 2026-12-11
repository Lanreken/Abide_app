import { StyleSheet } from 'react-native';
import { spacing } from '../theme';
import type { useTheme } from '../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    centeredStep: { flex: 1, justifyContent: 'center' },
    centeredCompletion: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 9999 },
    marginBottom16: { marginBottom: 16 },
    marginBottom24: { marginBottom: 24 },
    viewStyle1: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginBottom: 32 },
    typographyStyle2: { marginTop: 32, marginBottom: 16 },
    viewStyle3: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
    marginBottom32: { marginBottom: 32 },
    gap16: { gap: 16 },
    safeAreaViewStyle4: { backgroundColor: colors.background, flex: 1 },
    flex1: { flex: 1 },
    viewStyle5: { paddingHorizontal: 24, paddingTop: 16 },
    viewStyle6: { height: 4, backgroundColor: colors.border, borderRadius: 9999, overflow: 'hidden' },
    scrollViewStyle7: { flexGrow: 1, paddingHorizontal: spacing.lg },
    viewStyle8: { marginTop: 32, marginBottom: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  });
