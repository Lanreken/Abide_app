import React from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';
import { useTheme, spacing, borderRadius, shadows } from '../theme';

interface CardProps extends ViewProps {
  elevated?: boolean;
  variant?: 'default' | 'serenity' | 'hope' | 'peace' | 'wisdom' | 'grace' | 'faith';
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  borderRadius?: 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
}

export const Card: React.FC<CardProps> = ({
  children,
  elevated = true,
  variant = 'default',
  padding = 'lg',
  borderRadius: borderRadiusSize = 'lg',
  style,
  ...props
}) => {
  const { colors, spacing: themeSpacing, borderRadius: themeBorderRadius, shadows: themeShadows } = useTheme();

  const getBackgroundColor = () => {
    switch (variant) {
      case 'serenity':
        return colors.serenity;
      case 'hope':
        return colors.hope;
      case 'peace':
        return colors.peace;
      case 'wisdom':
        return colors.wisdom;
      case 'grace':
        return colors.grace;
      case 'faith':
        return colors.faith;
      default:
        return colors.surface;
    }
  };

  const getPadding = () => {
    switch (padding) {
      case 'none':
        return 0;
      case 'sm':
        return themeSpacing.sm;
      case 'md':
        return themeSpacing.md;
      case 'lg':
        return themeSpacing.lg;
      case 'xl':
        return themeSpacing.xl;
      default:
        return themeSpacing.lg;
    }
  };

  const getBorderRadius = () => {
    switch (borderRadiusSize) {
      case 'sm':
        return themeBorderRadius.sm;
      case 'md':
        return themeBorderRadius.md;
      case 'lg':
        return themeBorderRadius.lg;
      case 'xl':
        return themeBorderRadius.xl;
      case 'xxl':
        return themeBorderRadius.xxl;
      default:
        return themeBorderRadius.lg;
    }
  };

  const getShadow = () => {
    if (!elevated) return {};
    return variant === 'default' ? themeShadows.md : themeShadows.sm;
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: colors.border,
          borderWidth: elevated ? 0 : 1,
          padding: getPadding(),
          borderRadius: getBorderRadius(),
          ...getShadow(),
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: spacing.sm,
  },
});
