import React from 'react';
import {
  TouchableOpacity,
  TouchableOpacityProps,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
} from 'react-native';
import { useTheme, spacing, borderRadius, shadows } from '../theme';
import { Typography } from './Typography';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'spiritual' | 'success' | 'warning';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  style,
  disabled,
  ...props
}) => {
  const { colors, spacing: themeSpacing, borderRadius: themeBorderRadius, shadows: themeShadows } = useTheme();

  const getContainerStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      opacity: disabled ? 0.6 : 1,
      width: fullWidth ? '100%' : 'auto',
    };

    // Size styles
    switch (size) {
      case 'sm':
        baseStyle.paddingVertical = themeSpacing.sm;
        baseStyle.paddingHorizontal = themeSpacing.md;
        baseStyle.borderRadius = themeBorderRadius.sm;
        break;
      case 'lg':
        baseStyle.paddingVertical = themeSpacing.lg;
        baseStyle.paddingHorizontal = themeSpacing.xl;
        baseStyle.borderRadius = themeBorderRadius.lg;
        break;
      case 'md':
      default:
        baseStyle.paddingVertical = themeSpacing.md;
        baseStyle.paddingHorizontal = themeSpacing.lg;
        baseStyle.borderRadius = themeBorderRadius.md;
        break;
    }

    // Variant styles
    switch (variant) {
      case 'primary':
        return {
          ...baseStyle,
          backgroundColor: colors.primary,
          ...themeShadows.sm,
        };
      case 'secondary':
        return {
          ...baseStyle,
          backgroundColor: colors.secondary,
          ...themeShadows.sm,
        };
      case 'outline':
        return {
          ...baseStyle,
          backgroundColor: 'transparent',
          borderWidth: 1,
          borderColor: colors.primary,
        };
      case 'ghost':
        return {
          ...baseStyle,
          backgroundColor: 'transparent',
        };
      case 'spiritual':
        return {
          ...baseStyle,
          backgroundColor: colors.serenity,
          borderWidth: 1,
          borderColor: colors.primary,
          ...themeShadows.sm,
        };
      case 'success':
        return {
          ...baseStyle,
          backgroundColor: colors.success,
          ...themeShadows.sm,
        };
      case 'warning':
        return {
          ...baseStyle,
          backgroundColor: colors.warning,
          ...themeShadows.sm,
        };
      default:
        return baseStyle;
    }
  };

  const getTextColor = () => {
    switch (variant) {
      case 'primary':
      case 'secondary':
      case 'success':
      case 'warning':
        return '#ffffff';
      case 'outline':
      case 'ghost':
      case 'spiritual':
        return colors.primary;
      default:
        return colors.text;
    }
  };

  const getTextVariant = () => {
    switch (size) {
      case 'sm':
        return 'caption';
      case 'lg':
        return 'bodyLarge';
      default:
        return 'button';
    }
  };

  return (
    <TouchableOpacity
      style={[getContainerStyle(), style]}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <ActivityIndicator color={getTextColor()} />
      ) : (
        <Typography
          variant={getTextVariant()}
          color={getTextColor()}
          weight="semibold"
        >
          {title}
        </Typography>
      )}
    </TouchableOpacity>
  );
};
