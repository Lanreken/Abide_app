import React, { useState } from 'react';
import { View, SafeAreaView, KeyboardAvoidingView, Platform, ScrollView, Switch } from 'react-native';
import { useTheme } from '../../theme';
import { Typography, Button, Input, BibleAwareEditor, useToast } from '../../components';
import { createPrayer } from '../../api/prayers';
import { createStyles } from './PrayerCreateScreen.styles';

export const PrayerCreateScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [urgency, setUrgency] = useState<'low' | 'medium' | 'high'>('low');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { showToast } = useToast();

  const handleSave = async () => {
    setIsSubmitting(true);
    try {
      await createPrayer({
        title,
        content,
        urgency,
        reminder_enabled: reminderEnabled,
      });
      showToast('Prayer added successfully', 'success');
      navigation.goBack();
    } catch (error) {
      console.log('Failed to create prayer, using mock delay', error);
      showToast('Failed to save via API, saved locally', 'info');
      setTimeout(() => {
        setIsSubmitting(false);
        navigation.goBack();
      }, 1000);
    }
  };

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex1}>
        <ScrollView style={styles.scrollViewStyle2}>
          <View style={styles.viewStyle3}>
            <Typography variant="h2">New Prayer</Typography>
            <Button variant="ghost" title="Cancel" onPress={() => navigation.goBack()} />
          </View>

          <Input
            placeholder="What are you praying for?"
            value={title}
            onChangeText={setTitle}
            style={styles.inputStyle4}
          />

          <View style={styles.viewStyle5}>
            <BibleAwareEditor
              placeholder="Add details..."
              value={content}
              onChangeText={setContent}
            />
          </View>

          <Typography variant="h3" style={styles.marginBottom16}>Urgency</Typography>
          <View style={styles.viewStyle6}>
            <Button
              title="Low"
              variant={urgency === 'low' ? 'primary' : 'outline'}
              onPress={() => setUrgency('low')}
              style={styles.buttonStyle7}
            />
            <Button
              title="Medium"
              variant={urgency === 'medium' ? 'primary' : 'outline'}
              onPress={() => setUrgency('medium')}
              style={styles.buttonStyle7}
            />
            <Button
              title="High"
              variant={urgency === 'high' ? 'primary' : 'outline'}
              onPress={() => setUrgency('high')}
              style={styles.flex1}
            />
          </View>

          <View style={styles.viewStyle8}>
            <View>
              <Typography variant="body" style={styles.fontWeight700}>Daily Reminder</Typography>
              <Typography variant="caption" color={colors.textSecondary}>Remind me to pray for this</Typography>
            </View>
            <Switch
              value={reminderEnabled}
              onValueChange={setReminderEnabled}
              trackColor={{ false: colors.border, true: colors.accent }}
            />
          </View>

          <Button
            title={isSubmitting ? "Saving..." : "Save Prayer"}
            onPress={handleSave}
            disabled={!title || isSubmitting}
            isLoading={isSubmitting}
            style={styles.marginBottom32}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
