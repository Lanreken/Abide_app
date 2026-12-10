import React, { useState, useEffect } from 'react';
import { View, SafeAreaView, ScrollView } from 'react-native';
import { useTheme } from '../../theme';
import { Typography, Card, Button } from '../../components';
import { getSermonDetail } from '../../api/sermons';
import { createStyles } from './SermonDetailScreen.styles';

export const SermonDetailScreen = ({ route, navigation }: any) => {
  const { id } = route.params;
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [sermon, setSermon] = useState<any>(null);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const data = await getSermonDetail(id);
        setSermon(data);
      } catch (error) {
        console.log('Failed to fetch sermon detail, using mock data');
        setSermon({
          id,
          title: 'Faith Over Fear',
          preacher: 'Pastor John',
          date: '2023-11-05',
          content: 'We need to trust in God completely. Remember what is written in 2Tim 1:7, God has not given us a spirit of fear. Also, see Isa 41:10.',
          insights: [
            { text: 'Core theme is overcoming anxiety through scripture.' },
            { text: 'References Paul\'s encouragement to Timothy.' }
          ]
        });
      }
    };
    fetchDetail();
  }, [id]);

  if (!sermon) return null;

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <ScrollView style={styles.scrollViewStyle2}>
        <View style={styles.viewStyle3}>
          <Button variant="ghost" title="< Back" onPress={() => navigation.goBack()} style={styles.paddingHorizontal0} />
          <Button variant="ghost" title="Edit" onPress={() => {}} />
        </View>

        <Typography variant="h1" style={styles.marginBottom8}>{sermon.title}</Typography>
        <Typography variant="body" color={colors.textSecondary} style={styles.marginBottom4}>
          By {sermon.preacher}
        </Typography>
        <Typography variant="caption" color={colors.textSecondary} style={styles.marginBottom24}>
          {new Date(sermon.date).toLocaleDateString()}
        </Typography>

        <Typography variant="body" style={styles.typographyStyle4}>
          {sermon.content}
        </Typography>

        {sermon.insights && sermon.insights.length > 0 && (
          <View style={styles.marginBottom32}>
            <Typography variant="h3" style={styles.marginBottom16}>AI Analysis</Typography>
            {sermon.insights.map((insight: any, index: number) => (
              <Card key={index} style={styles.cardStyle5}>
                <Typography variant="body" style={styles.marginBottom4}>{insight.text}</Typography>
              </Card>
            ))}
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
};
