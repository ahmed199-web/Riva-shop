import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

export type StoryCategory =
  | "womens_clothing"
  | "accessories"
  | "hijabs_hats"
  | "lingerie"
  | "shoes"
  | "makeup"
  | "public_post";

export interface Story {
  id: string;
  uri: string;
  timestamp: number;
  category: StoryCategory;
  views: number;
}

interface StoryContextType {
  stories: Story[];
  addStory: (uri: string, category: StoryCategory) => Promise<void>;
  deleteStory: (id: string) => Promise<void>;
  incrementViews: (id: string) => Promise<void>;
  clearExpiredStories: () => Promise<void>;
  hasStories: boolean;
}

const STORIES_KEY = "@riva_stories";
const STORY_EXPIRY_MS = 24 * 60 * 60 * 1000;

const StoryContext = createContext<StoryContextType>({
  stories: [],
  addStory: async () => {},
  deleteStory: async () => {},
  incrementViews: async () => {},
  clearExpiredStories: async () => {},
  hasStories: false,
});

export function StoryProvider({ children }: { children: React.ReactNode }) {
  const [stories, setStories] = useState<Story[]>([]);

  useEffect(() => {
    loadStories();
  }, []);

  const loadStories = async () => {
    try {
      const data = await AsyncStorage.getItem(STORIES_KEY);
      if (data) {
        const parsed: Story[] = JSON.parse(data).map((s: any) => ({
          ...s,
          views: s.views ?? 0,
        }));
        const now = Date.now();
        const valid = parsed.filter((s) => now - s.timestamp < STORY_EXPIRY_MS);
        setStories(valid);
        if (valid.length !== parsed.length) {
          await AsyncStorage.setItem(STORIES_KEY, JSON.stringify(valid));
        }
      }
    } catch {}
  };

  const addStory = useCallback(async (uri: string, category: StoryCategory) => {
    const newStory: Story = {
      id: Crypto.randomUUID(),
      uri,
      timestamp: Date.now(),
      category,
      views: 0,
    };
    setStories((prev) => {
      const updated = [...prev, newStory];
      AsyncStorage.setItem(STORIES_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const deleteStory = useCallback(async (id: string) => {
    setStories((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      AsyncStorage.setItem(STORIES_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const incrementViews = useCallback(async (id: string) => {
    setStories((prev) => {
      const updated = prev.map((s) =>
        s.id === id ? { ...s, views: (s.views ?? 0) + 1 } : s
      );
      AsyncStorage.setItem(STORIES_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const clearExpiredStories = useCallback(async () => {
    const now = Date.now();
    setStories((prev) => {
      const valid = prev.filter((s) => now - s.timestamp < STORY_EXPIRY_MS);
      AsyncStorage.setItem(STORIES_KEY, JSON.stringify(valid));
      return valid;
    });
  }, []);

  return (
    <StoryContext.Provider
      value={{
        stories,
        addStory,
        deleteStory,
        incrementViews,
        clearExpiredStories,
        hasStories: stories.length > 0,
      }}
    >
      {children}
    </StoryContext.Provider>
  );
}

export function useStories() {
  return useContext(StoryContext);
}
