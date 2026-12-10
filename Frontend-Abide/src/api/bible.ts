import { apiClient } from './client';

export const fetchBibleVerse = async (reference: string, version: string = 'kjv') => {
  try {
    const { data } = await apiClient.get('/api/bible/verse', {
      params: { reference, version }
    });
    return {
      text: data.text,
      reference: data.reference || reference,
      version: data.version || version,
      error: null
    };
  } catch (error) {
    return {
      text: null,
      reference,
      version,
      error: "This chapter or verse does not exist or could not be fetched."
    };
  }
};

export const fetchBibleChapter = async (book: string, chapter: number, version: string = 'kjv') => {
  try {
    const { data } = await apiClient.get('/api/bible/chapter', {
      params: { book, chapter, version }
    });
    return {
      book: data.book || book,
      chapter: data.chapter || chapter,
      version: data.version || version,
      verses: data.verses || [],
      error: null
    };
  } catch (error) {
    return {
      book,
      chapter,
      version,
      verses: [],
      error: "This chapter could not be fetched."
    };
  }
};

export const fetchBibleVersions = async () => {
  try {
    const { data } = await apiClient.get('/api/bible/versions');
    return data; // Array of supported versions e.g. [{id: 'kjv', name: 'King James Version'}]
  } catch (error) {
    return [];
  }
};

export const checkTextReferences = async (text: string) => {
  try {
    const { data } = await apiClient.post('/api/text/references', { text });
    return data;
  } catch (error) {
    return { references: [] };
  }
};
