import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  FlatList,
  Dimensions,
  RefreshControl,
  Modal,
  ScrollView,
  TextInput,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t } from "@/constants/translations";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";

const { width } = Dimensions.get("window");
const CARD_WIDTH = (width - 52) / 2;
const STORAGE_KEY = "riva_latest_orders_v2";

interface ProductItem {
  id: string;
  imageUri: string;
  size: string;
  price: number;
  quantity: number;
}

interface FullOrder {
  id: string;
  orderType: string;
  customerName: string;
  customerProvince: string;
  customerArea: string;
  customerPhone1: string;
  customerPhone2: string;
  products: ProductItem[];
  totalCost: number;
  totalItems: number;
  date: string;
}

const ORDER_CATEGORIES = [
  { key: "clothes", icon: "tshirt-crew-outline" as const },
  { key: "accessories", icon: "watch" as const },
  { key: "hijabsHats", icon: "hat-fedora" as const },
  { key: "makeup", icon: "lipstick" as const },
  { key: "shoes", icon: "shoe-heel" as const },
  { key: "lingerie", icon: "hanger" as const },
  { key: "generalOrder", icon: "package-variant-closed" as const },
];

const haptic = () => {
  if (Platform.OS !== "web") {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
};

function AdminOrderCard({
  item,
  index,
  colors,
  language,
  onDelete,
}: {
  item: FullOrder;
  index: number;
  colors: ReturnType<typeof getColors>;
  language: "ar" | "en";
  onDelete: (id: string) => void;
}) {
  const isAr = language === "ar";
  const categoryInfo = ORDER_CATEGORIES.find((c) => c.key === item.orderType);

  return (
    <Animated.View entering={FadeInDown.delay(100 + index * 50).springify()}>
      <View
        style={[
          styles.adminCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            shadowColor: colors.primary,
          },
        ]}
      >
        <View
          style={[
            styles.adminCardHeader,
            { flexDirection: isAr ? "row-reverse" : "row" },
          ]}
        >
          <View
            style={[
              styles.orderTypeBadge,
              { backgroundColor: colors.primaryLight + "30" },
            ]}
          >
            {categoryInfo && (
              <MaterialCommunityIcons
                name={categoryInfo.icon}
                size={16}
                color={colors.primary}
              />
            )}
            <Text
              style={[styles.orderTypeBadgeText, { color: colors.primary }]}
            >
              {t(item.orderType as any, language)}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              haptic();
              onDelete(item.id);
            }}
          >
            <Ionicons name="trash-outline" size={20} color={colors.error} />
          </Pressable>
        </View>

        <View style={styles.adminCardBody}>
          <View
            style={[
              styles.customerRow,
              { flexDirection: isAr ? "row-reverse" : "row" },
            ]}
          >
            <Ionicons
              name="person-outline"
              size={16}
              color={colors.textSecondary}
            />
            <Text
              style={[
                styles.customerText,
                {
                  color: colors.text,
                  textAlign: isAr ? "right" : "left",
                },
              ]}
            >
              {item.customerName}
            </Text>
          </View>
          <View
            style={[
              styles.customerRow,
              { flexDirection: isAr ? "row-reverse" : "row" },
            ]}
          >
            <Ionicons
              name="location-outline"
              size={16}
              color={colors.textSecondary}
            />
            <Text
              style={[
                styles.customerDetailText,
                {
                  color: colors.textSecondary,
                  textAlign: isAr ? "right" : "left",
                },
              ]}
            >
              {item.customerProvince} - {item.customerArea}
            </Text>
          </View>
          <View
            style={[
              styles.customerRow,
              { flexDirection: isAr ? "row-reverse" : "row" },
            ]}
          >
            <Ionicons
              name="call-outline"
              size={16}
              color={colors.textSecondary}
            />
            <Text
              style={[
                styles.customerDetailText,
                { color: colors.textSecondary },
              ]}
            >
              {item.customerPhone1}
              {item.customerPhone2 ? ` / ${item.customerPhone2}` : ""}
            </Text>
          </View>
        </View>

        {item.products.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.productScroll}
            contentContainerStyle={styles.productScrollContent}
          >
            {item.products.map((product) => (
              <View
                key={product.id}
                style={[
                  styles.productCard,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
              >
                <Image
                  source={{ uri: product.imageUri }}
                  style={styles.productImage}
                  contentFit="cover"
                />
                <View style={styles.productInfo}>
                  <Text
                    style={[
                      styles.productInfoText,
                      { color: colors.text },
                    ]}
                  >
                    {t("size", language)}: {product.size}
                  </Text>
                  <Text
                    style={[
                      styles.productInfoText,
                      { color: colors.primary },
                    ]}
                  >
                    ${product.price}
                  </Text>
                  <Text
                    style={[
                      styles.productInfoText,
                      { color: colors.textSecondary },
                    ]}
                  >
                    x{product.quantity}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
        )}

        <View
          style={[
            styles.adminCardFooter,
            {
              borderTopColor: colors.border,
              flexDirection: isAr ? "row-reverse" : "row",
            },
          ]}
        >
          <View style={[styles.totalBox, { backgroundColor: colors.primaryLight + "20" }]}>
            <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
              {t("totalCost", language)}
            </Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>
              ${item.totalCost}
            </Text>
          </View>
          <View style={[styles.totalBox, { backgroundColor: colors.primaryLight + "20" }]}>
            <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
              {t("totalItems", language)}
            </Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>
              {item.totalItems}
            </Text>
          </View>
          <Text style={[styles.dateText, { color: colors.textSecondary }]}>
            {item.date}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

function CustomerOrderCard({
  item,
  index,
  colors,
  language,
}: {
  item: FullOrder;
  index: number;
  colors: ReturnType<typeof getColors>;
  language: "ar" | "en";
}) {
  const categoryInfo = ORDER_CATEGORIES.find((c) => c.key === item.orderType);
  const firstProduct = item.products[0];

  return (
    <Animated.View entering={FadeInDown.delay(100 + index * 50).springify()}>
      <View
        style={[
          styles.customerCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            shadowColor: colors.primary,
          },
        ]}
      >
        {firstProduct && (
          <Image
            source={{ uri: firstProduct.imageUri }}
            style={styles.customerCardImage}
            contentFit="cover"
          />
        )}
        <View style={styles.customerCardInfo}>
          <View
            style={[
              styles.orderTypeBadgeSmall,
              { backgroundColor: colors.primaryLight + "30" },
            ]}
          >
            {categoryInfo && (
              <MaterialCommunityIcons
                name={categoryInfo.icon}
                size={14}
                color={colors.primary}
              />
            )}
            <Text
              style={[styles.orderTypeBadgeSmallText, { color: colors.primary }]}
              numberOfLines={1}
            >
              {t(item.orderType as any, language)}
            </Text>
          </View>
          {firstProduct && (
            <Text
              style={[styles.customerSizeText, { color: colors.text }]}
              numberOfLines={1}
            >
              {t("size", language)}: {firstProduct.size}
            </Text>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

export default function LatestOrdersScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const [orders, setOrders] = useState<FullOrder[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isAdminView, setIsAdminView] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isAr = language === "ar";

  const [formOrderType, setFormOrderType] = useState("clothes");
  const [formCustomerName, setFormCustomerName] = useState("");
  const [formProvince, setFormProvince] = useState("");
  const [formArea, setFormArea] = useState("");
  const [formPhone1, setFormPhone1] = useState("");
  const [formPhone2, setFormPhone2] = useState("");
  const [formProducts, setFormProducts] = useState<ProductItem[]>([]);

  const formTotalCost = formProducts.reduce(
    (sum, p) => sum + p.price * p.quantity,
    0
  );
  const formTotalItems = formProducts.reduce((sum, p) => sum + p.quantity, 0);

  const loadOrders = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        setOrders(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Failed to load orders", e);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadOrders();
    setRefreshing(false);
  };

  const resetForm = () => {
    setFormOrderType("clothes");
    setFormCustomerName("");
    setFormProvince("");
    setFormArea("");
    setFormPhone1("");
    setFormPhone2("");
    setFormProducts([]);
  };

  const openModal = () => {
    haptic();
    resetForm();
    setModalVisible(true);
  };

  const addProduct = async () => {
    haptic();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets[0]) {
      const newProduct: ProductItem = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        imageUri: result.assets[0].uri,
        size: "",
        price: 0,
        quantity: 1,
      };
      setFormProducts((prev) => [...prev, newProduct]);
    }
  };

  const updateProduct = (id: string, field: keyof ProductItem, value: string | number) => {
    setFormProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    );
  };

  const removeProduct = (id: string) => {
    haptic();
    setFormProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const submitOrder = async () => {
    haptic();
    if (!formCustomerName.trim() || !formProvince.trim() || !formArea.trim() || !formPhone1.trim()) {
      Alert.alert(t("fillRequired", language));
      return;
    }

    const totalCost = formProducts.reduce(
      (sum, p) => sum + p.price * p.quantity,
      0
    );
    const totalItems = formProducts.reduce((sum, p) => sum + p.quantity, 0);

    const newOrder: FullOrder = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      orderType: formOrderType,
      customerName: formCustomerName.trim(),
      customerProvince: formProvince.trim(),
      customerArea: formArea.trim(),
      customerPhone1: formPhone1.trim(),
      customerPhone2: formPhone2.trim(),
      products: formProducts,
      totalCost,
      totalItems,
      date: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    };

    const updated = [newOrder, ...orders];
    setOrders(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setModalVisible(false);
    resetForm();
    Alert.alert(t("orderAdded", language));
  };

  const confirmDeleteOrder = (id: string) => {
    setDeleteConfirmId(id);
  };

  const executeDelete = async () => {
    if (!deleteConfirmId) return;
    haptic();
    const updated = orders.filter((o) => o.id !== deleteConfirmId);
    setOrders(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setDeleteConfirmId(null);
  };

  const renderAdminItem = ({
    item,
    index,
  }: {
    item: FullOrder;
    index: number;
  }) => (
    <AdminOrderCard
      item={item}
      index={index}
      colors={colors}
      language={language}
      onDelete={confirmDeleteOrder}
    />
  );

  const renderCustomerItem = ({
    item,
    index,
  }: {
    item: FullOrder;
    index: number;
  }) => (
    <CustomerOrderCard
      item={item}
      index={index}
      colors={colors}
      language={language}
    />
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View
          style={[
            styles.headerRow,
            {
              paddingTop: topInset + 8,
              flexDirection: isAr ? "row-reverse" : "row",
            },
          ]}
        >
          <Pressable
            onPress={() => {
              haptic();
              router.back();
            }}
            style={styles.headerButton}
          >
            <Ionicons
              name={isAr ? "arrow-forward" : "arrow-back"}
              size={24}
              color={colors.textLight}
            />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.textLight }]}>
            {t("latestOrders", language)}
          </Text>
          <Pressable
            onPress={() => {
              haptic();
              setIsAdminView(!isAdminView);
            }}
            style={styles.headerButton}
          >
            <Ionicons
              name={isAdminView ? "eye-outline" : "shield-outline"}
              size={24}
              color={colors.textLight}
            />
          </Pressable>
        </View>
      </LinearGradient>

      {isAdminView && (
        <Pressable
          onPress={openModal}
          style={[styles.addOrderButton, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add-circle-outline" size={20} color={colors.textLight} />
          <Text style={[styles.addOrderButtonText, { color: colors.textLight }]}>
            {t("addNewOrder", language)}
          </Text>
        </Pressable>
      )}

      {isAdminView ? (
        <FlatList
          data={orders}
          renderItem={renderAdminItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: bottomInset + 20 },
          ]}
          scrollEnabled={orders.length > 0}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="inbox-outline"
                size={64}
                color={colors.primaryLight}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {t("noItems", language)}
              </Text>
              <Text
                style={[styles.emptyText, { color: colors.textSecondary }]}
              >
                {t("addFirstItem", language)}
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={orders}
          renderItem={renderCustomerItem}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: bottomInset + 20 },
          ]}
          columnWrapperStyle={styles.row}
          scrollEnabled={orders.length > 0}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="inbox-outline"
                size={64}
                color={colors.primaryLight}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {t("noItems", language)}
              </Text>
              <Text
                style={[styles.emptyText, { color: colors.textSecondary }]}
              >
                {t("addFirstItem", language)}
              </Text>
            </View>
          }
        />
      )}

      <Modal
        visible={deleteConfirmId !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteConfirmId(null)}
      >
        <View style={styles.deleteOverlay}>
          <View
            style={[
              styles.deleteDialog,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text
              style={[
                styles.deleteDialogTitle,
                { color: colors.text, textAlign: isAr ? "right" : "left" },
              ]}
            >
              {t("deleteOrder", language)}
            </Text>
            <Text
              style={[
                styles.deleteDialogMessage,
                {
                  color: colors.textSecondary,
                  textAlign: isAr ? "right" : "left",
                },
              ]}
            >
              {t("confirmDelete", language)}
            </Text>
            <View
              style={[
                styles.deleteDialogActions,
                { flexDirection: isAr ? "row-reverse" : "row" },
              ]}
            >
              <Pressable
                onPress={() => {
                  haptic();
                  setDeleteConfirmId(null);
                }}
                style={[
                  styles.deleteDialogButton,
                  { backgroundColor: colors.border },
                ]}
              >
                <Text
                  style={[styles.deleteDialogButtonText, { color: colors.text }]}
                >
                  {t("cancel", language)}
                </Text>
              </Pressable>
              <Pressable
                onPress={executeDelete}
                style={[
                  styles.deleteDialogButton,
                  { backgroundColor: colors.error },
                ]}
              >
                <Text
                  style={[
                    styles.deleteDialogButtonText,
                    { color: colors.textLight },
                  ]}
                >
                  {t("delete", language)}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            style={styles.modalHeader}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View
              style={[
                styles.modalHeaderRow,
                {
                  paddingTop: topInset + 8,
                  flexDirection: isAr ? "row-reverse" : "row",
                },
              ]}
            >
              <Pressable
                onPress={() => {
                  haptic();
                  setModalVisible(false);
                }}
                style={styles.headerButton}
              >
                <Ionicons name="close" size={24} color={colors.textLight} />
              </Pressable>
              <Text style={[styles.headerTitle, { color: colors.textLight }]}>
                {t("addNewOrder", language)}
              </Text>
              <View style={{ width: 40 }} />
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={[
              styles.formContent,
              { paddingBottom: bottomInset + 40 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <Text
              style={[
                styles.formLabel,
                { color: colors.text, textAlign: isAr ? "right" : "left" },
              ]}
            >
              {t("orderType", language)}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryContainer}
            >
              {ORDER_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat.key}
                  onPress={() => {
                    haptic();
                    setFormOrderType(cat.key);
                  }}
                  style={[
                    styles.categoryPill,
                    {
                      backgroundColor:
                        formOrderType === cat.key
                          ? colors.primary
                          : colors.card,
                      borderColor:
                        formOrderType === cat.key
                          ? colors.primary
                          : colors.border,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={cat.icon}
                    size={18}
                    color={
                      formOrderType === cat.key
                        ? colors.textLight
                        : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.categoryPillText,
                      {
                        color:
                          formOrderType === cat.key
                            ? colors.textLight
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    {t(cat.key as any, language)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text
              style={[
                styles.formLabel,
                { color: colors.text, textAlign: isAr ? "right" : "left" },
              ]}
            >
              {t("customerNameLabel", language)}
            </Text>
            <TextInput
              style={[
                styles.formInput,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                  textAlign: isAr ? "right" : "left",
                },
              ]}
              value={formCustomerName}
              onChangeText={setFormCustomerName}
              placeholderTextColor={colors.textSecondary}
            />

            <Text
              style={[
                styles.formLabel,
                { color: colors.text, textAlign: isAr ? "right" : "left" },
              ]}
            >
              {t("customerProvince", language)}
            </Text>
            <TextInput
              style={[
                styles.formInput,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                  textAlign: isAr ? "right" : "left",
                },
              ]}
              value={formProvince}
              onChangeText={setFormProvince}
              placeholderTextColor={colors.textSecondary}
            />

            <Text
              style={[
                styles.formLabel,
                { color: colors.text, textAlign: isAr ? "right" : "left" },
              ]}
            >
              {t("customerArea", language)}
            </Text>
            <TextInput
              style={[
                styles.formInput,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                  textAlign: isAr ? "right" : "left",
                },
              ]}
              value={formArea}
              onChangeText={setFormArea}
              placeholderTextColor={colors.textSecondary}
            />

            <Text
              style={[
                styles.formLabel,
                { color: colors.text, textAlign: isAr ? "right" : "left" },
              ]}
            >
              {t("customerPhone1", language)}
            </Text>
            <TextInput
              style={[
                styles.formInput,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                  textAlign: isAr ? "right" : "left",
                },
              ]}
              value={formPhone1}
              onChangeText={setFormPhone1}
              keyboardType="numeric"
              placeholderTextColor={colors.textSecondary}
            />

            <Text
              style={[
                styles.formLabel,
                { color: colors.text, textAlign: isAr ? "right" : "left" },
              ]}
            >
              {t("customerPhone2", language)}
            </Text>
            <TextInput
              style={[
                styles.formInput,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                  textAlign: isAr ? "right" : "left",
                },
              ]}
              value={formPhone2}
              onChangeText={setFormPhone2}
              keyboardType="numeric"
              placeholderTextColor={colors.textSecondary}
            />

            <Text
              style={[
                styles.formLabel,
                { color: colors.text, textAlign: isAr ? "right" : "left" },
              ]}
            >
              {t("productImages", language)}
            </Text>

            {formProducts.map((product, idx) => (
              <View
                key={product.id}
                style={[
                  styles.formProductCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.formProductTop,
                    { flexDirection: isAr ? "row-reverse" : "row" },
                  ]}
                >
                  <Image
                    source={{ uri: product.imageUri }}
                    style={styles.formProductImage}
                    contentFit="cover"
                  />
                  <View style={styles.formProductFields}>
                    <View style={styles.formProductFieldRow}>
                      <Text
                        style={[
                          styles.formProductFieldLabel,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {t("size", language)}
                      </Text>
                      <TextInput
                        style={[
                          styles.formProductFieldInput,
                          {
                            backgroundColor: colors.background,
                            borderColor: colors.border,
                            color: colors.text,
                            textAlign: isAr ? "right" : "left",
                          },
                        ]}
                        value={product.size}
                        onChangeText={(v) => updateProduct(product.id, "size", v)}
                        placeholderTextColor={colors.textSecondary}
                      />
                    </View>
                    <View style={styles.formProductFieldRow}>
                      <Text
                        style={[
                          styles.formProductFieldLabel,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {t("price", language)}
                      </Text>
                      <TextInput
                        style={[
                          styles.formProductFieldInput,
                          {
                            backgroundColor: colors.background,
                            borderColor: colors.border,
                            color: colors.text,
                            textAlign: isAr ? "right" : "left",
                          },
                        ]}
                        value={product.price > 0 ? product.price.toString() : ""}
                        onChangeText={(v) =>
                          updateProduct(
                            product.id,
                            "price",
                            parseFloat(v) || 0
                          )
                        }
                        keyboardType="numeric"
                        placeholderTextColor={colors.textSecondary}
                      />
                    </View>
                    <View style={styles.formProductFieldRow}>
                      <Text
                        style={[
                          styles.formProductFieldLabel,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {t("quantity", language)}
                      </Text>
                      <TextInput
                        style={[
                          styles.formProductFieldInput,
                          {
                            backgroundColor: colors.background,
                            borderColor: colors.border,
                            color: colors.text,
                            textAlign: isAr ? "right" : "left",
                          },
                        ]}
                        value={
                          product.quantity > 0
                            ? product.quantity.toString()
                            : ""
                        }
                        onChangeText={(v) =>
                          updateProduct(
                            product.id,
                            "quantity",
                            parseInt(v) || 0
                          )
                        }
                        keyboardType="numeric"
                        placeholderTextColor={colors.textSecondary}
                      />
                    </View>
                  </View>
                  <Pressable
                    onPress={() => removeProduct(product.id)}
                    style={styles.removeProductButton}
                  >
                    <Ionicons name="close-circle" size={24} color={colors.error} />
                  </Pressable>
                </View>
              </View>
            ))}

            <Pressable
              onPress={addProduct}
              style={[
                styles.addProductButton,
                { borderColor: colors.primary, backgroundColor: colors.primaryLight + "15" },
              ]}
            >
              <Ionicons name="add" size={20} color={colors.primary} />
              <Text
                style={[styles.addProductButtonText, { color: colors.primary }]}
              >
                {t("addProduct", language)}
              </Text>
            </Pressable>

            <View
              style={[
                styles.totalsContainer,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  flexDirection: isAr ? "row-reverse" : "row",
                },
              ]}
            >
              <View style={styles.totalItem}>
                <Text
                  style={[styles.totalItemLabel, { color: colors.textSecondary }]}
                >
                  {t("totalCost", language)}
                </Text>
                <Text
                  style={[styles.totalItemValue, { color: colors.primary }]}
                >
                  ${formTotalCost}
                </Text>
              </View>
              <View
                style={[styles.totalDivider, { backgroundColor: colors.border }]}
              />
              <View style={styles.totalItem}>
                <Text
                  style={[styles.totalItemLabel, { color: colors.textSecondary }]}
                >
                  {t("totalItems", language)}
                </Text>
                <Text
                  style={[styles.totalItemValue, { color: colors.primary }]}
                >
                  {formTotalItems}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={submitOrder}
              style={[styles.submitButton, { backgroundColor: colors.primary }]}
            >
              <Text
                style={[styles.submitButtonText, { color: colors.textLight }]}
              >
                {t("addNewOrder", language)}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerRow: {
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Poppins_600SemiBold",
  },
  addOrderButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 16,
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  addOrderButtonText: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  listContent: {
    padding: 16,
  },
  row: {
    gap: 12,
    marginBottom: 12,
  },
  adminCard: {
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 16,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  adminCardHeader: {
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    paddingBottom: 8,
  },
  orderTypeBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  orderTypeBadgeText: {
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
  },
  adminCardBody: {
    paddingHorizontal: 14,
    gap: 6,
  },
  customerRow: {
    alignItems: "center",
    gap: 8,
  },
  customerText: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
    flex: 1,
  },
  customerDetailText: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    flex: 1,
  },
  productScroll: {
    marginTop: 10,
  },
  productScrollContent: {
    paddingHorizontal: 14,
    gap: 10,
  },
  productCard: {
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    width: 120,
  },
  productImage: {
    width: 120,
    height: 120,
  },
  productInfo: {
    padding: 8,
    gap: 2,
  },
  productInfoText: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
  },
  adminCardFooter: {
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    marginTop: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  totalBox: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: "center",
  },
  totalLabel: {
    fontSize: 10,
    fontFamily: "Poppins_400Regular",
  },
  totalValue: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
  },
  dateText: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
  },
  customerCard: {
    width: CARD_WIDTH,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  customerCardImage: {
    width: "100%",
    height: CARD_WIDTH,
  },
  customerCardInfo: {
    padding: 10,
    gap: 6,
  },
  orderTypeBadgeSmall: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
    alignSelf: "flex-start",
  },
  orderTypeBadgeSmallText: {
    fontSize: 11,
    fontFamily: "Poppins_500Medium",
  },
  customerSizeText: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: "Poppins_600SemiBold",
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 22,
  },
  deleteOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
  },
  deleteDialog: {
    width: "100%",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
  },
  deleteDialogTitle: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    marginBottom: 8,
  },
  deleteDialogMessage: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    marginBottom: 20,
    lineHeight: 22,
  },
  deleteDialogActions: {
    gap: 12,
  },
  deleteDialogButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  deleteDialogButtonText: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingBottom: 16,
  },
  modalHeaderRow: {
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  formScroll: {
    flex: 1,
  },
  formContent: {
    padding: 16,
    gap: 4,
  },
  formLabel: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
    marginTop: 12,
    marginBottom: 6,
  },
  formInput: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: "Poppins_400Regular",
  },
  categoryContainer: {
    gap: 8,
    paddingVertical: 4,
  },
  categoryPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    gap: 6,
  },
  categoryPillText: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
  },
  formProductCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    marginBottom: 10,
  },
  formProductTop: {
    gap: 10,
  },
  formProductImage: {
    width: 80,
    height: 80,
    borderRadius: 10,
  },
  formProductFields: {
    flex: 1,
    gap: 6,
  },
  formProductFieldRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  formProductFieldLabel: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
    width: 50,
  },
  formProductFieldInput: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
  },
  removeProductButton: {
    position: "absolute",
    top: 0,
    right: 0,
  },
  addProductButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    gap: 8,
    marginTop: 8,
  },
  addProductButtonText: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
  },
  totalsContainer: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginTop: 16,
    justifyContent: "space-around",
  },
  totalItem: {
    alignItems: "center",
    gap: 4,
  },
  totalItemLabel: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
  },
  totalItemValue: {
    fontSize: 22,
    fontFamily: "Poppins_700Bold",
  },
  totalDivider: {
    width: 1,
    height: 40,
  },
  submitButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
  },
  submitButtonText: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
  },
});
