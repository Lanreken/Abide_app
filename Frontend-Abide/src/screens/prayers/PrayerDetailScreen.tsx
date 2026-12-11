import React, { useState, useEffect } from 'react';
import { View, SafeAreaView, ScrollView } from 'react-native';
import { useTheme } from '../../theme';
import { Typography, Card, Tag, Button, Input, TextQualityPanel, useToast } from '../../components';
import { getPrayerDetail, markPrayerAnswered } from '../../api/prayers';
import { createStyles } from './PrayerDetailScreen.styles';

const MOCK_PRAYER = {
  id: '1',
  title: 'Guidance for New Job',
  content: 'Lord, I need your guidance as I prepare for this upcoming interview. Give me the right words and peace of mind.',
  status: 'pending',
  themes: ['Career', 'Guidance'],
  urgency: 'high',
  reminder_enabled: true,
  bible_verses: [
    { reference: 'Proverbs 3:5-6', text: 'Trust in the Lord with all your heart, and do not lean on your own understanding. In all your ways acknowledge him, and he will make straight your paths.' }
  ],
  created_at: '2023-10-25T10:00:00Z',
};

export const PrayerDetailScreen = ({ route, navigation }: any) => {
  const { id } = route.params;
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [prayer, setPrayer] = useState<any>(null);
  const [answerNote, setAnswerNote] = useState('');
  const [isMarking, setIsMarking] = useState(false);

  const { showToast } = useToast();

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const data = await getPrayerDetail(id);
        setPrayer(data);
      } catch (error) {
        console.log('Failed to fetch prayer detail, using mock data');
        setPrayer(MOCK_PRAYER);
      }
    };
    fetchDetail();
  }, [id]);

  const handleMarkAnswered = async () => {
    setIsMarking(true);
    try {
      await markPrayerAnswered(id, answerNote);
      setPrayer({ ...prayer, status: 'answered', answer_note: answerNote });
      showToast('Prayer marked as answered!', 'success');
    } catch (error) {
      console.log('Failed to mark prayer answered, using mock delay');
      showToast('Offline mode: Local update only', 'info');
      setTimeout(() => {
        setPrayer({ ...prayer, status: 'answered', answer_note: answerNote });
      }, 1000);
    } finally {
      setIsMarking(false);
    }
  };

  if (!prayer) return null;

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <ScrollView style={styles.scrollViewStyle2}>
        <View style={styles.viewStyle3}>
          <Button variant="ghost" title="< Back" onPress={() => navigation.goBack()} style={styles.paddingHorizontal0} />
          <Button variant="ghost" title="Edit" onPress={() => {}} />
        </View>

        <View style={styles.viewStyle4}>
          <Typography variant="h1" style={styles.typographyStyle5}>{prayer.title}</Typography>
          <View
            style={[
              styles.urgencyDot,
              { backgroundColor: prayer.urgency === 'high' ? colors.error : colors.warning },
            ]}
          />
        </View>

        <Typography variant="caption" color={colors.textSecondary} style={styles.marginBottom24}>
          {new Date(prayer.created_at).toLocaleString()}
        </Typography>

        <Typography variant="body" style={styles.typographyStyle6}>
          {prayer.content}
        </Typography>

        {prayer.text_quality && (
          <TextQualityPanel
            text={prayer.content}
            result={prayer.text_quality}
            compact
          />
        )}

        <View style={styles.viewStyle7}>
          {prayer.themes.map((theme: string) => (
            <Tag key={theme} label={theme} />
          ))}
        </View>

        {prayer.bible_verses && prayer.bible_verses.length > 0 && (
          <View style={styles.marginBottom32}>
            <Typography variant="h3" style={styles.marginBottom16}>Encouraging Scripture</Typography>
            {prayer.bible_verses.map((verse: any, index: number) => (
              <Card key={index} style={styles.cardStyle8}>
                <Typography variant="body" style={styles.typographyStyle9}>"{verse.text}"</Typography>
                <Typography variant="caption" color={colors.textSecondary} align="right">{verse.reference}</Typography>
              </Card>
            ))}
          </View>
        )}

        {prayer.status === 'pending' ? (
          <Card style={styles.cardStyle10}>
            <Typography variant="h3" style={styles.marginBottom8}>Answered?</Typography>
            <Typography variant="caption" color={colors.textSecondary} style={styles.marginBottom16}>
              Has God answered this prayer? Record it here.
            </Typography>
            <Input
              placeholder="How was this answered? (Optional)"
              value={answerNote}
              onChangeText={setAnswerNote}
              multiline
              numberOfLines={3}
              style={styles.inputStyle11}
            />
            <Button
              title={isMarking ? "Updating..." : "Mark as Answered"}
              onPress={handleMarkAnswered}
              isLoading={isMarking}
              variant="outline"
            />
          </Card>
        ) : (
          <Card style={styles.cardStyle12}>
            <Typography variant="h3" color={colors.accent} style={styles.marginBottom8}>Answered Prayer</Typography>
            {prayer.answer_note ? (
              <Typography variant="body">{prayer.answer_note}</Typography>
            ) : (
              <Typography variant="body" color={colors.textSecondary}>God is faithful!</Typography>
            )}
          </Card>
        )}

      </ScrollView>
    </SafeAreaView>
  );
};
