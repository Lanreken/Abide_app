import React from 'react';
import { View, SafeAreaView, ScrollView, Switch, Alert } from 'react-native';
import { useTheme } from '../theme';
import { Typography, Card, Button, useToast } from '../components';
import { useAuthStore } from '../store/auth';
import { usePreferencesStore } from '../store/preferences';
import { updateTheme, updateMe } from '../api/users';
import { useNavigation } from '@react-navigation/native';
import { createStyles } from './ProfileScreen.styles';

export const ProfileScreen = () => {
  const { colors, spacing } = useTheme();
  const styles = createStyles(colors);
  const { user, logout } = useAuthStore();
  const { theme, updatePreferences } = usePreferencesStore();
  const { showToast } = useToast();
  const navigation = useNavigation<any>();

  const handleLogout = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to leave your sanctuary?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await logout();
            showToast('Signed out successfully', 'info');
          }
        }
      ]
    );
  };

  const handleThemeChange = async (newTheme: 'light' | 'dark' | 'blue') => {
    updatePreferences({ theme: newTheme });
    try {
      await updateTheme(newTheme);
      showToast('Theme updated', 'success');
    } catch (error) {
      console.log('Failed to update theme on backend');
      showToast('Theme applied locally', 'info');
    }
  };

  const handleTogglePreference = async (key: string, value: boolean) => {
    // Optimistic local update
    try {
      await updateMe({ preferences: { [key]: value } });
      showToast('Preference saved', 'success');
    } catch (error) {
      showToast('Failed to save preference', 'error');
    }
  };

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <ScrollView style={styles.flex1} contentContainerStyle={styles.padding}>
        <Typography variant="h1" style={styles.marginBottom24}>Your Sanctuary</Typography>

        <Card variant="serenity" style={styles.cardStyle2} padding="xl">
          <View style={styles.viewStyle3}>
            <Typography variant="h2" color={colors.primary}>
              {user?.name?.charAt(0) || 'U'}
            </Typography>
          </View>
          <Typography variant="h2" style={styles.marginBottom4}>{user?.name}</Typography>
          <Typography variant="body" color={colors.textSecondary}>{user?.email}</Typography>
          <Typography variant="caption" color={colors.textSecondary} style={styles.marginTop8}>
            Member since {new Date(user?.created_at || Date.now()).getFullYear()}
          </Typography>
        </Card>

        <Typography variant="h3" style={styles.marginBottom16}>Sanctuary Appearance</Typography>
        <Card variant="wisdom" style={styles.marginBottom24} padding="lg">
          <Typography variant="body" style={styles.marginBottom16} color={colors.textSecondary}>
            Choose the visual atmosphere that brings you peace
          </Typography>
          <View style={styles.gap12}>
            <Button
              title="☀️ Light Theme - Bright and uplifting"
              variant={theme === 'light' ? 'spiritual' : 'outline'}
              onPress={() => handleThemeChange('light')}
              fullWidth
            />
            <Button
              title="🌙 Dark Theme - Calm and restful"
              variant={theme === 'dark' ? 'spiritual' : 'outline'}
              onPress={() => handleThemeChange('dark')}
              fullWidth
            />
            <Button
              title="💙 Blue Theme - Serene and peaceful"
              variant={theme === 'blue' ? 'spiritual' : 'outline'}
              onPress={() => handleThemeChange('blue')}
              fullWidth
            />
          </View>
        </Card>

        <Typography variant="h3" style={styles.marginBottom16}>Spiritual Preferences</Typography>
        <Card variant="grace" style={styles.marginBottom24} padding="lg">
          <View style={styles.viewStyle4}>
            <View style={styles.flex1}>
              <Typography variant="body" style={styles.marginBottom4}>Daily Affirmation</Typography>
              <Typography variant="caption" color={colors.textSecondary}>
                Receive daily spiritual encouragement
              </Typography>
            </View>
            <Switch
              value={user?.preferences?.daily_affirmation_enabled ?? true}
              onValueChange={(val) => handleTogglePreference('daily_affirmation_enabled', val)}
              trackColor={{ true: colors.accent }}
            />
          </View>
          <View style={styles.viewStyle4}>
            <View style={styles.flex1}>
              <Typography variant="body" style={styles.marginBottom4}>Prayer Reminders</Typography>
              <Typography variant="caption" color={colors.textSecondary}>
                Gentle notifications for prayer time
              </Typography>
            </View>
            <Switch
              value={user?.preferences?.prayer_reminders_enabled ?? true}
              onValueChange={(val) => handleTogglePreference('prayer_reminders_enabled', val)}
              trackColor={{ true: colors.accent }}
            />
          </View>
          <View style={styles.viewStyle5}>
            <View style={styles.flex1}>
              <Typography variant="body" style={styles.marginBottom4}>Reflection Notifications</Typography>
              <Typography variant="caption" color={colors.textSecondary}>
                Reminders to journal your thoughts
              </Typography>
            </View>
            <Switch
              value={user?.preferences?.reflection_reminders_enabled ?? false}
              onValueChange={(val) => handleTogglePreference('reflection_reminders_enabled', val)}
              trackColor={{ true: colors.accent }}
            />
          </View>
        </Card>

        <Typography variant="h3" style={styles.marginBottom16}>Account</Typography>
        <Card variant="faith" style={styles.marginBottom32} padding="lg">
          <Button
            title="Export My Data"
            variant="outline"
            onPress={() => showToast('Data export feature coming soon', 'info')}
            fullWidth
            style={styles.marginBottom12}
          />
          <Button
            title="Help & Support"
            variant="outline"
            onPress={() => showToast('Support feature coming soon', 'info')}
            fullWidth
            style={styles.marginBottom12}
          />
          <Button
            title="About Sanctuary"
            variant="outline"
            onPress={() => showToast('About page coming soon', 'info')}
            fullWidth
          />
          <Button
            title="Change Password"
            variant="outline"
            onPress={() => navigation.navigate('ChangePassword')}
            fullWidth
            style={styles.marginTop12}
          />
        </Card>

        <Button
          title="Leave Sanctuary"
          variant="outline"
          onPress={handleLogout}
          fullWidth
          style={styles.borderColorError}
        />

      </ScrollView>
    </SafeAreaView>
  );
};
