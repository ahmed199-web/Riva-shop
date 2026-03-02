import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  FlatList,
  TextInput,
  ActivityIndicator,
  Alert,
  Dimensions,
  RefreshControl,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t } from "@/constants/translations";

const { width } = Dimensions.get("window");

const getApiBase = () => {
  return Platform.OS === "web"
    ? ""
    : `https://${process.env.EXPO_PUBLIC_DOMAIN || ""}`;
};

interface Conversation {
  id: string;
  pageId: string;
  pageName: string;
  senderName: string;
  senderId: string;
  snippet: string;
  updatedTime: string;
  unreadCount: number;
  messageCount: number;
  platform: string;
}

interface Message {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  isFromPage: boolean;
  timestamp: string;
  attachments: any[];
}

function formatTimeAgo(dateStr: string, language: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return language === "ar" ? "الآن" : "Just now";
  if (diffMins < 60) return `${diffMins} ${language === "ar" ? "د" : "m"}`;
  if (diffHours < 24) return `${diffHours} ${language === "ar" ? "س" : "h"}`;
  if (diffDays === 1) return language === "ar" ? "أمس" : "Yesterday";
  return `${diffDays} ${language === "ar" ? "ي" : "d"}`;
}

function getPageIcon(pageName: string): string {
  const lower = pageName.toLowerCase();
  if (lower.includes("حجاب") || lower.includes("hijab")) return "head-outline";
  if (lower.includes("أحذية") || lower.includes("shoe")) return "shoe-heel";
  if (lower.includes("لانجري") || lower.includes("lingerie")) return "hanger";
  if (lower.includes("مكياج") || lower.includes("makeup")) return "palette-outline";
  if (lower.includes("اكسسوار") || lower.includes("accessor")) return "diamond-stone";
  if (lower.includes("ملابس") || lower.includes("cloth")) return "tshirt-crew-outline";
  return "storefront-outline";
}

function getPageColor(pageName: string): string {
  const lower = pageName.toLowerCase();
  if (lower.includes("حجاب") || lower.includes("hijab")) return "#E91E63";
  if (lower.includes("أحذية") || lower.includes("shoe")) return "#FF9800";
  if (lower.includes("لانجري") || lower.includes("lingerie")) return "#9C27B0";
  if (lower.includes("مكياج") || lower.includes("makeup")) return "#F44336";
  if (lower.includes("اكسسوار") || lower.includes("accessor")) return "#00BCD4";
  if (lower.includes("ملابس") || lower.includes("cloth")) return "#4CAF50";
  return "#7C3AED";
}

