import { create } from 'zustand';
import { ThemeType } from '../theme';

interface PreferencesState {
  theme: ThemeType;
  belief_type?: string;
  church_attendance?: string;
  spiritual_preference?: string;
  current_mood?: string | string[];
  major_need?: string;
  issue_description?: string;
  goal_description?: string;
  affirmation_preference?: 'both' | 'spiritual' | 'general';
  
  setTheme: (theme: ThemeType) => void;
  updatePreferences: (prefs: Partial<Omit<PreferencesState, 'setTheme' | 'updatePreferences'>>) => void;
}

export const usePreferencesStore = create<PreferencesState>((set) => ({
  theme: 'light',
  affirmation_preference: 'both',

  setTheme: (theme) => set({ theme }),
  updatePreferences: (prefs) => set((state) => ({ ...state, ...prefs })),
}));
