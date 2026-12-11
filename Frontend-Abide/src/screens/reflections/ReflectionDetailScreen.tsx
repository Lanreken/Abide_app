import React, { useState, useEffect } from 'react';
import { View, SafeAreaView, ScrollView } from 'react-native';
import { useTheme } from '../../theme';
import { Typography, Card, Tag, Button, TextQualityPanel } from '../../components';
import { getReflectionDetail } from '../../api/reflections';
import { createStyles } from './ReflectionDetailScreen.styles';

const MOCK_DETAIL = {
  id: '1',
  title: 'Morning Clarity',
  content: 'Woke up feeling surprisingly refreshed. Need to hold onto this momentum. I usually struggle in the mornings but today feels different. I am hoping to carry this peace into my meetings today.',
  emotions: ['Peace', 'Clarity'],
  themes: ['Morning Routine', 'Work', 'Gratitude'],
  bible_verses: [
    { reference: 'Lamentations 3:22-23', text: 'The steadfast love of the Lord never ceases; his mercies never come to an end; they are new every morning; great is your faithfulness.' },
    { reference: 'Psalm 143:8', text: 'Let me hear in the morning of your steadfast love, for in you I trust.' }
  ],
  sentiment_score: 0.8,
  created_at: '2023-10-27T08:00:00Z',
};

export const ReflectionDetailScreen = ({ route, navigation }: any) => {
  const { id } = route.params;
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [reflection, setReflection] = useState<any>(null);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const data = await getReflectionDetail(id);
        setReflection(data);
      } catch (error) {
        console.log('Failed to fetch reflection detail, using mock data');
        setReflection(MOCK_DETAIL);
      }
    };
    fetchDetail();
  }, [id]);

  if (!reflection) return null;

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <ScrollView style={styles.scrollViewStyle2}>
        <View style={styles.viewStyle3}>
          <Button variant="ghost" title="< Back" onPress={() => navigation.goBack()} style={styles.paddingHorizontal0} />
          <Button variant="ghost" title="Edit" onPress={() => {}} />
        </View>

        <Typography variant="h1" style={styles.marginBottom8}>{reflection.title}</Typography>
        <Typography variant="caption" color={colors.textSecondary} style={styles.marginBottom24}>
          {new Date(reflection.created_at).toLocaleString()}
        </Typography>

        <View style={styles.viewStyle4}>
          {reflection.emotions.map((emotion: string) => (
            <Tag key={emotion} label={emotion} />
          ))}
        </View>

        <Typography variant="body" style={styles.typographyStyle5}>
          {reflection.content}
        </Typography>

        {reflection.text_quality && (
          <TextQualityPanel
            text={reflection.content}
            result={reflection.text_quality}
            compact
          />
        )}

        <Card style={styles.cardStyle6}>
          <Typography variant="h3" style={styles.marginBottom16}>AI Insights & Themes</Typography>
          <View style={styles.viewStyle7}>
            {reflection.themes.map((theme: string) => (
              <Tag key={theme} label={theme} />
            ))}
          </View>
          <Typography variant="caption" color={colors.textSecondary}>
            Sentiment: {reflection.sentiment_score > 0.5 ? 'Positive' : 'Neutral/Negative'} ({(reflection.sentiment_score * 100).toFixed(0)}%)
          </Typography>
        </Card>

        <Typography variant="h3" style={styles.marginBottom16}>Suggested Scripture</Typography>
        {reflection.bible_verses.map((verse: any, index: number) => (
          <Card key={index} style={styles.marginBottom16}>
            <Typography variant="body" style={styles.typographyStyle8}>"{verse.text}"</Typography>
            <Typography variant="caption" color={colors.textSecondary} align="right">{verse.reference}</Typography>
          </Card>
        ))}

      </ScrollView>
    </SafeAreaView>
  );
};