export default function MessengerScreen() {
  const { isDarkMode, language } = useAppSettings();
  const colors = getColors(isDarkMode);
  const insets = useSafeAreaInsets();
  const isRTL = language === "ar";
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [filteredConvs, setFilteredConvs] = useState<Conversation[]>([]);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPage, setSelectedPage] = useState<string>("all");
  const [selectedPlatform, setSelectedPlatform] = useState<string>("all");
  const [pageNames, setPageNames] = useState<Record<string, string>>({});
  const flatListRef = useRef<FlatList>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch(`${getApiBase()}/api/messenger/conversations`);
      const data = await res.json();
      if (data.success && data.conversations) {
        setConversations(data.conversations);
        const names: Record<string, string> = {};
        data.conversations.forEach((c: Conversation) => {
          if (!names[c.pageId]) names[c.pageId] = c.pageName;
        });
        setPageNames(names);
      }
    } catch (e) {
      console.log("Failed to fetch conversations:", e);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await fetchConversations();
      setLoading(false);
    };
    load();

    pollRef.current = setInterval(fetchConversations, 15000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchConversations]);

  useEffect(() => {
    let filtered = conversations;
    if (selectedPage !== "all") {
      filtered = filtered.filter(c => c.pageId === selectedPage);
    }
    if (selectedPlatform !== "all") {
      filtered = filtered.filter(c => c.platform === selectedPlatform);
    }
    setFilteredConvs(filtered);
  }, [conversations, selectedPage, selectedPlatform]);

  const openConversation = async (conv: Conversation) => {
    setSelectedConv(conv);
    setLoadingMsgs(true);
    try {
      const res = await fetch(
        `${getApiBase()}/api/messenger/messages/${conv.id}?pageId=${conv.pageId}`
      );
      const data = await res.json();
      if (data.success) {
        setMessages(data.messages);
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: false });
        }, 100);
      }
    } catch (e) {
      console.log("Failed to fetch messages:", e);
    }
    setLoadingMsgs(false);
  };

  useEffect(() => {
    if (!selectedConv) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `${getApiBase()}/api/messenger/messages/${selectedConv.id}?pageId=${selectedConv.pageId}`
        );
        const data = await res.json();
        if (data.success && data.messages.length !== messages.length) {
          setMessages(data.messages);
        }
      } catch (e) {}
    }, 10000);
    return () => clearInterval(interval);
  }, [selectedConv, messages.length]);

  const sendMessage = async () => {
    if (!messageText.trim() || !selectedConv || sending) return;
    const text = messageText.trim();
    setMessageText("");
    setSending(true);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const res = await fetch(`${getApiBase()}/api/messenger/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: selectedConv.senderId,
          pageId: selectedConv.pageId,
          messageText: text,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMessages(prev => [...prev, {
          id: data.messageId || Date.now().toString(),
          text,
          senderId: selectedConv.pageId,
          senderName: selectedConv.pageName,
          isFromPage: true,
          timestamp: new Date().toISOString(),
          attachments: [],
        }]);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      } else {
        Alert.alert(t("messageFailed", language), data.error || "");
        setMessageText(text);
      }
    } catch (e) {
      Alert.alert(t("messageFailed", language));
      setMessageText(text);
    }
    setSending(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchConversations();
    setRefreshing(false);
  };

  const renderConversationItem = ({ item, index }: { item: Conversation; index: number }) => {
    const pageColor = getPageColor(item.pageName);
    return (
      <Animated.View entering={FadeInDown.delay(index * 40).springify()}>
        <Pressable
          onPress={() => openConversation(item)}
          style={({ pressed }) => [
            styles.convItem,
            {
              backgroundColor: pressed ? colors.border : colors.card,
              borderColor: colors.border,
              flexDirection: isRTL ? "row-reverse" : "row",
            },
          ]}
        >
          <View style={[styles.avatarCircle, { backgroundColor: pageColor + "20", borderColor: pageColor }]}>
            <Text style={[styles.avatarText, { color: pageColor }]}>
              {item.senderName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={[styles.convInfo, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
            <View style={[styles.convHeader, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <Text style={[styles.convName, { color: colors.text }]} numberOfLines={1}>
                {item.senderName}
              </Text>
              <Text style={[styles.convTime, { color: colors.textSecondary }]}>
                {formatTimeAgo(item.updatedTime, language)}
              </Text>
            </View>
            <View style={[styles.convFooter, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <Text
                style={[
                  styles.convSnippet,
                  { color: item.unreadCount > 0 ? colors.text : colors.textSecondary,
                    fontFamily: item.unreadCount > 0 ? "Poppins_600SemiBold" : "Poppins_400Regular",
                    textAlign: isRTL ? "right" : "left",
                  },
                ]}
                numberOfLines={1}
              >
                {item.snippet}
              </Text>
              {item.unreadCount > 0 && (
                <View style={[styles.unreadBadge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.unreadText}>{item.unreadCount}</Text>
                </View>
              )}
            </View>
            <View style={[styles.pageTagRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <Ionicons
                name={item.platform === "instagram" ? "logo-instagram" : "chatbubble-ellipses"}
                size={11}
                color={item.platform === "instagram" ? "#E1306C" : "#0084FF"}
              />
              <MaterialCommunityIcons name={getPageIcon(item.pageName) as any} size={11} color={pageColor} />
              <Text style={[styles.pageTag, { color: pageColor }]}>{item.pageName}</Text>
            </View>
          </View>
        </Pressable>
      </Animated.View>
    );
  };

  const renderMessageItem = ({ item }: { item: Message }) => {
    const isMine = item.isFromPage;
    return (
      <View style={[styles.msgRow, { justifyContent: isMine ? "flex-end" : "flex-start" }]}>
        <View
          style={[
            styles.msgBubble,
            isMine
              ? { backgroundColor: colors.primary, borderBottomRightRadius: 4 }
              : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderBottomLeftRadius: 4 },
          ]}
        >
          {item.text ? (
            <Text style={[styles.msgText, { color: isMine ? "#FFF" : colors.text, textAlign: isRTL ? "right" : "left" }]}>
              {item.text}
            </Text>
          ) : null}
          {item.attachments && item.attachments.length > 0 && (
            <Text style={[styles.msgAttachment, { color: isMine ? "#DDD" : colors.textSecondary }]}>
              📎 {isRTL ? "مرفق" : "Attachment"}
            </Text>
          )}
          <Text style={[styles.msgTime, { color: isMine ? "rgba(255,255,255,0.6)" : colors.textSecondary }]}>
            {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </Text>
        </View>
      </View>
    );
  };

  const IG_ACCOUNTS = [
    { name: isRTL ? "اكسسوارات" : "Accessories", username: "riva.accessories.shop", color: "#00BCD4" },
    { name: isRTL ? "ملابس نسائية" : "Women Clothes", username: "riva.women.shop", color: "#4CAF50" },
    { name: isRTL ? "حجابات" : "Hijab", username: "riva.veil.shop", color: "#E91E63" },
  ];

  const WA_NUMBER = "9647783371599";

  const openInstagramDM = (username: string) => {
    Linking.openURL(`https://ig.me/m/${username}`);
  };

  const openWhatsApp = () => {
    Linking.openURL(`https://wa.me/${WA_NUMBER}`);
  };

  const uniquePages = Object.entries(pageNames);

  if (selectedConv) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.chatHeader, { paddingTop: topInset + 8, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <Pressable
            onPress={() => { setSelectedConv(null); setMessages([]); }}
            style={[styles.backBtn, { flexDirection: isRTL ? "row-reverse" : "row" }]}
          >
            <Ionicons name={isRTL ? "chevron-forward" : "chevron-back"} size={24} color={colors.primary} />
          </Pressable>
          <View style={[styles.chatHeaderInfo, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
            <Text style={[styles.chatHeaderName, { color: colors.text }]}>{selectedConv.senderName}</Text>
            <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4 }}>
              <MaterialCommunityIcons name={getPageIcon(selectedConv.pageName) as any} size={12} color={getPageColor(selectedConv.pageName)} />
              <Text style={[styles.chatHeaderPage, { color: colors.textSecondary }]}>{selectedConv.pageName}</Text>
            </View>
          </View>
        </View>

        {loadingMsgs ? (
          <View style={styles.centerLoader}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>{t("loadingMessages", language)}</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessageItem}
            contentContainerStyle={[styles.msgList, { paddingBottom: 8 }]}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          />
        )}

        <View style={[styles.inputBar, { paddingBottom: bottomInset + 8, backgroundColor: colors.card, borderTopColor: colors.border }]}>
          <TextInput
            style={[
              styles.textInput,
              {
                backgroundColor: colors.background,
                color: colors.text,
                borderColor: colors.border,
                textAlign: isRTL ? "right" : "left",
              },
            ]}
            placeholder={t("typeMessage", language)}
            placeholderTextColor={colors.textSecondary}
            value={messageText}
            onChangeText={setMessageText}
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={sendMessage}
            disabled={!messageText.trim() || sending}
            style={({ pressed }) => [
              styles.sendBtn,
              {
                backgroundColor: messageText.trim() ? colors.primary : colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Ionicons name="send" size={18} color="#FFF" />
            )}
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        style={[styles.header, { paddingTop: topInset + 12 }]}
      >
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <Pressable onPress={() => router.back()} style={styles.headerBackBtn}>
            <Ionicons name={isRTL ? "chevron-forward" : "chevron-back"} size={24} color="#FFF" />
          </Pressable>
          <View style={{ alignItems: isRTL ? "flex-end" : "flex-start", flex: 1 }}>
            <Text style={styles.headerTitle}>{t("messengerInbox", language)}</Text>
            <Text style={styles.headerSubtitle}>
              {filteredConvs.length} {isRTL ? "محادثة" : "conversations"}
            </Text>
          </View>
          <Pressable onPress={onRefresh} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={22} color="#FFF" />
          </Pressable>
        </View>

        <View style={styles.filterRow}>
          <Pressable
            onPress={() => setSelectedPlatform("all")}
            style={[styles.filterChip, selectedPlatform === "all" && styles.filterChipActive]}
          >
            <Text style={[styles.filterChipText, selectedPlatform === "all" && styles.filterChipTextActive]}>
              {t("allPages", language)}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSelectedPlatform("messenger")}
            style={[styles.filterChip, selectedPlatform === "messenger" && { backgroundColor: "rgba(0,132,255,0.3)" }]}
          >
            <Ionicons name="chatbubble-ellipses" size={13} color={selectedPlatform === "messenger" ? "#FFF" : "rgba(255,255,255,0.7)"} />
            <Text style={[styles.filterChipText, selectedPlatform === "messenger" && styles.filterChipTextActive]}>Messenger</Text>
          </Pressable>
          <Pressable
            onPress={() => setSelectedPlatform("instagram")}
            style={[styles.filterChip, selectedPlatform === "instagram" && { backgroundColor: "rgba(225,48,108,0.3)" }]}
          >
            <Ionicons name="logo-instagram" size={13} color={selectedPlatform === "instagram" ? "#FFF" : "rgba(255,255,255,0.7)"} />
            <Text style={[styles.filterChipText, selectedPlatform === "instagram" && styles.filterChipTextActive]}>Instagram</Text>
          </Pressable>
        </View>
        <View style={[styles.filterRow, { marginTop: 6 }]}>
          <Pressable
            onPress={() => setSelectedPage("all")}
            style={[styles.filterChip, selectedPage === "all" && styles.filterChipActive]}
          >
            <Ionicons name="grid-outline" size={12} color={selectedPage === "all" ? "#FFF" : "rgba(255,255,255,0.7)"} />
          </Pressable>
          {uniquePages.map(([pageId, name]) => (
            <Pressable
              key={pageId}
              onPress={() => setSelectedPage(pageId)}
              style={[styles.filterChip, selectedPage === pageId && styles.filterChipActive]}
            >
              <MaterialCommunityIcons name={getPageIcon(name) as any} size={13} color={selectedPage === pageId ? "#FFF" : "rgba(255,255,255,0.7)"} />
              <Text style={[styles.filterChipText, selectedPage === pageId && styles.filterChipTextActive]} numberOfLines={1}>
                {name.replace(/ريفا\s*-?\s*/, "").replace(/Riva\s*-?\s*/i, "").replace(/صفحة\s*/, "").trim().slice(0, 12)}
              </Text>
            </Pressable>
          ))}
        </View>
      </LinearGradient>

      <View style={[styles.quickLinksSection, { borderBottomColor: colors.border }]}>
        <Text style={[styles.quickLinksTitle, { color: colors.textSecondary }]}>
          {isRTL ? "روابط سريعة" : "Quick Links"}
        </Text>
        <View style={[styles.quickLinksRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          {IG_ACCOUNTS.map((ig) => (
            <Pressable
              key={ig.username}
              onPress={() => openInstagramDM(ig.username)}
              style={({ pressed }) => [
                styles.quickLinkBtn,
                { backgroundColor: pressed ? "#E1306C20" : colors.card, borderColor: colors.border },
              ]}
            >
              <Ionicons name="logo-instagram" size={18} color="#E1306C" />
              <Text style={[styles.quickLinkText, { color: colors.text }]} numberOfLines={1}>{ig.name}</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={openWhatsApp}
            style={({ pressed }) => [
              styles.quickLinkBtn,
              { backgroundColor: pressed ? "#25D36620" : colors.card, borderColor: colors.border },
            ]}
          >
            <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
            <Text style={[styles.quickLinkText, { color: colors.text }]} numberOfLines={1}>WhatsApp</Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerLoader}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>{t("loadingConversations", language)}</Text>
        </View>
      ) : filteredConvs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="message-text-outline" size={64} color={colors.primaryLight} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{t("noConversations", language)}</Text>
        </View>
      ) : (
        <FlatList
          data={filteredConvs}
          keyExtractor={(item) => item.id}
          renderItem={renderConversationItem}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: bottomInset + 16 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingBottom: 12, paddingHorizontal: 16 },
  headerRow: { alignItems: "center", gap: 12, marginBottom: 12 },
  headerBackBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.15)", justifyContent: "center", alignItems: "center" },
  headerTitle: { fontFamily: "Poppins_700Bold", fontSize: 22, color: "#FFF" },
  headerSubtitle: { fontFamily: "Poppins_400Regular", fontSize: 12, color: "rgba(255,255,255,0.7)" },
  refreshBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.15)", justifyContent: "center", alignItems: "center" },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  filterChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.12)" },
  filterChipActive: { backgroundColor: "rgba(255,255,255,0.3)" },
  filterChipText: { fontFamily: "Poppins_500Medium", fontSize: 11, color: "rgba(255,255,255,0.7)" },
  filterChipTextActive: { color: "#FFF" },
  convItem: { alignItems: "center", gap: 12, padding: 14, borderRadius: 14, marginBottom: 8, borderWidth: 1 },
  avatarCircle: { width: 48, height: 48, borderRadius: 24, justifyContent: "center", alignItems: "center", borderWidth: 2 },
  avatarText: { fontFamily: "Poppins_700Bold", fontSize: 20 },
  convInfo: { flex: 1 },
  convHeader: { justifyContent: "space-between", width: "100%", alignItems: "center", marginBottom: 2 },
  convName: { fontFamily: "Poppins_600SemiBold", fontSize: 14, flex: 1, marginRight: 8 },
  convTime: { fontFamily: "Poppins_400Regular", fontSize: 11 },
  convFooter: { alignItems: "center", width: "100%", gap: 8 },
  convSnippet: { flex: 1, fontSize: 13 },
  unreadBadge: { minWidth: 20, height: 20, borderRadius: 10, justifyContent: "center", alignItems: "center", paddingHorizontal: 6 },
  unreadText: { fontFamily: "Poppins_700Bold", fontSize: 10, color: "#FFF" },
  pageTagRow: { alignItems: "center", gap: 4, marginTop: 4 },
  pageTag: { fontFamily: "Poppins_500Medium", fontSize: 10 },
  centerLoader: { flex: 1, justifyContent: "center", alignItems: "center", gap: 12 },
  loadingText: { fontFamily: "Poppins_400Regular", fontSize: 14 },
  emptyContainer: { flex: 1, justifyContent: "center", alignItems: "center", gap: 12 },
  emptyText: { fontFamily: "Poppins_500Medium", fontSize: 16 },
  chatHeader: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 12, paddingHorizontal: 16, borderBottomWidth: 1 },
  backBtn: { alignItems: "center", gap: 4 },
  chatHeaderInfo: { flex: 1 },
  chatHeaderName: { fontFamily: "Poppins_600SemiBold", fontSize: 16 },
  chatHeaderPage: { fontFamily: "Poppins_400Regular", fontSize: 11 },
  msgList: { paddingHorizontal: 16, paddingTop: 12 },
  msgRow: { flexDirection: "row", marginBottom: 8 },
  msgBubble: { maxWidth: width * 0.75, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  msgText: { fontFamily: "Poppins_400Regular", fontSize: 14, lineHeight: 20 },
  msgAttachment: { fontFamily: "Poppins_400Regular", fontSize: 12, marginTop: 4 },
  msgTime: { fontFamily: "Poppins_400Regular", fontSize: 10, marginTop: 4, alignSelf: "flex-end" },
  inputBar: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 16, paddingTop: 8, borderTopWidth: 1 },
  textInput: { flex: 1, borderRadius: 20, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10, fontFamily: "Poppins_400Regular", fontSize: 14, maxHeight: 100 },
  sendBtn: { width: 42, height: 42, borderRadius: 21, justifyContent: "center", alignItems: "center" },
  quickLinksSection: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  quickLinksTitle: { fontFamily: "Poppins_500Medium", fontSize: 11, marginBottom: 6 },
  quickLinksRow: { flexWrap: "wrap", gap: 8 },
  quickLinkBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  quickLinkText: { fontFamily: "Poppins_500Medium", fontSize: 11 },
});
