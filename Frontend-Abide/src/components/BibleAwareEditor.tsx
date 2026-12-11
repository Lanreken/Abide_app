import React, { useState, useEffect, useRef } from 'react';
import { View, TextInput, TextInputProps, StyleSheet, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useTheme } from '../theme';
import { BIBLE_REGEX, parseBibleReferences, BIBLE_BOOKS } from '../utils/bibleParser';
import { BibleVerseModal } from './BibleVerseModal';
import { Tag } from './Tag';
import { checkText, TextIssue, TextQualityResult } from '../api/text';
import { TextQualityPanel } from './TextQualityPanel';

interface BibleAwareEditorProps extends TextInputProps {
  value: string;
  onChangeText: (text: string) => void;
  enableTextCheck?: boolean;
  onTextQualityChange?: (result: TextQualityResult | null) => void;
}

export const BibleAwareEditor: React.FC<BibleAwareEditorProps> = ({
  value,
  onChangeText,
  enableTextCheck = true,
  onTextQualityChange,
  style,
  ...props
}) => {
  const { colors } = useTheme();
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [cursorPosition, setCursorPosition] = useState(0);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [textQuality, setTextQuality] = useState<TextQualityResult | null>(null);
  const [isCheckingText, setIsCheckingText] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const checkRequestRef = useRef(0);

  // Extract unique references for the chips at the bottom
  const detectedReferences = parseBibleReferences(value);

  const handleRefPress = (ref: string) => {
    setSelectedRef(ref);
  };

  const handleSelectionChange = (event: any) => {
    const pos = event.nativeEvent.selection.start;
    setCursorPosition(pos);
    checkAutocomplete(value, pos);
  };

  const checkAutocomplete = (text: string, pos: number) => {
    // Find the word right before the cursor
    const textBeforeCursor = text.substring(0, pos);
    const words = textBeforeCursor.split(/[\s\n]+/);
    const lastWord = words[words.length - 1].toLowerCase();

    if (lastWord.length >= 2 && !/\d/.test(lastWord)) {
      // Find matching books based on abbreviation or partial name
      const matches = BIBLE_BOOKS.filter(b =>
        b.name.toLowerCase().startsWith(lastWord) ||
        b.abbr.some(a => a.startsWith(lastWord))
      ).map(b => b.name);

      setSuggestions(matches.slice(0, 3)); // Show up to 3 suggestions
    } else {
      setSuggestions([]);
    }
  };

  const handleSuggestionPress = (bookName: string) => {
    const textBeforeCursor = value.substring(0, cursorPosition);
    const textAfterCursor = value.substring(cursorPosition);

    const words = textBeforeCursor.split(/[\s\n]+/);
    const lastWord = words.pop() || '';

    // Remove the last word and replace with full book name + space
    const newTextBefore = textBeforeCursor.substring(0, textBeforeCursor.length - lastWord.length) + bookName + ' ';

    const newText = newTextBefore + textAfterCursor;
    onChangeText(newText);
    setSuggestions([]);
  };

  const handleChangeText = (text: string) => {
    onChangeText(text);
    checkAutocomplete(text, cursorPosition);
  };

  const applyTextSuggestion = (issue: TextIssue, suggestion: string) => {
    if (!suggestion || issue.start < 0 || issue.end <= issue.start || issue.end > value.length) {
      return;
    }

    const nextText = `${value.substring(0, issue.start)}${suggestion}${value.substring(issue.end)}`;
    onChangeText(nextText);
    setTextQuality(null);
    onTextQualityChange?.(null);
  };

  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    const requestId = checkRequestRef.current + 1;
    checkRequestRef.current = requestId;

    if (enableTextCheck && value && value.trim().length > 10) {
      setIsCheckingText(true);
      debounceTimer = setTimeout(async () => {
        try {
          const analysis = await checkText(value);
          if (checkRequestRef.current === requestId) {
            setTextQuality(analysis);
            onTextQualityChange?.(analysis);
          }
        } catch (error) {
          if (checkRequestRef.current === requestId) {
            setTextQuality(null);
            onTextQualityChange?.(null);
          }
        } finally {
          if (checkRequestRef.current === requestId) {
            setIsCheckingText(false);
          }
        }
      }, 600);
    } else {
      setTextQuality(null);
      onTextQualityChange?.(null);
      setIsCheckingText(false);
    }

    return () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
    };
  }, [enableTextCheck, onTextQualityChange, value]);

  // Format text to highlight Bible references
  const renderFormattedText = () => {
    if (!value) return null;

    // Reset regex index
    const regex = new RegExp(BIBLE_REGEX.source, BIBLE_REGEX.flags);
    let lastIndex = 0;
    const elements: React.ReactNode[] = [];
    let match;

    while ((match = regex.exec(value)) !== null) {
      const matchStart = match.index;
      const matchText = match[0];

      // Add text before the match
      if (matchStart > lastIndex) {
        elements.push(<Text key={`text-${lastIndex}`}>{value.substring(lastIndex, matchStart)}</Text>);
      }

      // Add the highlighted match
      elements.push(
        <Text
          key={`match-${matchStart}`}
          style={{ color: colors.primary, fontWeight: 'bold' }}
          onPress={() => handleRefPress(matchText)}
        >
          {matchText}
        </Text>
      );

      lastIndex = regex.lastIndex;
    }

    // Add remaining text
    if (lastIndex < value.length) {
      elements.push(<Text key={`text-${lastIndex}`}>{value.substring(lastIndex)}</Text>);
    }

    return elements;
  };

  return (
    <View style={{ flex: 1 }}>
      {suggestions.length > 0 && (
        <View style={{ flexDirection: 'row', backgroundColor: colors.background, padding: 8, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border }}>
          <Text style={{ color: colors.textSecondary, marginRight: 8, alignSelf: 'center', fontSize: 12 }}>Suggest:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {suggestions.map((s) => (
              <TouchableOpacity
                key={s}
                onPress={() => handleSuggestionPress(s)}
                style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 9999, marginRight: 8 }}
              >
                <Text style={{ color: '#fff', fontSize: 14, fontWeight: 'bold' }}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={[
        styles.inputContainer,
        { borderColor: colors.border },
        suggestions.length > 0 ? { borderTopLeftRadius: 0, borderTopRightRadius: 0 } : {}
      ]}>
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={handleChangeText}
          onSelectionChange={handleSelectionChange}
          multiline
          style={[styles.input, { color: colors.text }, style]}
          {...props}
        >
          {renderFormattedText()}
        </TextInput>
      </View>

      {enableTextCheck && (isCheckingText || textQuality) && (
        <TextQualityPanel
          text={value}
          result={textQuality}
          isChecking={isCheckingText}
          onApplySuggestion={applyTextSuggestion}
        />
      )}

      {detectedReferences.length > 0 && (
        <View style={{ marginTop: 8 }}>
          <Text style={{ color: colors.textSecondary, marginBottom: 8, fontSize: 12 }}>
            Detected Scriptures (Tap to view):
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row' }}>
            {detectedReferences.map((ref) => (
              <TouchableOpacity key={ref} onPress={() => handleRefPress(ref)} style={{ marginRight: 8 }}>
                <Tag label={ref} selected />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <BibleVerseModal
        visible={!!selectedRef}
        reference={selectedRef || ''}
        onClose={() => setSelectedRef(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  inputContainer: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    textAlignVertical: 'top',
  },
});
