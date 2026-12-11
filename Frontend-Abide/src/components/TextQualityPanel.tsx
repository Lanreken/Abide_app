import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme, typography } from '../theme';
import type { TextIssue, TextQualityResult } from '../api/text';

interface TextQualityPanelProps {
  text: string;
  result?: TextQualityResult | null;
  isChecking?: boolean;
  onApplySuggestion?: (issue: TextIssue, suggestion: string) => void;
  maxIssues?: number;
  compact?: boolean;
}

const getIssueColor = (issue: TextIssue, colors: ReturnType<typeof useTheme>['colors']) => {
  return issue.category === 'spelling' ? colors.error : colors.warning;
};

const getValidIssues = (result?: TextQualityResult | null) => {
  if (!result?.issues?.length) {
    return [];
  }

  return [...result.issues]
    .filter((issue) => issue.start >= 0 && issue.end > issue.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);
};

export const TextQualityPanel: React.FC<TextQualityPanelProps> = ({
  text,
  result,
  isChecking = false,
  onApplySuggestion,
  maxIssues = 5,
  compact = false,
}) => {
  const { colors } = useTheme();
  const issues = getValidIssues(result);
  const visibleIssues = issues.slice(0, maxIssues);
  const warnings = result?.warnings ?? [];

  if (!isChecking && !result) {
    return null;
  }

  const renderUnderlinedPreview = () => {
    if (!text || issues.length === 0) {
      return null;
    }

    const elements: React.ReactNode[] = [];
    let cursor = 0;

    issues.forEach((issue, index) => {
      const start = Math.max(0, Math.min(issue.start, text.length));
      const end = Math.max(start, Math.min(issue.end, text.length));

      if (start < cursor) {
        return;
      }

      if (start > cursor) {
        elements.push(
          <Text key={`plain-${cursor}`}>
            {text.substring(cursor, start)}
          </Text>,
        );
      }

      const firstSuggestion = issue.suggestions?.[0];
      elements.push(
        <Text
          key={`issue-${index}-${start}`}
          onPress={
            firstSuggestion && onApplySuggestion
              ? () => onApplySuggestion(issue, firstSuggestion)
              : undefined
          }
          style={[
            styles.underlinedText,
            {
              color: colors.text,
              textDecorationColor: getIssueColor(issue, colors),
            },
          ]}
        >
          {text.substring(start, end)}
        </Text>,
      );
      cursor = end;
    });

    if (cursor < text.length) {
      elements.push(
        <Text key={`plain-${cursor}`}>
          {text.substring(cursor)}
        </Text>,
      );
    }

    return (
      <Text style={[styles.previewText, { color: colors.text }]}>
        {elements}
      </Text>
    );
  };

  return (
    <View
      style={[
        styles.container,
        compact ? styles.compactContainer : null,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.text }]}>
          {isChecking ? 'Checking spelling and grammar...' : 'Writing Check'}
        </Text>
        {!!result && (
          <Text style={[styles.count, { color: colors.textSecondary }]}>
            {result.spelling_issue_count} spelling, {result.grammar_issue_count} grammar
          </Text>
        )}
      </View>

      {!isChecking && result && issues.length === 0 && (
        <Text style={[styles.secondaryText, { color: colors.textSecondary }]}>
          No writing issues found.
        </Text>
      )}

      {!isChecking && issues.length > 0 && (
        <View style={styles.previewBox}>
          {renderUnderlinedPreview()}
        </View>
      )}

      {!isChecking && visibleIssues.length > 0 && (
        <View style={styles.issueList}>
          {visibleIssues.map((issue, index) => {
            const issueColor = getIssueColor(issue, colors);
            return (
              <View key={`${issue.start}-${issue.end}-${index}`} style={styles.issueRow}>
                <View style={[styles.issueMarker, { backgroundColor: issueColor }]} />
                <View style={styles.issueContent}>
                  <Text style={[styles.issueMessage, { color: colors.text }]}>
                    {issue.message}
                  </Text>
                  <Text style={[styles.issueText, { color: colors.textSecondary }]}>
                    "{issue.text}" · {issue.category}
                  </Text>
                  {onApplySuggestion && issue.suggestions?.length > 0 && (
                    <View style={styles.suggestionRow}>
                      {issue.suggestions.slice(0, 3).map((suggestion) => (
                        <TouchableOpacity
                          key={suggestion}
                          onPress={() => onApplySuggestion(issue, suggestion)}
                          style={[
                            styles.suggestionButton,
                            { borderColor: issueColor, backgroundColor: colors.background },
                          ]}
                        >
                          <Text style={[styles.suggestionText, { color: issueColor }]}>
                            {suggestion}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {!isChecking && result && (result.intents.length > 0 || result.phrases.length > 0) && (
        <View style={styles.signalRow}>
          {[...result.intents, ...result.phrases].slice(0, 6).map((signal) => (
            <View
              key={signal}
              style={[
                styles.signalChip,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.signalText, { color: colors.textSecondary }]}>
                {signal}
              </Text>
            </View>
          ))}
        </View>
      )}

      {!isChecking && warnings.length > 0 && (
        <Text style={[styles.warningText, { color: colors.textSecondary }]}>
          {warnings[0]}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
  },
  compactContainer: {
    marginTop: 0,
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: typography.secondary,
  },
  count: {
    fontSize: 12,
    fontFamily: typography.secondary,
  },
  secondaryText: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: typography.secondary,
  },
  previewBox: {
    marginTop: 10,
  },
  previewText: {
    fontSize: 14,
    lineHeight: 21,
    fontFamily: typography.secondary,
  },
  underlinedText: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'solid',
    fontWeight: '600',
  },
  issueList: {
    marginTop: 12,
    gap: 10,
  },
  issueRow: {
    flexDirection: 'row',
    gap: 8,
  },
  issueMarker: {
    width: 4,
    borderRadius: 4,
  },
  issueContent: {
    flex: 1,
  },
  issueMessage: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: typography.secondary,
    fontWeight: '600',
  },
  issueText: {
    marginTop: 2,
    fontSize: 12,
    fontFamily: typography.secondary,
  },
  suggestionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  suggestionButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  suggestionText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: typography.secondary,
  },
  signalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  signalChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  signalText: {
    fontSize: 11,
    fontFamily: typography.secondary,
  },
  warningText: {
    marginTop: 10,
    fontSize: 11,
    fontFamily: typography.secondary,
  },
});
