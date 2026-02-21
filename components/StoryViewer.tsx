import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Dimensions,
  Modal,
  Platform,
  StatusBar,
  Linking,
  ScrollView,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
  FadeIn,
  FadeOut,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { useStories, Story, StoryCategory } from "@/contexts/StoryContext";
const viewedStoryIds = new Set<string>();
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t } from "@/constants/translations";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const STORY_DURATION = 5000;

const CATEGORIES: { key: StoryCategory; translationKey: string; icon: string; iconLib: "ionicons" | "mci" }[] = [
  { key: "womens_clothing", translationKey: "catWomensClothing", icon: "tshirt-crew-outline", iconLib: "mci" },
  { key: "accessories", translationKey: "catAccessories", icon: "diamond-stone", iconLib: "mci" },
  { key: "hijabs_hats", translationKey: "catHijabsHats", icon: "hat-fedora", iconLib: "mci" },
  { key: "lingerie", translationKey: "catLingerie", icon: "hanger", iconLib: "mci" },
  { key: "shoes", translationKey: "catShoes", icon: "shoe-heel", iconLib: "mci" },
  { key: "makeup", translationKey: "catMakeup", icon: "brush", iconLib: "mci" },
  { key: "public_post", translationKey: "catPublicPost", icon: "earth-outline", iconLib: "ionicons" },
];

function getCategoryLabel(category: StoryCategory | undefined, language: string): string {
  const cat = CATEGORIES.find((c) => c.key === category);
  if (!cat) return t("catPublicPost", language as any);
  return t(cat.translationKey as any, language as any);
}

interface StoryViewerProps {
  visible: boolean;
  onClose: () => void;
  initialIndex?: number;
}

function ProgressBar({
  index,
  activeIndex,
  duration,
  onFinish,
  total,
}: {
  index: number;
  activeIndex: number;
  duration: number;
  onFinish: () => void;
  total: number;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (index === activeIndex) {
      progress.value = 0;
      progress.value = withTiming(1, { duration }, (finished) => {
        if (finished) {
          runOnJS(onFinish)();
        }
      });
    } else if (index < activeIndex) {
      progress.value = 1;
    } else {
      progress.value = 0;
    }
  }, [activeIndex, index]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  return (
    <View style={[progressStyles.barContainer, { width: `${(100 / total) - 1}%` }]}>
      <Animated.View style={[progressStyles.barFill, animatedStyle]} />
    </View>
  );
}

const progressStyles = StyleSheet.create({
  barContainer: {
    height: 3,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 2,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    backgroundColor: "#fff",
    borderRadius: 2,
  },
});

interface CategoryPickerProps {
  visible: boolean;
  onSelect: (category: StoryCategory) => void;
  onClose: () => void;
  language: string;
}

