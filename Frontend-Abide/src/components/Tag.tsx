import React from 'react';
import { TouchableOpacity, View, StyleSheet } from 'react-native';
import { useTheme, spacing, borderRadius } from '../theme';
import { Typography } from './Typography';

interface TagProps {
  label: string;
  selected?: boolean;
  variant?: 'default' | 'emotion' | 'spiritual' | 'theme';
  size?: 'sm' | 'md';
  onPress?: () => void;
}

export const Tag: React.FC<TagProps> = ({
  label,
  selected = false,
  variant = 'default',
  size = 'md',
  onPress
}) => {
  const { colors, spacing: themeSpacing, borderRadius: themeBorderRadius } = useTheme();

  const getBackgroundColor = () => {
    if (selected) {
      switch (variant) {
        case 'emotion':
          return colors.accent;
        case 'spiritual':
          return colors.primary;
        case 'theme':
          return colors.secondary;
        default:
          return colors.primary;
      }
    }

    switch (variant) {
      case 'emotion':
        return colors.peace;
      case 'spiritual':
        return colors.serenity;
      case 'theme':
        return colors.hope;
      default:
        return colors.surface;
    }
  };

  const getBorderColor = () => {
    if (selected) return 'transparent';

    switch (variant) {
      case 'emotion':
        return colors.accent;
      case 'spiritual':
        return colors.primary;
      case 'theme':
        return colors.secondary;
      default:
        return colors.border;
    }
  };

  const getTextColor = () => {
    if (selected) return '#ffffff';

    switch (variant) {
      case 'emotion':
        return colors.accent;
      case 'spiritual':
        return colors.primary;
      case 'theme':
        return colors.secondary;
      default:
        return colors.textSecondary;
    }
  };

  const getPadding = () => {
    switch (size) {
      case 'sm':
        return {
          paddingHorizontal: themeSpacing.sm,
          paddingVertical: themeSpacing.xs,
        };
      case 'md':
      default:
        return {
          paddingHorizontal: themeSpacing.md,
          paddingVertical: themeSpacing.sm,
        };
    }
  };

  const getTextVariant = () => {
    return size === 'sm' ? 'caption' : 'body';
  };

  const getBorderRadius = () => {
    return size === 'sm' ? themeBorderRadius.sm : themeBorderRadius.md;
  };

  const TagContent = () => (
    <View
      style={[
        styles.container,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: getBorderColor(),
          borderRadius: getBorderRadius(),
          ...getPadding(),
        },
      ]}
    >
      <Typography
        variant={getTextVariant()}
        color={getTextColor()}
        weight={selected ? 'semibold' : 'normal'}
      >
        {label}
      </Typography>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} style={styles.touchable}>
        <TagContent />
      </TouchableOpacity>
    );
  }

  return <TagContent />;
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    alignSelf: 'flex-start',
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  touchable: {
    alignSelf: 'flex-start',
  },
});
