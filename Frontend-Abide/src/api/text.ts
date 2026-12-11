import { apiClient } from './client';

export interface TextIssue {
  start: number;
  end: number;
  text: string;
  message: string;
  category: 'spelling' | 'grammar' | string;
  suggestions: string[];
  source: string;
  rule_id?: string | null;
}

export interface TextQualityResult {
  original_text: string;
  language?: string | null;
  issues: TextIssue[];
  phrases: string[];
  intents: string[];
  issue_count: number;
  spelling_issue_count: number;
  grammar_issue_count: number;
  provider_status: Record<string, unknown>;
  warnings: string[];
}

interface CheckTextOptions {
  includePhrases?: boolean;
  includeIntents?: boolean;
}

export const checkText = async (
  text: string,
  options: CheckTextOptions = {},
): Promise<TextQualityResult> => {
  const { data } = await apiClient.post('/api/text/check', {
    text,
    include_phrases: options.includePhrases ?? true,
    include_intents: options.includeIntents ?? true,
  });
  return data;
};
