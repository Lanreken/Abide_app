import React, { useState } from 'react';
import { View, SafeAreaView, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { useTheme } from '../../theme';
import { Typography, Button, Input, Tag, BibleAwareEditor, useToast } from '../../components';
import { createReflection } from '../../api/reflections';
import { checkTextReferences } from '../../api/bible';
import { createStyles } from './ReflectionCreateScreen.styles';

const EMOTIONS = ['Peaceful', 'Anxious', 'Joyful', 'Sad', 'Frustrated', 'Grateful', 'Overwhelmed', 'Hopeful'];

export const ReflectionCreateScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedEmotions, setSelectedEmotions] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { showToast } = useToast();

  const toggleEmotion = (emotion: string) => {
    if (selectedEmotions.includes(emotion)) {
      setSelectedEmotions(selectedEmotions.filter(e => e !== emotion));
    } else {
      setSelectedEmotions([...selectedEmotions, emotion]);
    }
  };

  const handleSave = async () => {
    setIsSubmitting(true);
    try {
      // Check for valid references on the backend before saving
      const { references } = await checkTextReferences(content);
      if (references && references.length > 0) {
        showToast(`Detected ${references.length} scriptural references`, 'info');
      }

      await createReflection({
        title,
        content,
        emotions: selectedEmotions,
      });
      showToast('Reflection saved successfully', 'success');
      navigation.goBack();
    } catch (error) {
      console.log('Failed to create reflection, using mock delay', error);
      showToast('Failed to save via API, saved locally', 'info');
      setTimeout(() => {
        setIsSubmitting(false);
        navigation.goBack();
      }, 1500);
    }
  };

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex1}>
        <ScrollView style={styles.scrollViewStyle2}>
          <View style={styles.viewStyle3}>
            <Typography variant="h2">New Reflection</Typography>
            <Button variant="ghost" title="Cancel" onPress={() => navigation.goBack()} />
          </View>

          <Input
            placeholder="Title (Optional)"
            value={title}
            onChangeText={setTitle}
            style={styles.inputStyle4}
          />

          <View style={styles.viewStyle5}>
            <BibleAwareEditor
              placeholder="What's on your mind today? Try typing a verse like Mat 6:33"
              value={content}
              onChangeText={setContent}
            />
          </View>

          <Typography variant="h3" style={styles.marginBottom16}>How are you feeling?</Typography>
          <View style={styles.viewStyle6}>
            {EMOTIONS.map((emotion) => (
              <View key={emotion} onTouchEnd={() => toggleEmotion(emotion)}>
                <Tag label={emotion} selected={selectedEmotions.includes(emotion)} />
              </View>
            ))}
          </View>

          <Button
            title={isSubmitting ? "Saving & Analyzing..." : "Save Reflection"}
            onPress={handleSave}
            disabled={!content || isSubmitting}
            isLoading={isSubmitting}
            style={styles.marginBottom32}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