function CategoryPicker({ visible, onSelect, onClose, language }: CategoryPickerProps) {
  const isRTL = language === "ar";

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={catStyles.backdrop} onPress={onClose}>
        <Pressable style={catStyles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={[catStyles.title, isRTL && { textAlign: "right" }]}>
            {t("selectCategory", language as any)}
          </Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {CATEGORIES.map((cat) => (
              <Pressable
                key={cat.key}
                style={({ pressed }) => [
                  catStyles.option,
                  isRTL && { flexDirection: "row-reverse" },
                  pressed && { backgroundColor: "rgba(212,160,232,0.15)" },
                ]}
                onPress={() => {
                  if (Platform.OS !== "web") {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }
                  onSelect(cat.key);
                }}
              >
                <View style={catStyles.optionIcon}>
                  {cat.iconLib === "mci" ? (
                    <MaterialCommunityIcons name={cat.icon as any} size={24} color="#D4A0E8" />
                  ) : (
                    <Ionicons name={cat.icon as any} size={24} color="#D4A0E8" />
                  )}
                </View>
                <Text style={[catStyles.optionText, isRTL && { textAlign: "right" }]}>
                  {t(cat.translationKey as any, language as any)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const catStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
  },
  sheet: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: "#1A1A2E",
    borderRadius: 20,
    padding: 20,
    maxHeight: 420,
  },
  title: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    color: "#E4C1F0",
    marginBottom: 16,
    textAlign: "center",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(212,160,232,0.1)",
    borderWidth: 1,
    borderColor: "rgba(212,160,232,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  optionText: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
    color: "#E4C1F0",
    flex: 1,
  },
});

export default function StoryViewer({ visible, onClose, initialIndex = 0 }: StoryViewerProps) {
  const { stories, addStory, deleteStory, incrementViews } = useStories();
  const { language } = useAppSettings();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [showMenu, setShowMenu] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  useEffect(() => {
    if (visible) {
      setActiveIndex(initialIndex);
      setShowMenu(false);
      setShowCategoryPicker(false);
      viewedStoryIds.clear();
    }
  }, [visible, initialIndex]);

  useEffect(() => {
    if (visible && stories[activeIndex]) {
      const storyId = stories[activeIndex].id;
      if (!viewedStoryIds.has(storyId)) {
        viewedStoryIds.add(storyId);
        incrementViews(storyId);
      }
    }
  }, [visible, activeIndex, stories]);

  const goNext = useCallback(() => {
    if (activeIndex < stories.length - 1) {
      setActiveIndex((prev) => prev + 1);
    } else {
      onClose();
    }
  }, [activeIndex, stories.length, onClose]);

  const goPrev = useCallback(() => {
    if (activeIndex > 0) {
      setActiveIndex((prev) => prev - 1);
    }
  }, [activeIndex]);

  const handleTap = useCallback(
    (x: number) => {
      if (showMenu) {
        setShowMenu(false);
        return;
      }
      if (x < SCREEN_WIDTH * 0.3) {
        goPrev();
      } else {
        goNext();
      }
    },
    [goPrev, goNext, showMenu]
  );

  const handleAddStoryPress = () => {
    setShowCategoryPicker(true);
  };

  const handleCategorySelected = async (category: StoryCategory) => {
    setShowCategoryPicker(false);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [9, 16],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]) {
      await addStory(result.assets[0].uri, category);
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }
  };

  const handleDeleteCurrent = async () => {
    if (stories[activeIndex]) {
      await deleteStory(stories[activeIndex].id);
      setShowMenu(false);
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
      if (stories.length <= 1) {
        onClose();
      } else if (activeIndex >= stories.length - 1) {
        setActiveIndex(Math.max(0, activeIndex - 1));
      }
    }
  };

  const formatTime = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor(diff / (1000 * 60));
    if (hours > 0) return language === "ar" ? `منذ ${hours} ساعة` : `${hours}h ago`;
    if (minutes > 0) return language === "ar" ? `منذ ${minutes} دقيقة` : `${minutes}m ago`;
    return language === "ar" ? "الآن" : "Just now";
  };

  if (!visible) return null;

  const currentStory = stories[activeIndex];

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={storyStyles.container}>
        <StatusBar barStyle="light-content" />

        {currentStory ? (
          <View style={storyStyles.storyImageContainer}>
            <Image
              source={{ uri: currentStory.uri }}
              style={storyStyles.storyImage}
              contentFit="contain"
            />
          </View>
        ) : (
          <View style={storyStyles.emptyContainer}>
            <Ionicons name="images-outline" size={64} color="rgba(255,255,255,0.3)" />
            <Text style={storyStyles.emptyText}>{t("noStories", language)}</Text>
            <Text style={storyStyles.emptySubtext}>{t("tapToAddStory", language)}</Text>
          </View>
        )}

        <Pressable
          style={storyStyles.tapZone}
          onPress={(e) => handleTap(e.nativeEvent.locationX)}
        />

        <View style={[storyStyles.topBar, { paddingTop: topInset + 8 }]}>
          {stories.length > 0 && (
            <View style={storyStyles.progressContainer}>
              {stories.map((_, i) => (
                <ProgressBar
                  key={stories[i]?.id ?? i}
                  index={i}
                  activeIndex={activeIndex}
                  duration={STORY_DURATION}
                  onFinish={goNext}
                  total={stories.length}
                />
              ))}
            </View>
          )}

          <View style={storyStyles.headerRow}>
            <View style={storyStyles.headerLeft}>
              <View style={storyStyles.headerAvatar}>
                <Text style={storyStyles.headerAvatarText}>R</Text>
              </View>
              <View>
                <Text style={storyStyles.headerName}>Riva Shop</Text>
                {currentStory && (
                  <Text style={storyStyles.headerTime}>
                    {formatTime(currentStory.timestamp)}
                  </Text>
                )}
              </View>
            </View>
            <View style={storyStyles.headerActions}>
              {stories.length > 0 && (
                <Pressable
                  onPress={() => setShowMenu(!showMenu)}
                  style={storyStyles.headerBtn}
                  hitSlop={12}
                >
                  <Ionicons name="ellipsis-vertical" size={22} color="#fff" />
                </Pressable>
              )}
              <Pressable onPress={onClose} style={storyStyles.headerBtn} hitSlop={12}>
                <Ionicons name="close" size={26} color="#fff" />
              </Pressable>
            </View>
          </View>
        </View>

        {showMenu && (
          <Animated.View
            entering={FadeIn.duration(150)}
            exiting={FadeOut.duration(100)}
            style={[storyStyles.menu, { top: topInset + 70 }]}
          >
            <Pressable onPress={handleDeleteCurrent} style={storyStyles.menuItem}>
              <Ionicons name="trash-outline" size={20} color="#FF4444" />
              <Text style={storyStyles.menuItemTextDelete}>{t("deleteStory", language)}</Text>
            </Pressable>
          </Animated.View>
        )}

        <View style={storyStyles.bottomBar}>
          {currentStory && (
            <View style={storyStyles.whatsappRow}>
              <View style={storyStyles.categoryBadge}>
                <Text style={storyStyles.categoryBadgeText}>
                  {getCategoryLabel(currentStory.category, language)}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  Linking.openURL("https://wa.me/9647783371599");
                }}
                style={storyStyles.whatsappBtn}
              >
                <Ionicons name="logo-whatsapp" size={22} color="#fff" />
                <Text style={storyStyles.whatsappBtnText}>{t("bookViaWhatsApp", language)}</Text>
              </Pressable>
              <View style={storyStyles.viewsBadge}>
                <Ionicons name="eye-outline" size={15} color="rgba(255,255,255,0.8)" />
                <Text style={storyStyles.viewsText}>
                  {currentStory.views ?? 0}
                </Text>
              </View>
            </View>
          )}
          <Pressable onPress={handleAddStoryPress} style={storyStyles.addBtn}>
            <Ionicons name="add-circle" size={28} color="#fff" />
            <Text style={storyStyles.addBtnText}>{t("addStory", language)}</Text>
          </Pressable>
        </View>
      </View>

      <CategoryPicker
        visible={showCategoryPicker}
        onSelect={handleCategorySelected}
        onClose={() => setShowCategoryPicker(false)}
        language={language}
      />
    </Modal>
  );
}

const storyStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  storyImageContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  storyImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  emptyText: {
    fontSize: 20,
    fontFamily: "Poppins_600SemiBold",
    color: "rgba(255,255,255,0.7)",
  },
  emptySubtext: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.4)",
  },
  tapZone: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 12,
  },
  progressContainer: {
    flexDirection: "row",
    gap: 4,
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(212,160,232,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerAvatarText: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
    color: "#fff",
  },
  headerName: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
    color: "#fff",
  },
  headerTime: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.6)",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerBtn: {
    padding: 4,
  },
  whatsappRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    paddingHorizontal: 12,
  },
  categoryBadge: {
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(212,160,232,0.3)",
  },
  categoryBadgeText: {
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
    color: "#E4C1F0",
  },
  viewsBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  viewsText: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    color: "rgba(255,255,255,0.8)",
  },
  menu: {
    position: "absolute",
    right: 16,
    backgroundColor: "rgba(30,30,30,0.95)",
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 4,
    zIndex: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  menuItemTextDelete: {
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
    color: "#FF4444",
  },
  bottomBar: {
    position: "absolute",
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 10,
    gap: 12,
  },
  whatsappBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#25D366",
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 30,
    shadowColor: "#25D366",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  whatsappBtnText: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
    color: "#fff",
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  addBtnText: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
    color: "#fff",
  },
});
