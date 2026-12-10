import React, { useEffect, useState } from 'react';
import { View, Modal, ScrollView, TouchableOpacity, ActivityIndicator, Text } from 'react-native';
import { Typography, Button, Card } from '.';
import { fetchBibleVerse, fetchBibleChapter, fetchBibleVersions } from '../api/bible';
import { useTheme } from '../theme';

interface BibleVerseModalProps {
  visible: boolean;
  reference: string;
  onClose: () => void;
}

const VERSIONS = ['kjv', 'web', 'bbe']; // Free versions supported by bible-api.com

export const BibleVerseModal: React.FC<BibleVerseModalProps> = ({ visible, reference, onClose }) => {
  const { colors } = useTheme();
  const [version, setVersion] = useState('kjv');
  const [supportedVersions, setSupportedVersions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [verseData, setVerseData] = useState<any>(null);
  const [chapterData, setChapterData] = useState<any>(null);
  const [activeView, setActiveView] = useState<'verse' | 'chapter'>('verse');

  const parseReference = (ref: string) => {
    if (!ref) return null;
    const normalized = ref.trim();
    const lastSpace = normalized.lastIndexOf(' ');
    if (lastSpace === -1) return null;
    const book = normalized.substring(0, lastSpace).trim();
    const chapterPart = normalized.substring(lastSpace + 1).split(':')[0];
    const chapter = parseInt(chapterPart, 10);
    if (!book || Number.isNaN(chapter)) return null;
    return { book, chapter };
  };

  useEffect(() => {
    const loadVersions = async () => {
      const versions = await fetchBibleVersions();
      if (versions && versions.length > 0) {
        setSupportedVersions(versions);
      } else {
        // Fallback
        setSupportedVersions([
          { id: 'kjv', name: 'KJV' },
          { id: 'web', name: 'WEB' },
          { id: 'bbe', name: 'BBE' }
        ]);
      }
    };
    loadVersions();
  }, []);

  useEffect(() => {
    if (visible && reference) {
      loadVerse();
      if (activeView === 'chapter') {
        loadChapter();
      }
    }
  }, [visible, reference, version, activeView]);

  const loadVerse = async () => {
    setLoading(true);
    const data = await fetchBibleVerse(reference, version);
    setVerseData(data);
    setLoading(false);
  };

  const loadChapter = async () => {
    const parsed = parseReference(reference);
    if (!parsed) {
      setChapterData({ error: 'Unable to parse chapter reference.' });
      return;
    }

    setLoading(true);
    const data = await fetchBibleChapter(parsed.book, parsed.chapter, version);
    setChapterData(data);
    setLoading(false);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0, 0, 0, 0.5)', padding: 16 }}>
        <Card style={{ width: '100%', maxHeight: '80%', backgroundColor: colors.surface, borderRadius: 12, overflow: 'hidden' }}>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <Typography variant="h2" style={{ flex: 1 }}>
              {verseData?.reference || reference}
            </Typography>
            <TouchableOpacity onPress={onClose} style={{ padding: 8 }}>
              <Typography variant="h3" color={colors.textSecondary}>✕</Typography>
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', marginBottom: 16, gap: 8 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row' }}>
              {supportedVersions.map(v => (
                <TouchableOpacity
                  key={v.id}
                  onPress={() => setVersion(v.id)}
                  style={[
                    {
                      paddingHorizontal: 12,
                      paddingVertical: 4,
                      borderRadius: 9999,
                      borderWidth: 1,
                      marginRight: 8,
                    },
                    version === v.id
                      ? { backgroundColor: colors.primary, borderColor: colors.primary }
                      : { borderColor: colors.border },
                  ]}
                >
                  <Typography variant="caption" color={version === v.id ? '#fff' : colors.textSecondary}>
                    {v.name || v.id.toUpperCase()}
                  </Typography>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12, gap: 8 }}>
            <Button
              title={activeView === 'verse' ? 'Read Full Chapter' : 'Back to Verse'}
              variant="secondary"
              onPress={() => setActiveView(activeView === 'verse' ? 'chapter' : 'verse')}
              disabled={!reference}
            />
          </View>

          <ScrollView style={{ flexGrow: 1, marginVertical: 8 }} showsVerticalScrollIndicator={true}>
            {loading ? (
              <ActivityIndicator color={colors.primary} size="large" style={{ marginVertical: 40 }} />
            ) : activeView === 'chapter' ? (
              chapterData?.error ? (
                <Typography variant="body" color={colors.error} style={{ marginVertical: 16, textAlign: 'center' }}>
                  {chapterData.error}
                </Typography>
              ) : (
                <View>
                  <Typography variant="caption" color={colors.textSecondary} style={{ marginBottom: 8 }}>
                    {chapterData?.book} {chapterData?.chapter} — {chapterData?.version?.toUpperCase()}
                  </Typography>
                  {chapterData?.verses?.map((verse: any, index: number) => (
                    <Typography key={index} variant="body" style={{ lineHeight: 24, marginBottom: 8 }}>
                      <Text style={{ fontWeight: '700' }}>{verse.number}. </Text>
                      {verse.text}
                    </Typography>
                  ))}
                </View>
              )
            ) : verseData?.error ? (
              <Typography variant="body" color={colors.error} style={{ marginVertical: 16, textAlign: 'center' }}>
                {verseData.error}
              </Typography>
            ) : (
              <Typography variant="body" style={{ lineHeight: 24, fontSize: 18 }}>
                {verseData?.text?.trim()}
              </Typography>
            )}
          </ScrollView>

        </Card>
      </View>
    </Modal>
  );
};
