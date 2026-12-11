import React, { useState } from 'react';
import { View, SafeAreaView, KeyboardAvoidingView, Platform, ScrollView, Animated } from 'react-native';
import { useTheme } from '../theme';
import { Typography, Button, Input, Tag } from '../components';
import { usePreferencesStore } from '../store/preferences';
import { useAuthStore } from '../store/auth';
import { updateMe } from '../api/users';
import { createStyles } from './OnboardingScreen.styles';

const MOODS = ['Joyful', 'Anxious', 'Peaceful', 'Stressed', 'Grateful', 'Grieving'];
const NEEDS = ['Guidance', 'Peace', 'Healing', 'Provision', 'Purpose'];

export const OnboardingScreen = ({ navigation }: any) => {
  const { colors, spacing } = useTheme();
  const styles = createStyles(colors);
  const { updatePreferences } = usePreferencesStore();
  const { user, setUser } = useAuthStore();
  const [step, setStep] = useState(1);
  const [fadeAnim] = useState(new Animated.Value(1));
  const [slideAnim] = useState(new Animated.Value(0));

  const [formData, setFormData] = useState({
    name: user?.name || '',
    belief_type: 'christian',
    current_mood: '',
    major_need: '',
    theme: 'light' as 'light' | 'dark' | 'blue',
  });

  const animateTransition = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: -20,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Reset animations for next step
      fadeAnim.setValue(1);
      slideAnim.setValue(0);
    });
  };

  const handleNext = () => {
    animateTransition();
    if (step < 4) {
      setStep(step + 1);
    } else {
      handleComplete();
    }
  };

  const handleComplete = async () => {
    try {
      await updateMe({
        name: formData.name,
        belief_type: formData.belief_type,
        current_mood: formData.current_mood,
        major_need: formData.major_need,
        theme: formData.theme,
        preferences: { onboarded: true }
      });
    } catch (error) {
      console.log('API not available, proceeding with local update only');
    }

    updatePreferences({
      belief_type: formData.belief_type,
      current_mood: formData.current_mood,
      major_need: formData.major_need,
    });
    // setTheme(formData.theme); // This will be handled by the theme provider

    if (user) {
      setUser({ ...user, name: formData.name, theme: formData.theme, preferences: { onboarded: true } });
    }

    navigation.replace('MainTabs');
  };

  const renderStepContent = () => {
    const animatedStyle = {
      opacity: fadeAnim,
      transform: [{ translateX: slideAnim }],
    };

    switch (step) {
      case 1:
        return (
          <Animated.View style={[animatedStyle, styles.centeredStep]}>
            <Typography variant="h2" style={styles.marginBottom16} align="center">
              What should we call you?
            </Typography>
            <Typography variant="body" color={colors.textSecondary} style={styles.marginBottom24} align="center">
              This helps us personalize your sanctuary experience
            </Typography>
            <Input
              placeholder="Your Name"
              value={formData.name}
              onChangeText={(text) => setFormData({ ...formData, name: text })}
              style={styles.marginBottom24}
            />
          </Animated.View>
        );
      case 2:
        return (
          <Animated.View style={[animatedStyle, styles.centeredStep]}>
            <Typography variant="h2" style={styles.marginBottom16} align="center">
              How are you feeling today?
            </Typography>
            <Typography variant="body" color={colors.textSecondary} style={styles.marginBottom24} align="center">
              Your emotions help us guide your spiritual journey
            </Typography>
            <View style={styles.viewStyle1}>
              {MOODS.map((mood) => (
                <Tag
                  key={mood}
                  label={mood}
                  variant="emotion"
                  selected={formData.current_mood === mood}
                  onPress={() => setFormData({ ...formData, current_mood: mood })}
                />
              ))}
            </View>
            <Typography variant="h2" style={styles.typographyStyle2} align="center">
              What is your primary need?
            </Typography>
            <Typography variant="body" color={colors.textSecondary} style={styles.marginBottom24} align="center">
              This helps us provide relevant guidance and support
            </Typography>
            <View style={styles.viewStyle3}>
              {NEEDS.map((need) => (
                <Tag
                  key={need}
                  label={need}
                  variant="spiritual"
                  selected={formData.major_need === need}
                  onPress={() => setFormData({ ...formData, major_need: need })}
                />
              ))}
            </View>
          </Animated.View>
        );
      case 3:
        return (
          <Animated.View style={[animatedStyle, styles.centeredStep]}>
            <Typography variant="h2" style={styles.marginBottom16} align="center">
              Choose your sanctuary theme
            </Typography>
            <Typography variant="body" color={colors.textSecondary} style={styles.marginBottom32} align="center">
              Select the visual atmosphere that brings you peace
            </Typography>
            <View style={styles.gap16}>
              <Button
                title="☀️ Light Theme - Bright and uplifting"
                variant={formData.theme === 'light' ? 'spiritual' : 'outline'}
                onPress={() => setFormData({ ...formData, theme: 'light' })}
                fullWidth
              />
              <Button
                title="🌙 Dark Theme - Calm and restful"
                variant={formData.theme === 'dark' ? 'spiritual' : 'outline'}
                onPress={() => setFormData({ ...formData, theme: 'dark' })}
                fullWidth
              />
              <Button
                title="💙 Blue Theme - Serene and peaceful"
                variant={formData.theme === 'blue' ? 'spiritual' : 'outline'}
                onPress={() => setFormData({ ...formData, theme: 'blue' })}
                fullWidth
              />
            </View>
          </Animated.View>
        );
      case 4:
        return (
          <Animated.View style={[animatedStyle, styles.centeredCompletion]}>
            <Typography variant="h1" style={styles.marginBottom16} align="center">
              All Set!
            </Typography>
            <Typography variant="bodyLarge" color={colors.textSecondary} align="center" style={styles.marginBottom24}>
              Your personalized sanctuary is ready. May it bring you peace, wisdom, and strength on your spiritual journey.
            </Typography>
            <Typography variant="scripture" align="center" style={styles.marginBottom16}>
              "Peace I leave with you; my peace I give you." - John 14:27
            </Typography>
          </Animated.View>
        );
    }
  };

  const getProgressWidth = (): `${number}%` => {
    return `${(step / 4) * 100}%`;
  };

  return (
    <SafeAreaView style={styles.safeAreaViewStyle4}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex1}>
        {/* Progress Bar */}
        <View style={styles.viewStyle5}>
          <View style={styles.viewStyle6}>
            <Animated.View

              style={[{ width: getProgressWidth() }, styles.progressFill]}
            />
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollViewStyle7}>
          <View style={styles.flex1}>
            {renderStepContent()}
          </View>

          <View style={styles.viewStyle8}>
            <Typography variant="caption" color={colors.textSecondary}>
              Step {step} of 4
            </Typography>
            <Button
              title={step === 4 ? "Enter Sanctuary" : "Continue"}
              onPress={handleNext}
              disabled={step === 1 && !formData.name.trim()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
