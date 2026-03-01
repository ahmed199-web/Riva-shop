import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";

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

const getApiBase = () => {
  return Platform.OS === "web"
    ? ""
    : `https://${process.env.EXPO_PUBLIC_DOMAIN || ""}`;
};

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
  const syncVersionRef = useRef<number>(0);

  const pushStoriesToServer = async (data: Story[]) => {
    try {
      const response = await fetch(`${getApiBase()}/api/sync/stories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data, deviceId: "story_sync" }),
      });
      const result = await response.json();
      if (result.success) {
        syncVersionRef.current = result.version;
      }
    } catch (e) {
      console.log("Story push sync error:", e);
    }
  };

  const pullStoriesFromServer = async (): Promise<{ data: Story[]; version: number } | null> => {
    try {
      const response = await fetch(`${getApiBase()}/api/sync/stories`);
      const result = await response.json();
      if (result.success) {
        return { data: result.data || [], version: result.version || 0 };
      }
    } catch (e) {
      console.log("Story pull sync error:", e);
    }
    return null;
  };

  useEffect(() => {
    loadStories();
  }, []);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`${getApiBase()}/api/sync/version`);
        const result = await response.json();
        if (result.success && result.versions?.stories) {
          const serverVersion = result.versions.stories.version;
          if (serverVersion > syncVersionRef.current) {
            const pulled = await pullStoriesFromServer();
            if (pulled) {
              syncVersionRef.current = pulled.version;
              const now = Date.now();
              const valid = pulled.data.filter((s: Story) => now - s.timestamp < STORY_EXPIRY_MS);
              setStories(valid);
              await AsyncStorage.setItem(STORIES_KEY, JSON.stringify(valid));
            }
          }
        }
      } catch {}
    }, 10000);
    return () => clearInterval(interval);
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
      const pulled = await pullStoriesFromServer();
      if (pulled && pulled.data.length > 0) {
        syncVersionRef.current = pulled.version;
        const now = Date.now();
        const serverValid = pulled.data.filter((s: Story) => now - s.timestamp < STORY_EXPIRY_MS);
        if (serverValid.length > 0) {
          setStories(serverValid);
          await AsyncStorage.setItem(STORIES_KEY, JSON.stringify(serverValid));
        }
      } else {
        const localData = await AsyncStorage.getItem(STORIES_KEY);
        if (localData) {
          const parsed = JSON.parse(localData);
          if (parsed.length > 0) {
            await pushStoriesToServer(parsed);
          }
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
      pushStoriesToServer(updated);
      return updated;
    });
  }, []);

  const deleteStory = useCallback(async (id: string) => {
    setStories((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      AsyncStorage.setItem(STORIES_KEY, JSON.stringify(updated));
      pushStoriesToServer(updated);
      return updated;
    });
  }, []);

  const incrementViews = useCallback(async (id: string) => {
    setStories((prev) => {
      const updated = prev.map((s) =>
        s.id === id ? { ...s, views: (s.views ?? 0) + 1 } : s
      );
      AsyncStorage.setItem(STORIES_KEY, JSON.stringify(updated));
      pushStoriesToServer(updated);
      return updated;
    });
  }, []);

  const clearExpiredStories = useCallback(async () => {
    const now = Date.now();
    setStories((prev) => {
      const valid = prev.filter((s) => now - s.timestamp < STORY_EXPIRY_MS);
      AsyncStorage.setItem(STORIES_KEY, JSON.stringify(valid));
      pushStoriesToServer(valid);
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
