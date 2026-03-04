import React, { useState, useEffect, useCallback, useRef } from "react";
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
  Share,
  Linking,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t } from "@/constants/translations";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useStories, StoryCategory } from "@/contexts/StoryContext";

const headerLoginBg = require("@/assets/images/header-login.jpg");
const headerStaffBg = require("@/assets/images/header-staff.jpg");
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import * as MediaLibrary from "expo-media-library";
import * as Crypto from "expo-crypto";
import { sanitizeInput, validatePhoneNumber, validatePrice } from "@/utils/hash";

const { width } = Dimensions.get("window");
const CARD_WIDTH = (width - 52) / 2;
const STORAGE_KEY = "riva_latest_orders_v2";
const STAFF_STORAGE_KEY = "riva_staff_members";
const LOGGED_IN_KEY = "riva_logged_in_user";
const ORDER_SEQ_KEY = "riva_order_sequence";

const SIZE_OPTIONS = ["بدون", "XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "4XL", "5XL", "28", "30", "32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "غير ذلك"];

const IRAQ_PROVINCES = ["بغداد", "بصرة", "سليمانية", "اربيل", "دهوك", "ديالى", "صلاح الدين", "انبار", "موصل", "واسط", "ذي قار", "ديوانية", "بابل", "كركوك", "كربلاء", "نجف", "ميسان", "المثنى"];

const PLATFORM_OPTIONS = [
  { key: "instagram", icon: "logo-instagram" as const, label: "instagram" },
  { key: "facebook", icon: "logo-facebook" as const, label: "facebook" },
  { key: "whatsapp", icon: "logo-whatsapp" as const, label: "whatsapp" },
  { key: "tiktok", icon: "logo-tiktok" as const, label: "tiktok" },
];

const hashPassword = async (password: string): Promise<string> => {
  return await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    password + "riva_salt_2024"
  );
};

interface StaffMember {
  id: string;
  username: string;
  password: string;
  isAdmin: boolean;
  assignedPageId?: string;
}

interface ProductItem {
  id: string;
  imageUri: string;
  size: string;
  customSize?: string;
  price: number;
  quantity: number;
}

interface FullOrder {
  id: string;
  orderNumber: number;
  orderType: string;
  customerName: string;
  customerProvince: string;
  customerArea: string;
  nearestPoint?: string;
  customerPhone1: string;
  customerPhone2: string;
  products: ProductItem[];
  totalCost: number;
  totalItems: number;
  deliveryFee: number;
  discount?: number;
  accountPlatform?: string;
  accountScreenshot?: string;
  date: string;
  estimatedDeliveryMin?: string;
  estimatedDeliveryMax?: string;
  trackingNumber?: string;
  status?: "pending" | "received" | "cancelled";
  receivedItemCount?: number;
  isReplacement?: boolean;
  replacedItemCount?: number;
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

const TRACKING_TOTAL_STEPS = 10;
const TRACKING_STEP_ICONS = [
  "checkmark-circle", "cube-outline", "car-outline", "airplane-outline", "send-outline",
  "navigate-outline", "location-outline", "time-outline", "layers-outline", "car-outline",
];
const TRACKING_STEP_KEYS = [
  "step1", "step2", "step3", "step4", "step5", "step6", "step7", "step8", "step9", "step10",
];
const TRACKED_ORDERS_KEY = "riva_tracked_orders";

interface TrackedOrder {
  id: string;
  trackingNumber: string;
  statusStep: number;
  stepDates: string[];
  createdAt: string;
}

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
  onEdit,
  onImagePress,
  onAddTracking,
  onSaveImages,
  onChangeStatus,
  onReplaceItems,
  onActionsMenu,
}: {
  item: FullOrder;
  index: number;
  colors: ReturnType<typeof getColors>;
  language: "ar" | "en";
  onDelete: (id: string) => void;
  onEdit: (item: FullOrder) => void;
  onImagePress: (uri: string) => void;
  onAddTracking: (id: string) => void;
  onSaveImages: (item: FullOrder) => void;
  onChangeStatus: (item: FullOrder) => void;
  onReplaceItems: (item: FullOrder) => void;
  onActionsMenu: (item: FullOrder) => void;
}) {
  const isAr = language === "ar";
  const categoryInfo = ORDER_CATEGORIES.find((c) => c.key === item.orderType);

  const copyText = (text: string) => {
    haptic();
    Share.share({ message: text });
  };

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
          <View style={{ flexDirection: isAr ? "row-reverse" : "row", gap: 8, alignItems: "center" }}>
            <Text style={[styles.orderNumberBadge, { color: colors.primary }]}>
              #{String(item.orderNumber || 0).padStart(3, "0")}
            </Text>
            {item.isReplacement && (
              <View style={{ flexDirection: "row-reverse", alignItems: "center", backgroundColor: colors.warning + "20", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, gap: 4 }}>
                <Ionicons name="swap-horizontal" size={12} color={colors.warning} />
                <Text style={{ fontSize: 10, fontFamily: "Poppins_600SemiBold", color: colors.warning }}>
                  {t("replacementOrder", language)} ({item.replacedItemCount} {t("replacedItems", language)})
                </Text>
              </View>
            )}
            <Pressable
              onPress={() => {
                haptic();
                onEdit(item);
              }}
            >
              <Ionicons name="create-outline" size={20} color={colors.info} />
            </Pressable>
            <Pressable
              onPress={() => {
                haptic();
                onDelete(item.id);
              }}
            >
              <Ionicons name="trash-outline" size={20} color={colors.error} />
            </Pressable>
          </View>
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
            <Pressable onPress={() => copyText(item.customerName)} style={styles.copyIcon}>
              <Ionicons name="copy-outline" size={14} color={colors.textSecondary} />
            </Pressable>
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
          {item.nearestPoint ? (
            <View
              style={[
                styles.customerRow,
                { flexDirection: isAr ? "row-reverse" : "row" },
              ]}
            >
              <Ionicons
                name="navigate-outline"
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
                {t("nearestPoint", language)}: {item.nearestPoint}
              </Text>
              <Pressable onPress={() => copyText(item.nearestPoint!)} style={styles.copyIcon}>
                <Ionicons name="copy-outline" size={14} color={colors.textSecondary} />
              </Pressable>
            </View>
          ) : null}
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
            </Text>
            <Pressable onPress={() => copyText(item.customerPhone1)} style={styles.copyIcon}>
              <Ionicons name="copy-outline" size={14} color={colors.textSecondary} />
            </Pressable>
            <Pressable onPress={() => Linking.openURL(`tel:${item.customerPhone1}`)} style={styles.copyIcon}>
              <Ionicons name="call" size={14} color="#34D399" />
            </Pressable>
            <Pressable onPress={() => Linking.openURL(`https://wa.me/${item.customerPhone1.replace(/[^0-9]/g, "")}`)} style={styles.copyIcon}>
              <Ionicons name="logo-whatsapp" size={14} color="#25D366" />
            </Pressable>
          </View>
          {item.customerPhone2 ? (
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
                {item.customerPhone2}
              </Text>
              <Pressable onPress={() => copyText(item.customerPhone2)} style={styles.copyIcon}>
                <Ionicons name="copy-outline" size={14} color={colors.textSecondary} />
              </Pressable>
              <Pressable onPress={() => Linking.openURL(`tel:${item.customerPhone2}`)} style={styles.copyIcon}>
                <Ionicons name="call" size={14} color="#34D399" />
              </Pressable>
              <Pressable onPress={() => Linking.openURL(`https://wa.me/${item.customerPhone2.replace(/[^0-9]/g, "")}`)} style={styles.copyIcon}>
                <Ionicons name="logo-whatsapp" size={14} color="#25D366" />
              </Pressable>
            </View>
          ) : null}
        </View>

        {(item.estimatedDeliveryMin && item.estimatedDeliveryMax) ? (
          <View style={[styles.deliveryDateBox, { backgroundColor: colors.info + "12", borderColor: colors.info + "30" }]}>
            <View style={[styles.deliveryDateRow, { flexDirection: "row-reverse", flexWrap: "nowrap" }]}>
              <Ionicons name="calendar-outline" size={16} color={colors.info} />
              <Text style={{ color: colors.info, fontSize: 12, fontFamily: "Poppins_600SemiBold", flexShrink: 1, textAlign: "right" }} numberOfLines={1}>
                {t("estimatedDelivery", language)}
              </Text>
              <Text style={{ color: colors.info, fontSize: 12, fontFamily: "Poppins_700Bold", textAlign: "right" }} numberOfLines={1}>
                {isAr ? "من" : "from"} {item.estimatedDeliveryMin} {isAr ? "الى" : "to"} {item.estimatedDeliveryMax}
              </Text>
            </View>
            <View style={[styles.autoNoteInline, { borderTopColor: colors.warning + "25", flexDirection: "row-reverse" }]}>
              <Ionicons name="information-circle-outline" size={15} color={colors.warning} />
              <Text style={[styles.autoNoteInlineText, { color: colors.warning, textAlign: "right" }]}>
                {t("autoNote", language)}
              </Text>
            </View>
          </View>
        ) : (
          <View style={[styles.autoNoteBox, { backgroundColor: colors.warning + "10", borderColor: colors.warning + "30", flexDirection: "row-reverse" }]}>
            <Ionicons name="information-circle-outline" size={16} color={colors.warning} />
            <Text style={[styles.autoNoteText, { color: colors.warning, textAlign: "right" }]}>
              {t("autoNote", language)}
            </Text>
          </View>
        )}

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
                <Pressable onPress={() => onImagePress(product.imageUri)}>
                  <Image
                    source={{ uri: product.imageUri }}
                    style={styles.productImage}
                    contentFit="cover"
                  />
                </Pressable>
                <View style={styles.productInfo}>
                  <Text
                    style={[
                      styles.productInfoText,
                      { color: colors.text },
                    ]}
                  >
                    {t("size", language)}: {product.size === "غير ذلك" ? product.customSize || product.size : product.size}
                  </Text>
                  <Text
                    style={[
                      styles.productInfoText,
                      { color: colors.primary },
                    ]}
                  >
                    {product.price}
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
              {item.totalCost}
            </Text>
          </View>
          <View style={[styles.totalBox, { backgroundColor: colors.primaryLight + "20" }]}>
            <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
              {t("deliveryFee", language)}
            </Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>
              {item.deliveryFee || 0}
            </Text>
          </View>
          {(item.discount && item.discount > 0) ? (
            <View style={[styles.totalBox, { backgroundColor: "#F472B6" + "15" }]}>
              <Text style={[styles.totalLabel, { color: "#F472B6" }]}>
                {t("discount", language)}
              </Text>
              <Text style={[styles.totalValue, { color: "#F472B6" }]}>
                -{item.discount}
              </Text>
            </View>
          ) : null}
          <View style={[styles.totalBox, { backgroundColor: colors.primaryLight + "20" }]}>
            <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
              {t("totalItems", language)}
            </Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>
              {item.totalItems}
            </Text>
          </View>
        </View>

        <View style={[styles.pinDateBox, { backgroundColor: colors.primaryLight + "10", borderColor: colors.border, flexDirection: "row-reverse" }]}>
          <Ionicons name="pin-outline" size={18} color={colors.primary} />
          <Text style={[styles.pinDateLabel, { color: colors.textSecondary, fontSize: 16, textAlign: "right" }]}>{t("pinDate", language)}</Text>
          <Text style={[styles.pinDateValue, { color: colors.primary }]}>{item.date}</Text>
        </View>

        {item.trackingNumber ? (
          <View style={[styles.trackingBadge, { backgroundColor: colors.success + "15", borderColor: colors.success + "30", marginHorizontal: 14, marginBottom: 8 }]}>
            <Ionicons name="barcode-outline" size={14} color={colors.success} />
            <Text style={[styles.trackingBadgeText, { color: colors.success }]}>{item.trackingNumber}</Text>
          </View>
        ) : null}

        {(!item.status || item.status === "pending") ? (
          <View style={styles.orderActionButtons}>
            <Pressable
              onPress={() => { haptic(); onActionsMenu(item); }}
              style={[styles.mainActionBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
            >
              <Ionicons name="apps-outline" size={18} color={colors.textLight} />
              <Text style={[styles.mainActionBtnText, { color: colors.textLight }]}>{t("actionsMenu", language)}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.statusBadge, { backgroundColor: item.status === "received" ? colors.success + "15" : colors.error + "15", marginHorizontal: 14, marginBottom: 14 }]}>
            <Ionicons name={item.status === "received" ? "checkmark-circle" : "close-circle"} size={16} color={item.status === "received" ? colors.success : colors.error} />
            <Text style={[styles.statusBadgeText, { color: item.status === "received" ? colors.success : colors.error }]}>
              {item.status === "received" ? t("orderReceived", language) : t("orderCancelled", language)}
            </Text>
          </View>
        )}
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
  const [modalVisible, setModalVisible] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isAr = language === "ar";

  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [currentUser, setCurrentUser] = useState<StaffMember | null>(null);
  const [staffLoading, setStaffLoading] = useState(true);
  const [loginField, setLoginField] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isFirstTime, setIsFirstTime] = useState(false);
  const [setupUsername, setSetupUsername] = useState("");
  const [setupPassword, setSetupPassword] = useState("");
  const [staffModalVisible, setStaffModalVisible] = useState(false);
  const [addStaffMode, setAddStaffMode] = useState(false);
  const [newStaffUsername, setNewStaffUsername] = useState("");
  const [newStaffPassword, setNewStaffPassword] = useState("");
  const [saleModalVisible, setSaleModalVisible] = useState(false);
  const [saleImageUri, setSaleImageUri] = useState("");
  const [saleType, setSaleType] = useState("clothes");
  const [saleSize, setSaleSize] = useState("");
  const [saleCustomSize, setSaleCustomSize] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [existingSales, setExistingSales] = useState<{ id: string; imageUri: string; title: string; price: string; size?: string; quantity?: number; category?: string }[]>([]);
  const [saleCategoryFilter, setSaleCategoryFilter] = useState("all");
  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);
  const [editSalePrice, setEditSalePrice] = useState("");
  const [editSaleSize, setEditSaleSize] = useState("");
  const [editSaleCustomSize, setEditSaleCustomSize] = useState("");
  const [editSaleQuantity, setEditSaleQuantity] = useState(1);
  const [storyModalVisible, setStoryModalVisible] = useState(false);
  const [storyImageUri, setStoryImageUri] = useState("");
  const [storyCategory, setStoryCategory] = useState<StoryCategory>("womens_clothing");
  const { addStory: addStoryFn } = useStories();

  const [showWelcome, setShowWelcome] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [ordersPageVisible, setOrdersPageVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [zoomImageUri, setZoomImageUri] = useState<string | null>(null);
  const [trackingModalVisible, setTrackingModalVisible] = useState(false);
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [trackingInput, setTrackingInput] = useState("");
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [statusOrder, setStatusOrder] = useState<FullOrder | null>(null);
  const [receivedConfirmVisible, setReceivedConfirmVisible] = useState(false);
  const [receivedOrder, setReceivedOrder] = useState<FullOrder | null>(null);
  const [accountingModalVisible, setAccountingModalVisible] = useState(false);
  const [accountingCategoryDetail, setAccountingCategoryDetail] = useState<string | null>(null);
  const [accountingDetailStatus, setAccountingDetailStatus] = useState<"received" | "cancelled">("received");
  const [actionsMenuVisible, setActionsMenuVisible] = useState(false);
  const [actionsMenuOrder, setActionsMenuOrder] = useState<FullOrder | null>(null);
  const [invoiceCaptureOrder, setInvoiceCaptureOrder] = useState<FullOrder | null>(null);
  const invoiceRef = useRef<View>(null);
  const [replaceModalVisible, setReplaceModalVisible] = useState(false);
  const [replaceOrder, setReplaceOrder] = useState<FullOrder | null>(null);
  const [selectedReplaceItems, setSelectedReplaceItems] = useState<string[]>([]);
  const [newReplaceProducts, setNewReplaceProducts] = useState<ProductItem[]>([]);
  const [replaceDeliveryFee, setReplaceDeliveryFee] = useState(5000);
  const [replaceDiscount, setReplaceDiscount] = useState(0);
  const [receivedItemCount, setReceivedItemCount] = useState(0);
  const [cancelDirectSaleVisible, setCancelDirectSaleVisible] = useState(false);
  const [cancellingOrder, setCancellingOrder] = useState<FullOrder | null>(null);
  const [shipmentModalVisible, setShipmentModalVisible] = useState(false);
  const [selectedShipment, setSelectedShipment] = useState<string | null>(null);
  const [shipmentTrackingList, setShipmentTrackingList] = useState<TrackedOrder[]>([]);
  const [shipmentAddMode, setShipmentAddMode] = useState(false);
  const [shipmentTrackingInput, setShipmentTrackingInput] = useState("");
  const [shipmentSelectedStep, setShipmentSelectedStep] = useState(0);
  const [shipmentEditingId, setShipmentEditingId] = useState<string | null>(null);
  const [whatsappTemplateVisible, setWhatsappTemplateVisible] = useState(false);
  const [whatsappTemplateOrder, setWhatsappTemplateOrder] = useState<FullOrder | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  const [inboxModalVisible, setInboxModalVisible] = useState(false);
  const [inboxConversations, setInboxConversations] = useState<any[]>([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxSelectedPage, setInboxSelectedPage] = useState<string | null>(null);
  const [inboxSelectedConv, setInboxSelectedConv] = useState<any | null>(null);
  const [inboxMessages, setInboxMessages] = useState<any[]>([]);
  const [inboxMsgLoading, setInboxMsgLoading] = useState(false);
  const [inboxReplyText, setInboxReplyText] = useState("");
  const [inboxSending, setInboxSending] = useState(false);
  const [inboxTotalUnread, setInboxTotalUnread] = useState(0);
  const [inboxOrderMode, setInboxOrderMode] = useState(false);
  const [inboxSelectedImages, setInboxSelectedImages] = useState<string[]>([]);
  const [inboxOrderStep, setInboxOrderStep] = useState(0);
  const [inboxOrderData, setInboxOrderData] = useState<{
    customerName: string;
    customerProvince: string;
    customerArea: string;
    nearestPoint: string;
    customerPhone1: string;
    customerPhone2: string;
    orderType: string;
    deliveryFee: number;
    discount: number;
  }>({
    customerName: "",
    customerProvince: "",
    customerArea: "",
    nearestPoint: "",
    customerPhone1: "",
    customerPhone2: "",
    orderType: "clothes",
    deliveryFee: 5000,
    discount: 0,
  });
  const [inboxOrderInput, setInboxOrderInput] = useState("");
  const [assignPageStaffId, setAssignPageStaffId] = useState<string | null>(null);

  const filteredOrders = orders.filter(o => {
    const q = searchQuery.toLowerCase();
    return !q || o.customerName.toLowerCase().includes(q) || o.customerProvince.toLowerCase().includes(q) || o.customerArea.toLowerCase().includes(q) || o.customerPhone1.includes(q) || String(o.orderNumber).includes(q);
  });

  const checkAndShowWelcome = useCallback(async (userId: string) => {
    try {
      const key = `riva_welcome_shown_${userId}`;
      const stored = await AsyncStorage.getItem(key);
      if (!stored || Date.now() - parseInt(stored) > 24 * 60 * 60 * 1000) {
        setShowWelcome(true);
        await AsyncStorage.setItem(key, Date.now().toString());
      }
    } catch {}
  }, []);

  const loadStaff = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STAFF_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as StaffMember[];
        setStaffMembers(parsed);
        if (parsed.length === 0) {
          setIsFirstTime(true);
        } else {
          const savedUserId = await AsyncStorage.getItem(LOGGED_IN_KEY);
          if (savedUserId) {
            const user = parsed.find((s) => s.id === savedUserId);
            if (user) {
              setCurrentUser(user);
              checkAndShowWelcome(user.id);
            }
          }
        }
      } else {
        setIsFirstTime(true);
      }
    } catch (e) {
      setIsFirstTime(true);
    }
    setStaffLoading(false);
  }, [checkAndShowWelcome]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  useEffect(() => {
    const loadSyncTime = async () => {
      try {
        const saved = await AsyncStorage.getItem("riva_last_sync");
        if (saved) setLastSyncTime(saved);
      } catch {}
    };
    loadSyncTime();

    const checkConnection = async () => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        await fetch(`${getApiBase()}/api/health`, { signal: controller.signal });
        clearTimeout(timeout);
        setIsOnline(true);
      } catch {
        setIsOnline(false);
      }
    };
    checkConnection();
    const interval = setInterval(checkConnection, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleCreateAdmin = async () => {
    haptic();
    if (!setupUsername.trim() || !setupPassword.trim()) {
      setLoginError(t("fillRequired", language));
      return;
    }
    if (setupPassword.trim().length < 4) {
      setLoginError(language === "ar" ? "كلمة المرور يجب ان تكون 4 حروف على الأقل" : "Password must be at least 4 characters");
      return;
    }
    const hashedPwd = await hashPassword(setupPassword);
    const admin: StaffMember = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      username: sanitizeInput(setupUsername.trim()),
      password: hashedPwd,
      isAdmin: true,
    };
    const updated = [admin];
    await saveStaffAndSync(updated);
    await AsyncStorage.setItem(LOGGED_IN_KEY, admin.id);
    setCurrentUser(admin);
    setIsFirstTime(false);
    setLoginError("");
    checkAndShowWelcome(admin.id);
  };

  const handleLogin = async () => {
    haptic();
    const field = loginField.trim().toLowerCase();
    const hashedPwd = await hashPassword(loginPassword);
    const found = staffMembers.find(
      (s) =>
        s.username.toLowerCase() === field &&
        (s.password === hashedPwd || s.password === loginPassword)
    );
    if (found) {
      if (found.password === loginPassword) {
        const updatedStaff = staffMembers.map(s =>
          s.id === found.id ? { ...s, password: hashedPwd } : s
        );
        await saveStaffAndSync(updatedStaff);
      }
      setCurrentUser(found);
      await AsyncStorage.setItem(LOGGED_IN_KEY, found.id);
      setLoginError("");
      setLoginField("");
      setLoginPassword("");
      checkAndShowWelcome(found.id);
    } else {
      setLoginError(t("invalidCredentials", language));
    }
  };

  const handleLogout = async () => {
    haptic();
    await AsyncStorage.removeItem(LOGGED_IN_KEY);
    setCurrentUser(null);
    setLoginField("");
    setLoginPassword("");
    setLoginError("");
  };

  const handleAddStaff = async () => {
    haptic();
    if (!newStaffUsername.trim() || !newStaffPassword.trim()) {
      Alert.alert(t("fillRequired", language));
      return;
    }
    if (newStaffPassword.trim().length < 4) {
      Alert.alert(language === "ar" ? "كلمة المرور يجب ان تكون 4 حروف على الأقل" : "Password must be at least 4 characters");
      return;
    }
    const exists = staffMembers.find(
      (s) => s.username.toLowerCase() === newStaffUsername.trim().toLowerCase()
    );
    if (exists) {
      Alert.alert(t("staffExists", language));
      return;
    }
    const hashedPwd = await hashPassword(newStaffPassword);
    const newStaff: StaffMember = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      username: sanitizeInput(newStaffUsername.trim()),
      password: hashedPwd,
      isAdmin: false,
    };
    const updated = [...staffMembers, newStaff];
    await saveStaffAndSync(updated);
    setNewStaffUsername("");
    setNewStaffPassword("");
    setAddStaffMode(false);
    Alert.alert(t("staffAdded", language));
  };

  const handleRemoveStaff = async (id: string) => {
    haptic();
    const updated = staffMembers.filter((s) => s.id !== id);
    await saveStaffAndSync(updated);
    Alert.alert(t("staffRemoved", language));
  };

  const getDeviceId = async (): Promise<string> => {
    let deviceId = await AsyncStorage.getItem("riva_device_id");
    if (!deviceId) {
      deviceId = Crypto.randomUUID();
      await AsyncStorage.setItem("riva_device_id", deviceId);
    }
    return deviceId;
  };

  const getApiBase = () => {
    return Platform.OS === "web"
      ? ""
      : `https://${process.env.EXPO_PUBLIC_DOMAIN || ""}`;
  };

  const INBOX_PAGE_MAP: { [key: string]: { nameAr: string; nameEn: string; icon: string; color: string } } = {
    "571774829363096": { nameAr: "حجابات وقبعات", nameEn: "Hijab & Hats", icon: "head-outline", color: "#E91E63" },
    "663584456837762": { nameAr: "أحذية", nameEn: "Shoes", icon: "shoe-heel", color: "#FF9800" },
    "604408832763962": { nameAr: "لانجري", nameEn: "Lingerie", icon: "hanger", color: "#9C27B0" },
    "563474780172553": { nameAr: "مكياج وتجميل", nameEn: "Makeup", icon: "lipstick", color: "#F44336" },
    "598004980067194": { nameAr: "اكسسوارات", nameEn: "Accessories", icon: "diamond-stone", color: "#00BCD4" },
    "445234366221894": { nameAr: "ملابس نسائية", nameEn: "Women Clothes", icon: "tshirt-crew-outline", color: "#4CAF50" },
  };

  const fetchInboxConversations = useCallback(async () => {
    try {
      setInboxLoading(true);
      const res = await fetch(`${getApiBase()}/api/messenger/conversations`);
      const data = await res.json();
      if (data.success && data.conversations) {
        setInboxConversations(data.conversations);
        const total = data.conversations.reduce((sum: number, c: any) => sum + (c.unreadCount || 0), 0);
        setInboxTotalUnread(total);
      }
    } catch (e) {
      console.log("Inbox fetch error:", e);
    } finally {
      setInboxLoading(false);
    }
  }, []);

  const fetchInboxMessages = useCallback(async (convId: string, pageId: string) => {
    try {
      setInboxMsgLoading(true);
      const res = await fetch(`${getApiBase()}/api/messenger/messages/${convId}?pageId=${pageId}`);
      const data = await res.json();
      if (data.success && data.messages) {
        setInboxMessages(data.messages);
      }
    } catch (e) {
      console.log("Inbox messages error:", e);
    } finally {
      setInboxMsgLoading(false);
    }
  }, []);

  const sendInboxReply = useCallback(async () => {
    if (!inboxReplyText.trim() || !inboxSelectedConv) return;
    setInboxSending(true);
    try {
      const res = await fetch(`${getApiBase()}/api/messenger/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: inboxSelectedConv.senderId,
          pageId: inboxSelectedConv.pageId,
          messageText: inboxReplyText.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setInboxReplyText("");
        fetchInboxMessages(inboxSelectedConv.id, inboxSelectedConv.pageId);
      }
    } catch (e) {
      console.log("Send reply error:", e);
    } finally {
      setInboxSending(false);
    }
  }, [inboxReplyText, inboxSelectedConv]);

  const getInboxPageUnread = useCallback((pageId: string) => {
    return inboxConversations
      .filter(c => c.pageId === pageId)
      .reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  }, [inboxConversations]);

  const getInboxPageConvs = useCallback((pageId: string) => {
    return inboxConversations
      .filter(c => c.pageId === pageId)
      .sort((a, b) => new Date(b.updatedTime).getTime() - new Date(a.updatedTime).getTime());
  }, [inboxConversations]);

  const formatInboxTime = (dateStr: string) => {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMins < 1) return isAr ? "الآن" : "Now";
    if (diffMins < 60) return `${diffMins} ${isAr ? "د" : "m"}`;
    if (diffHours < 24) return `${diffHours} ${isAr ? "س" : "h"}`;
    if (diffDays === 1) return isAr ? "أمس" : "Yesterday";
    return `${diffDays} ${isAr ? "ي" : "d"}`;
  };

  useEffect(() => {
    if (inboxModalVisible) {
      fetchInboxConversations();
      const interval = setInterval(fetchInboxConversations, 20000);
      return () => clearInterval(interval);
    }
  }, [inboxModalVisible]);

  useEffect(() => {
    if (currentUser) {
      fetchInboxConversations();
      const bgInterval = setInterval(fetchInboxConversations, 60000);
      return () => clearInterval(bgInterval);
    }
  }, [currentUser]);

  const toggleInboxImage = (uri: string) => {
    setInboxSelectedImages(prev =>
      prev.includes(uri) ? prev.filter(u => u !== uri) : [...prev, uri]
    );
  };

  const INBOX_ORDER_STEPS = [
    { key: "customerName", labelAr: "اسم الزبون", labelEn: "Customer Name", required: true },
    { key: "customerPhone1", labelAr: "رقم الهاتف", labelEn: "Phone Number", required: true },
    { key: "customerProvince", labelAr: "المحافظة", labelEn: "Province", required: true, type: "province" },
    { key: "customerArea", labelAr: "المنطقة", labelEn: "Area", required: true },
    { key: "nearestPoint", labelAr: "أقرب نقطة دالة", labelEn: "Nearest Landmark", required: false },
    { key: "customerPhone2", labelAr: "رقم هاتف ثاني", labelEn: "Second Phone", required: false },
    { key: "deliveryFee", labelAr: "أجور التوصيل", labelEn: "Delivery Fee", required: false, type: "number" },
  ];

  const submitInboxOrder = async () => {
    if (!inboxOrderData.customerName || !inboxOrderData.customerPhone1 || !inboxOrderData.customerProvince || !inboxOrderData.customerArea) return;
    try {
      const products: ProductItem[] = inboxSelectedImages.map((uri, i) => ({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9) + i,
        imageUri: uri,
        size: "",
        price: 0,
        quantity: 1,
      }));

      let orderNumber = 1;
      try {
        const res = await fetch(`${getApiBase()}/api/order-sequence/next`, { method: "POST" });
        const data = await res.json();
        if (data.next) orderNumber = data.next;
      } catch {
        const seqStr = await AsyncStorage.getItem(ORDER_SEQ_KEY);
        orderNumber = seqStr ? parseInt(seqStr) + 1 : 1;
        await AsyncStorage.setItem(ORDER_SEQ_KEY, orderNumber.toString());
      }

      const now = new Date();
      const newOrder: FullOrder = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        orderNumber,
        orderType: inboxOrderData.orderType,
        customerName: inboxOrderData.customerName,
        customerProvince: inboxOrderData.customerProvince,
        customerArea: inboxOrderData.customerArea,
        nearestPoint: inboxOrderData.nearestPoint || undefined,
        customerPhone1: inboxOrderData.customerPhone1,
        customerPhone2: inboxOrderData.customerPhone2,
        products,
        totalCost: 0,
        totalItems: products.length,
        deliveryFee: inboxOrderData.deliveryFee,
        discount: inboxOrderData.discount,
        accountPlatform: inboxSelectedConv?.platform || "messenger",
        date: now.toISOString(),
        status: "pending",
      };

      const updated = [newOrder, ...orders];
      setOrders(updated);
      await saveOrdersAndSync(updated);

      setInboxOrderMode(false);
      setInboxSelectedImages([]);
      setInboxOrderStep(0);
      setInboxOrderData({
        customerName: "", customerProvince: "", customerArea: "",
        nearestPoint: "", customerPhone1: "", customerPhone2: "",
        orderType: "clothes", deliveryFee: 5000, discount: 0,
      });
      setInboxOrderInput("");

      Alert.alert(
        isAr ? "تم تثبيت الطلب" : "Order Created",
        isAr ? `طلب رقم ${orderNumber} تم تثبيته بنجاح` : `Order #${orderNumber} created successfully`
      );
    } catch (e) {
      console.log("Inbox order error:", e);
    }
  };

  const handleAssignPage = async (staffId: string, pageId: string | undefined) => {
    const updated = staffMembers.map(s =>
      s.id === staffId ? { ...s, assignedPageId: pageId } : s
    );
    setStaffMembers(updated);
    await saveStaffAndSync(updated);
    setAssignPageStaffId(null);
  };

  const getDeviceToken = async (deviceId: string): Promise<string> => {
    let token = await AsyncStorage.getItem("riva_device_token");
    if (!token) {
      const response = await fetch(`${getApiBase()}/api/device-token/${deviceId}`);
      const result = await response.json();
      token = result.token;
      if (token) await AsyncStorage.setItem("riva_device_token", token);
    }
    return token || "";
  };

  const loadTrackedOrders = async () => {
    try {
      const stored = await AsyncStorage.getItem(TRACKED_ORDERS_KEY);
      setShipmentTrackingList(stored ? JSON.parse(stored) : []);
    } catch (e) {
      console.error("Load tracked orders error", e);
    }
  };

  const saveTrackedOrders = async (updated: TrackedOrder[]) => {
    await saveTrackedAndSync(updated);
  };

  const handleShipmentTrackingSave = async () => {
    if (!shipmentTrackingInput.trim()) return;
    haptic();
    if (shipmentEditingId) {
      const updated = shipmentTrackingList.map(o => {
        if (o.id !== shipmentEditingId) return o;
        const existingDates = o.stepDates || [];
        const newDates = [...existingDates];
        const now = new Date().toISOString();
        for (let i = 0; i <= shipmentSelectedStep; i++) {
          if (!newDates[i]) newDates[i] = now;
        }
        return { ...o, trackingNumber: shipmentTrackingInput.trim(), statusStep: shipmentSelectedStep, stepDates: newDates };
      });
      await saveTrackedOrders(updated);
    } else {
      const duplicate = shipmentTrackingList.find(o => o.trackingNumber.toLowerCase() === shipmentTrackingInput.trim().toLowerCase());
      if (duplicate) {
        Alert.alert(isAr ? "مكرر" : "Duplicate", isAr ? "رقم الشحنة موجود مسبقاً" : "This tracking number already exists");
        return;
      }
      const newOrder: TrackedOrder = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        trackingNumber: shipmentTrackingInput.trim(),
        statusStep: shipmentSelectedStep,
        stepDates: (() => { const dates: string[] = []; const now = new Date().toISOString(); for (let i = 0; i <= shipmentSelectedStep; i++) dates.push(now); return dates; })(),
        createdAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      };
      await saveTrackedOrders([newOrder, ...shipmentTrackingList]);
    }
    resetShipmentForm();
  };

  const resetShipmentForm = () => {
    setShipmentTrackingInput("");
    setShipmentSelectedStep(0);
    setShipmentAddMode(false);
    setShipmentEditingId(null);
  };

  const handleShipmentTrackingEdit = (order: TrackedOrder) => {
    setShipmentTrackingInput(order.trackingNumber);
    setShipmentSelectedStep(order.statusStep);
    setShipmentEditingId(order.id);
    setShipmentAddMode(true);
  };

  const handleShipmentTrackingDelete = (id: string) => {
    Alert.alert(
      isAr ? "حذف" : "Delete",
      isAr ? "هل أنت متأكد من حذف هذه الشحنة؟" : "Are you sure you want to delete this shipment?",
      [
        { text: isAr ? "إلغاء" : "Cancel", style: "cancel" },
        { text: isAr ? "حذف" : "Delete", style: "destructive", onPress: async () => {
          haptic();
          await saveTrackedOrders(shipmentTrackingList.filter(o => o.id !== id));
        }},
      ]
    );
  };

  const handleBackupData = async () => {
    haptic();
    try {
      const deviceId = await getDeviceId();
      const token = await getDeviceToken(deviceId);
      const ordersData = await AsyncStorage.getItem(STORAGE_KEY);
      const salesData = await AsyncStorage.getItem("riva_direct_sales");
      const reservedData = await AsyncStorage.getItem("riva_reserved_products");
      const staffData = await AsyncStorage.getItem(STAFF_STORAGE_KEY);

      const response = await fetch(`${getApiBase()}/api/backup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId,
          token,
          orders: ordersData ? JSON.parse(ordersData) : [],
          directSales: salesData ? JSON.parse(salesData) : [],
          reservedProducts: reservedData ? JSON.parse(reservedData) : [],
          staffMembers: staffData ? JSON.parse(staffData) : [],
        }),
      });

      const result = await response.json();
      if (result.success) {
        const now = new Date().toISOString();
        await AsyncStorage.setItem("riva_last_sync", now);
        setLastSyncTime(now);
        Alert.alert(t("syncSuccess", language));
      } else {
        Alert.alert(t("syncFailed", language));
      }
    } catch (error) {
      Alert.alert(language === "ar" ? "فشل النسخ الاحتياطي - تحقق من الاتصال" : "Backup failed - check connection");
    }
  };

  const handleRestoreData = async () => {
    haptic();
    Alert.alert(
      language === "ar" ? "استعادة البيانات" : "Restore Data",
      language === "ar" ? "سيتم استبدال جميع البيانات الحالية بالنسخة الاحتياطية. هل تريد المتابعة؟" : "All current data will be replaced with the backup. Continue?",
      [
        { text: language === "ar" ? "إلغاء" : "Cancel", style: "cancel" },
        {
          text: language === "ar" ? "استعادة" : "Restore",
          style: "destructive",
          onPress: async () => {
            try {
              const deviceId = await getDeviceId();
              const token = await getDeviceToken(deviceId);
              const response = await fetch(`${getApiBase()}/api/backup/${deviceId}`, {
                headers: { "x-device-token": token },
              });
              const result = await response.json();

              if (result.success && result.data) {
                if (result.data.orders) {
                  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(result.data.orders));
                  setOrders(result.data.orders);
                }
                if (result.data.directSales) {
                  await AsyncStorage.setItem("riva_direct_sales", JSON.stringify(result.data.directSales));
                }
                if (result.data.reservedProducts) {
                  await AsyncStorage.setItem("riva_reserved_products", JSON.stringify(result.data.reservedProducts));
                }
                if (result.data.staffMembers) {
                  await AsyncStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(result.data.staffMembers));
                  setStaffMembers(result.data.staffMembers);
                }
                Alert.alert(language === "ar" ? "تم استعادة البيانات بنجاح" : "Data restored successfully");
              } else {
                Alert.alert(language === "ar" ? "لا توجد نسخة احتياطية" : "No backup found");
              }
            } catch (error) {
              Alert.alert(language === "ar" ? "فشل الاستعادة - تحقق من الاتصال" : "Restore failed - check connection");
            }
          },
        },
      ]
    );
  };

  const sendWhatsAppTemplate = (order: FullOrder, type: "confirm" | "shipping" | "delivery") => {
    haptic();
    const phone = order.customerPhone1.replace(/[^0-9]/g, "");
    if (!phone) {
      Alert.alert(language === "ar" ? "لا يوجد رقم هاتف" : "No phone number");
      return;
    }
    let message = "";
    const orderNum = String(order.orderNumber || 0).padStart(3, "0");
    if (type === "confirm") {
      message = language === "ar"
        ? `مرحباً ${order.customerName} 👋\n\nتم تأكيد طلبك رقم #${orderNum} من مجموعة ريفا للتسوق ✅\n\nتفاصيل الطلب:\n📦 نوع البضاعة: ${t(order.orderType as any, language)}\n💰 المبلغ الكلي: ${order.totalCost} دينار\n🚚 أجرة التوصيل: ${order.deliveryFee} دينار\n📍 العنوان: ${order.customerProvince} - ${order.customerArea}\n\nشكراً لتعاملك معنا ❤️\nمجموعة ريفا للتسوق`
        : `Hello ${order.customerName} 👋\n\nYour order #${orderNum} from Riva Shopping Group is confirmed ✅\n\nOrder Details:\n📦 Type: ${t(order.orderType as any, language)}\n💰 Total: ${order.totalCost} IQD\n🚚 Delivery: ${order.deliveryFee} IQD\n📍 Address: ${order.customerProvince} - ${order.customerArea}\n\nThank you ❤️\nRiva Shopping Group`;
    } else if (type === "shipping") {
      message = language === "ar"
        ? `مرحباً ${order.customerName} 👋\n\nتحديث شحن الطلب #${orderNum} 📦\n\n${order.trackingNumber ? `رقم التتبع: ${order.trackingNumber}\n` : ""}طلبك في الطريق إليك! 🚚\n\nيمكنك تتبع طلبك من خلال التطبيق.\n\nمجموعة ريفا للتسوق ❤️`
        : `Hello ${order.customerName} 👋\n\nShipping update for order #${orderNum} 📦\n\n${order.trackingNumber ? `Tracking: ${order.trackingNumber}\n` : ""}Your order is on its way! 🚚\n\nTrack your order through our app.\n\nRiva Shopping Group ❤️`;
    } else {
      message = language === "ar"
        ? `مرحباً ${order.customerName} 👋\n\nطلبك رقم #${orderNum} جاهز للتسليم! 🎉\n\nيرجى ترك رقم الهاتف مفتوح لمندوب التوصيل.\n📞 ${order.customerPhone1}\n\nملاحظة: في حال اختلاف الطلب او القياس يرجى مراسلتنا لغرض تبديله.\n\nشكراً لتعاملك معنا ❤️\nمجموعة ريفا للتسوق`
        : `Hello ${order.customerName} 👋\n\nYour order #${orderNum} is ready for delivery! 🎉\n\nPlease keep your phone available for the courier.\n📞 ${order.customerPhone1}\n\nNote: If size differs, contact us for exchange.\n\nThank you ❤️\nRiva Shopping Group`;
    }
    Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
  };

  const handleExportCSV = async () => {
    haptic();
    try {
      const header = language === "ar"
        ? "رقم الطلب,اسم الزبون,المحافظة,المنطقة,نوع البضاعة,الحساب الكلي,أجرة التوصيل,الخصم,عدد البضاعة,الحالة,التاريخ,رقم التتبع"
        : "Order#,Customer,Province,Area,Type,Total,Delivery,Discount,Items,Status,Date,Tracking";
      const esc = (s: string) => `"${(s || "").replace(/"/g, '""')}"`;
      const rows = orders.map(o => {
        const status = o.status === "received" ? t("received", language) : o.status === "cancelled" ? t("cancelled", language) : (language === "ar" ? "معلق" : "Pending");
        return `${o.orderNumber},${esc(o.customerName)},${esc(o.customerProvince)},${esc(o.customerArea)},${esc(t(o.orderType as any, language))},${o.totalCost},${o.deliveryFee},${o.discount || 0},${o.totalItems},${esc(status)},${esc(o.date)},${esc(o.trackingNumber || "")}`;
      });
      const csv = "\uFEFF" + header + "\n" + rows.join("\n");

      if (Platform.OS === "web") {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `riva_orders_${new Date().toISOString().split("T")[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const FileSystem = require("expo-file-system");
        const fileUri = FileSystem.documentDirectory + `riva_orders_${new Date().toISOString().split("T")[0]}.csv`;
        await FileSystem.writeAsStringAsync(fileUri, csv, { encoding: FileSystem.EncodingType.UTF8 });
        await Sharing.shareAsync(fileUri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text" });
      }
      Alert.alert(t("exportSuccess", language));
    } catch (e) {
      Alert.alert(t("exportFailed", language));
    }
  };

  const uploadImageToServer = async (localUri: string): Promise<string> => {
    try {
      if (localUri.startsWith("/api/images/") || localUri.startsWith("http")) {
        return localUri;
      }
      const apiBase = getApiBase();
      const ext = localUri.split(".").pop()?.split("?")[0] || "jpg";
      const filename = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${ext}`;
      const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";

      if (Platform.OS !== "web") {
        const formData = new FormData();
        formData.append("image", {
          uri: localUri,
          name: filename,
          type: mime,
        } as any);
        const uploadRes = await fetch(`${apiBase}/api/upload-image-form`, {
          method: "POST",
          body: formData,
        });
        const result = await uploadRes.json();
        if (result.success) {
          return `${apiBase}${result.imageUrl}`;
        }
        console.log("Upload form failed:", JSON.stringify(result));
      } else {
        const response = await fetch(localUri);
        const blob = await response.blob();
        const reader = new FileReader();
        const base64Data = await new Promise<string>((resolve, reject) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        const uploadRes = await fetch(`${apiBase}/api/upload-image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageData: base64Data, filename }),
        });
        const result = await uploadRes.json();
        if (result.success) {
          return `${apiBase}${result.imageUrl}`;
        }
      }
    } catch (e: any) {
      console.log("Image upload error:", e?.message || e);
    }
    return localUri;
  };

  const syncVersionsRef = useRef<Record<string, number>>({});

  const pushToServer = async (dataType: string, data: any[]) => {
    try {
      const deviceId = await getDeviceId();
      const response = await fetch(`${getApiBase()}/api/sync/${dataType}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data, deviceId }),
      });
      const result = await response.json();
      if (result.success) {
        syncVersionsRef.current[dataType] = result.version;
      }
    } catch (e) {
      console.log("Push sync error:", e);
    }
  };

  const pullFromServer = async (dataType: string): Promise<{ data: any[]; version: number } | null> => {
    try {
      const response = await fetch(`${getApiBase()}/api/sync/${dataType}`);
      const result = await response.json();
      if (result.success) {
        return { data: result.data, version: result.version };
      }
    } catch (e) {
      console.log("Pull sync error:", e);
    }
    return null;
  };

  const checkAndPullUpdates = useCallback(async () => {
    if (!isOnline) return;
    try {
      const response = await fetch(`${getApiBase()}/api/sync/version`);
      const result = await response.json();
      if (!result.success) return;

      const serverVersions = result.versions;

      for (const dataType of ["orders", "directSales", "reservedProducts", "trackedOrders", "staffMembers"]) {
        const serverV = serverVersions[dataType]?.version || 0;
        const localV = syncVersionsRef.current[dataType] || 0;

        if (serverV > localV) {
          const pulled = await pullFromServer(dataType);
          if (pulled && pulled.data) {
            syncVersionsRef.current[dataType] = pulled.version;
            switch (dataType) {
              case "orders":
                setOrders(pulled.data);
                await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pulled.data));
                break;
              case "directSales":
                await AsyncStorage.setItem("riva_direct_sales", JSON.stringify(pulled.data));
                break;
              case "reservedProducts":
                await AsyncStorage.setItem("riva_reserved_products", JSON.stringify(pulled.data));
                break;
              case "trackedOrders":
                setShipmentTrackingList(pulled.data);
                await AsyncStorage.setItem(TRACKED_ORDERS_KEY, JSON.stringify(pulled.data));
                break;
              case "staffMembers":
                setStaffMembers(pulled.data);
                await AsyncStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(pulled.data));
                break;
            }
          }
        }
      }

      const now = new Date().toISOString();
      await AsyncStorage.setItem("riva_last_sync", now);
      setLastSyncTime(now);
    } catch (e) {
      console.log("Check updates error:", e);
    }
  }, [isOnline]);

  useEffect(() => {
    if (!currentUser || !isOnline) return;
    checkAndPullUpdates();
    const interval = setInterval(checkAndPullUpdates, 10000);
    return () => clearInterval(interval);
  }, [currentUser, isOnline, checkAndPullUpdates]);

  useEffect(() => {
    if (!currentUser || !isOnline) return;
    const migrateLocalImages = async () => {
      try {
        let changed = false;
        const updatedOrders = await Promise.all(orders.map(async (order) => {
          const updatedProducts = await Promise.all((order.products || []).map(async (p: any) => {
            if (p.imageUri && p.imageUri.startsWith("file://")) {
              try {
                const serverUri = await uploadImageToServer(p.imageUri);
                if (serverUri !== p.imageUri) {
                  changed = true;
                  return { ...p, imageUri: serverUri };
                }
              } catch {}
            }
            return p;
          }));
          let updatedScreenshot = order.accountScreenshot;
          if (updatedScreenshot && updatedScreenshot.startsWith("file://")) {
            try {
              const serverUri = await uploadImageToServer(updatedScreenshot);
              if (serverUri !== updatedScreenshot) {
                changed = true;
                updatedScreenshot = serverUri;
              }
            } catch {}
          }
          return { ...order, products: updatedProducts, accountScreenshot: updatedScreenshot };
        }));
        if (changed) {
          await saveOrdersAndSync(updatedOrders);
        }
      } catch (e) {
        console.log("Image migration error:", e);
      }
    };
    migrateLocalImages();
  }, [currentUser, isOnline, orders.length]);

  const handleQuickSync = async () => {
    if (isSyncing) return;
    haptic();
    setIsSyncing(true);
    try {
      const ordersData = await AsyncStorage.getItem(STORAGE_KEY);
      const salesData = await AsyncStorage.getItem("riva_direct_sales");
      const reservedData = await AsyncStorage.getItem("riva_reserved_products");
      const trackedData = await AsyncStorage.getItem(TRACKED_ORDERS_KEY);
      const storiesData = await AsyncStorage.getItem("@riva_stories");
      const staffData = await AsyncStorage.getItem(STAFF_STORAGE_KEY);

      await Promise.all([
        pushToServer("orders", ordersData ? JSON.parse(ordersData) : []),
        pushToServer("directSales", salesData ? JSON.parse(salesData) : []),
        pushToServer("reservedProducts", reservedData ? JSON.parse(reservedData) : []),
        pushToServer("trackedOrders", trackedData ? JSON.parse(trackedData) : []),
        pushToServer("stories", storiesData ? JSON.parse(storiesData) : []),
        pushToServer("staffMembers", staffData ? JSON.parse(staffData) : []),
      ]);

      const now = new Date().toISOString();
      await AsyncStorage.setItem("riva_last_sync", now);
      setLastSyncTime(now);
      Alert.alert(t("syncSuccess", language));
    } catch (e) {
      Alert.alert(t("syncFailed", language));
    } finally {
      setIsSyncing(false);
    }
  };

  const formatSyncTime = (iso: string) => {
    try {
      const d = new Date(iso);
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMin = Math.floor(diffMs / 60000);
      const diffHr = Math.floor(diffMin / 60);
      const diffDay = Math.floor(diffHr / 24);
      if (diffMin < 1) return language === "ar" ? "الآن" : "Just now";
      if (diffMin < 60) return language === "ar" ? `منذ ${diffMin} دقيقة` : `${diffMin}m ago`;
      if (diffHr < 24) return language === "ar" ? `منذ ${diffHr} ساعة` : `${diffHr}h ago`;
      return language === "ar" ? `منذ ${diffDay} يوم` : `${diffDay}d ago`;
    } catch { return ""; }
  };

  const saveOrdersAndSync = async (updated: FullOrder[]) => {
    let changed = false;
    const migrated = await Promise.all(updated.map(async (order) => {
      const prods = await Promise.all((order.products || []).map(async (p: any) => {
        if (p.imageUri && p.imageUri.startsWith("file://")) {
          try {
            const sUri = await uploadImageToServer(p.imageUri);
            if (sUri !== p.imageUri) { changed = true; return { ...p, imageUri: sUri }; }
          } catch {}
        }
        return p;
      }));
      let scr = order.accountScreenshot;
      if (scr && scr.startsWith("file://")) {
        try {
          const sUri = await uploadImageToServer(scr);
          if (sUri !== scr) { changed = true; scr = sUri; }
        } catch {}
      }
      return { ...order, products: prods, accountScreenshot: scr };
    }));
    const final = changed ? migrated : updated;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(final));
    setOrders(final);
    pushToServer("orders", final);
  };

  const saveSalesAndSync = async (updated: any[]) => {
    await AsyncStorage.setItem("riva_direct_sales", JSON.stringify(updated));
    pushToServer("directSales", updated);
  };

  const saveReservedAndSync = async (updated: any[]) => {
    await AsyncStorage.setItem("riva_reserved_products", JSON.stringify(updated));
    pushToServer("reservedProducts", updated);
  };

  const saveTrackedAndSync = async (updated: TrackedOrder[]) => {
    setShipmentTrackingList(updated);
    await AsyncStorage.setItem(TRACKED_ORDERS_KEY, JSON.stringify(updated));
    pushToServer("trackedOrders", updated);
  };

  const saveStaffAndSync = async (updated: StaffMember[]) => {
    setStaffMembers(updated);
    await AsyncStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(updated));
    pushToServer("staffMembers", updated);
  };

  const [formOrderType, setFormOrderType] = useState("clothes");
  const [formCustomerName, setFormCustomerName] = useState("");
  const [formProvince, setFormProvince] = useState("بغداد");
  const [formArea, setFormArea] = useState("");
  const [formNearestPoint, setFormNearestPoint] = useState("");
  const [formPhone1, setFormPhone1] = useState("");
  const [formPhone2, setFormPhone2] = useState("");
  const [formProducts, setFormProducts] = useState<ProductItem[]>([]);
  const [formDeliveryFee, setFormDeliveryFee] = useState("5000");
  const [formDiscount, setFormDiscount] = useState("0");
  const [formAccountPlatform, setFormAccountPlatform] = useState("");
  const [formAccountScreenshot, setFormAccountScreenshot] = useState("");

  const formProductsCost = formProducts.reduce(
    (sum, p) => sum + p.price * p.quantity,
    0
  );
  const formTotalCostBeforeDiscount = formProductsCost + (parseInt(formDeliveryFee) || 0);
  const formDiscountValue = parseInt(formDiscount) || 0;
  const formTotalCost = formTotalCostBeforeDiscount - formDiscountValue;
  const formTotalItems = formProducts.reduce((sum, p) => sum + p.quantity, 0);

  const loadOrders = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const allOrders: FullOrder[] = JSON.parse(stored);
        const now = Date.now();
        const DAY_100 = 100 * 24 * 60 * 60 * 1000;
        const filtered = allOrders.filter(o => {
          if (!o.date) return true;
          const parts = o.date.split("/");
          if (parts.length < 3) return true;
          const orderDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2])).getTime();
          return (now - orderDate) < DAY_100;
        });
        if (filtered.length < allOrders.length) {
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
        }
        setOrders(filtered);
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
    await checkAndPullUpdates();
    await loadOrders();
    setRefreshing(false);
  };

  const resetForm = () => {
    setFormOrderType("clothes");
    setFormCustomerName("");
    setFormProvince("بغداد");
    setFormArea("");
    setFormNearestPoint("");
    setFormPhone1("");
    setFormPhone2("");
    setFormProducts([]);
    setFormDeliveryFee("5000");
    setFormDiscount("0");
    setFormAccountPlatform("");
    setFormAccountScreenshot("");
    setEditingOrderId(null);
  };

  const openModal = () => {
    haptic();
    resetForm();
    setModalVisible(true);
  };

  const openEditModal = (order: FullOrder) => {
    haptic();
    setEditingOrderId(order.id);
    setFormOrderType(order.orderType);
    setFormCustomerName(order.customerName);
    setFormProvince(order.customerProvince);
    setFormArea(order.customerArea);
    setFormNearestPoint(order.nearestPoint || "");
    setFormPhone1(order.customerPhone1);
    setFormPhone2(order.customerPhone2);
    setFormProducts(order.products.map(p => ({ ...p })));
    setFormDeliveryFee((order.deliveryFee || 0).toString());
    setFormDiscount((order.discount || 0).toString());
    setFormAccountPlatform(order.accountPlatform || "");
    setFormAccountScreenshot(order.accountScreenshot || "");
    setModalVisible(true);
  };

  const addProduct = async () => {
    haptic();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 20,
      quality: 0.7,
    });

    if (!result.canceled && result.assets.length > 0) {
      const newProducts: ProductItem[] = [];
      for (const asset of result.assets) {
        const serverUri = await uploadImageToServer(asset.uri);
        newProducts.push({
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9) + asset.uri.slice(-6),
          imageUri: serverUri,
          size: "",
          price: 0,
          quantity: 1,
        });
      }
      setFormProducts((prev) => [...prev, ...newProducts]);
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

  const pickAccountScreenshot = async () => {
    haptic();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      const serverUri = await uploadImageToServer(result.assets[0].uri);
      setFormAccountScreenshot(serverUri);
    }
  };

  const submitOrder = async () => {
    haptic();
    if (!formCustomerName.trim() || !formProvince.trim() || !formArea.trim() || !formPhone1.trim() || !formAccountScreenshot) {
      Alert.alert(t("fillRequired", language));
      return;
    }
    if (!validatePhoneNumber(formPhone1.trim())) {
      Alert.alert(language === "ar" ? "رقم الهاتف غير صحيح" : "Invalid phone number");
      return;
    }
    if (formPhone2.trim() && !validatePhoneNumber(formPhone2.trim())) {
      Alert.alert(language === "ar" ? "رقم الهاتف الثاني غير صحيح" : "Invalid second phone number");
      return;
    }
    if (formProducts.length === 0) {
      Alert.alert(language === "ar" ? "يجب إضافة منتج واحد على الأقل مع صورة" : "Add at least one product with image");
      return;
    }
    const invalidProduct = formProducts.find(p => !p.imageUri || !p.size || p.price <= 0);
    if (invalidProduct) {
      Alert.alert(language === "ar" ? "يجب إضافة صورة وقياس وسعر لكل منتج" : "Each product must have image, size, and price");
      return;
    }
    const invalidPrice = formProducts.find(p => !validatePrice(p.price));
    if (invalidPrice) {
      Alert.alert(language === "ar" ? "السعر غير صحيح" : "Invalid price");
      return;
    }

    const productsCost = formProducts.reduce(
      (sum, p) => sum + p.price * p.quantity,
      0
    );
    const deliveryFee = parseInt(formDeliveryFee) || 0;
    const discountVal = parseInt(formDiscount) || 0;
    const totalCost = productsCost + deliveryFee - discountVal;
    const totalItems = formProducts.reduce((sum, p) => sum + p.quantity, 0);

    const finalProducts = formProducts.map(p => ({
      ...p,
      size: p.size === "غير ذلك" && p.customSize ? p.customSize : p.size,
    }));

    const orderDate = new Date();
    const minDate = new Date(orderDate);
    minDate.setDate(minDate.getDate() + 10);
    const maxDate = new Date(orderDate);
    maxDate.setDate(maxDate.getDate() + 15);
    const formatD = (d: Date) => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;

    if (editingOrderId) {
      const existingOrder = orders.find(o => o.id === editingOrderId);
      const updatedOrder: FullOrder = {
        id: editingOrderId,
        orderNumber: existingOrder?.orderNumber || 0,
        orderType: formOrderType,
        customerName: sanitizeInput(formCustomerName),
        customerProvince: sanitizeInput(formProvince),
        customerArea: sanitizeInput(formArea),
        nearestPoint: formNearestPoint.trim() ? sanitizeInput(formNearestPoint) : undefined,
        customerPhone1: formPhone1.trim(),
        customerPhone2: formPhone2.trim(),
        products: finalProducts,
        totalCost,
        totalItems,
        deliveryFee,
        discount: discountVal > 0 ? discountVal : undefined,
        accountPlatform: formAccountPlatform || undefined,
        accountScreenshot: formAccountScreenshot || undefined,
        date: existingOrder?.date || (() => { const d = new Date(); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; })(),
        estimatedDeliveryMin: existingOrder?.estimatedDeliveryMin || formatD(minDate),
        estimatedDeliveryMax: existingOrder?.estimatedDeliveryMax || formatD(maxDate),
      };
      const updated = orders.map(o => o.id === editingOrderId ? updatedOrder : o);
      await saveOrdersAndSync(updated);
      setModalVisible(false);
      resetForm();
      Alert.alert(t("orderUpdated", language));
      setTimeout(() => handleCaptureInvoice(updatedOrder), 300);
      return;
    }

    let seq = 1;
    try {
      const seqRes = await fetch(`${getApiBase()}/api/order-sequence/next`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: "order_seq" }),
      });
      const seqResult = await seqRes.json();
      if (seqResult.success) seq = seqResult.sequence;
    } catch {
      try {
        const storedSeq = await AsyncStorage.getItem(ORDER_SEQ_KEY);
        if (storedSeq) seq = parseInt(storedSeq) + 1;
      } catch {}
    }
    await AsyncStorage.setItem(ORDER_SEQ_KEY, seq.toString());

    const newOrder: FullOrder = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      orderNumber: seq,
      orderType: formOrderType,
      customerName: sanitizeInput(formCustomerName),
      customerProvince: sanitizeInput(formProvince),
      customerArea: sanitizeInput(formArea),
      nearestPoint: formNearestPoint.trim() ? sanitizeInput(formNearestPoint) : undefined,
      customerPhone1: formPhone1.trim(),
      customerPhone2: formPhone2.trim(),
      products: finalProducts,
      totalCost,
      totalItems,
      deliveryFee,
      discount: discountVal > 0 ? discountVal : undefined,
      accountPlatform: formAccountPlatform || undefined,
      accountScreenshot: formAccountScreenshot || undefined,
      date: (() => { const d = new Date(); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; })(),
      estimatedDeliveryMin: formatD(minDate),
      estimatedDeliveryMax: formatD(maxDate),
    };

    const updated = [newOrder, ...orders];
    await saveOrdersAndSync(updated);

    try {
      const reservedKey = "riva_reserved_products";
      const storedReserved = await AsyncStorage.getItem(reservedKey);
      const existingReserved = storedReserved ? JSON.parse(storedReserved) : [];
      const newReservedItems = finalProducts.map((p: ProductItem) => ({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9) + p.id,
        imageUri: p.imageUri,
        size: p.size === "غير ذلك" ? p.customSize || p.size : p.size,
        orderNumber: newOrder.orderNumber,
        date: newOrder.date,
      }));
      const updatedReserved = [...newReservedItems, ...existingReserved];
      await AsyncStorage.setItem(reservedKey, JSON.stringify(updatedReserved));
      pushToServer("reservedProducts", updatedReserved);
    } catch {}

    setModalVisible(false);
    resetForm();
    Alert.alert(t("orderAdded", language));
    setTimeout(() => handleCaptureInvoice(newOrder), 300);
  };

  const shareOrderText = async (order: FullOrder) => {
    haptic();
    const lines: string[] = [];
    lines.push(`${t("orderNumber", language)}: #${String(order.orderNumber || 0).padStart(3, "0")}`);
    lines.push(`${t("customerNameLabel", language)}: ${order.customerName}`);
    lines.push(`${t("customerProvince", language)}: ${order.customerProvince}`);
    lines.push(`${t("customerArea", language)}: ${order.customerArea}`);
    if (order.nearestPoint) lines.push(`${t("nearestPoint", language)}: ${order.nearestPoint}`);
    lines.push(`${t("customerPhone1", language)}: ${order.customerPhone1}`);
    if (order.customerPhone2) lines.push(`${t("customerPhone2", language)}: ${order.customerPhone2}`);
    lines.push("");
    order.products.forEach((p, i) => {
      lines.push(`${t("productImages", language)} ${i + 1}: ${t("size", language)}=${p.size === "غير ذلك" ? p.customSize || p.size : p.size}, ${t("price", language)}=${p.price}, ${t("quantity", language)}=${p.quantity}`);
    });
    lines.push("");
    lines.push(`${t("deliveryFee", language)}: ${order.deliveryFee || 0}`);
    lines.push(`${t("totalCost", language)}: ${order.totalCost}`);
    lines.push(`${t("totalItems", language)}: ${order.totalItems}`);
    try {
      await Share.share({ message: lines.join("\n") });
    } catch {}
  };

  const confirmDeleteOrder = (id: string) => {
    setDeleteConfirmId(id);
  };

  const executeDelete = async () => {
    if (!deleteConfirmId) return;
    haptic();
    const updated = orders.filter((o) => o.id !== deleteConfirmId);
    await saveOrdersAndSync(updated);
    setDeleteConfirmId(null);
  };

  const STORY_CATEGORIES: { key: StoryCategory; icon: string; iconSet: "mci" | "ion"; labelKey: string }[] = [
    { key: "womens_clothing", icon: "tshirt-crew-outline", iconSet: "mci", labelKey: "catWomensClothing" },
    { key: "accessories", icon: "diamond-stone", iconSet: "mci", labelKey: "catAccessories" },
    { key: "hijabs_hats", icon: "hat-fedora", iconSet: "mci", labelKey: "catHijabsHats" },
    { key: "lingerie", icon: "hanger", iconSet: "mci", labelKey: "catLingerie" },
    { key: "shoes", icon: "shoe-heel", iconSet: "mci", labelKey: "catShoes" },
    { key: "makeup", icon: "brush", iconSet: "mci", labelKey: "catMakeup" },
    { key: "public_post", icon: "earth-outline", iconSet: "ion", labelKey: "catPublicPost" },
  ];

  const loadExistingSales = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem("riva_direct_sales");
      if (stored) setExistingSales(JSON.parse(stored));
      else setExistingSales([]);
    } catch { setExistingSales([]); }
  }, []);

  const deleteExistingSale = async (id: string) => {
    haptic();
    const updated = existingSales.filter(s => s.id !== id);
    setExistingSales(updated);
    await saveSalesAndSync(updated);
  };

  const [saleImages, setSaleImages] = useState<string[]>([]);

  const pickSaleImage = async () => {
    haptic();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 20,
      quality: 0.7,
    });
    if (!result.canceled && result.assets.length > 0) {
      const uris = result.assets.map(a => a.uri);
      setSaleImages(prev => [...prev, ...uris]);
      setSaleImageUri(result.assets[0].uri);
    }
  };

  const submitDirectSale = async () => {
    haptic();
    const imagesToSave = saleImages.length > 0 ? saleImages : (saleImageUri ? [saleImageUri] : []);
    if (imagesToSave.length === 0) {
      Alert.alert(t("fillRequired", language));
      return;
    }
    const newItems = [];
    for (const uri of imagesToSave) {
      const serverUri = await uploadImageToServer(uri);
      newItems.push({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9) + uri.slice(-6),
        imageUri: serverUri,
        title: t(saleType as any, language),
        category: saleType,
        size: saleSize === "غير ذلك" ? saleCustomSize || saleSize : saleSize,
        price: salePrice.trim() || "0",
      });
    }
    try {
      const stored = await AsyncStorage.getItem("riva_direct_sales");
      const existing = stored ? JSON.parse(stored) : [];
      const updated = [...newItems, ...existing];
      await saveSalesAndSync(updated);
    } catch {}
    setSaleModalVisible(false);
    setSaleImageUri("");
    setSaleImages([]);
    setSaleType("clothes");
    setSaleSize("");
    setSaleCustomSize("");
    setSalePrice("");
    loadExistingSales();
    Alert.alert(t("saleAdded", language) + (newItems.length > 1 ? ` (${newItems.length})` : ""));
  };

  const pickStoryImage = async () => {
    haptic();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 30,
      quality: 0.7,
    });
    if (!result.canceled && result.assets.length > 0) {
      for (const asset of result.assets) {
        const serverUri = await uploadImageToServer(asset.uri);
        await addStoryFn(serverUri, storyCategory);
      }
      setStoryModalVisible(false);
      setStoryImageUri("");
      setStoryCategory("womens_clothing");
      Alert.alert(
        language === "ar"
          ? `تم نشر ${result.assets.length} ستوري بنجاح`
          : `${result.assets.length} stories published successfully`
      );
    }
  };

  const submitStory = async () => {
    haptic();
    if (!storyImageUri) {
      Alert.alert(t("fillRequired", language));
      return;
    }
    await addStoryFn(storyImageUri, storyCategory);
    setStoryModalVisible(false);
    setStoryImageUri("");
    setStoryCategory("womens_clothing");
    Alert.alert(t("storyPublished", language));
  };

  const handleAddTracking = (orderId: string) => {
    setTrackingOrderId(orderId);
    setTrackingInput("");
    setTrackingModalVisible(true);
  };

  const submitTracking = async () => {
    if (!trackingInput.trim() || !trackingOrderId) return;
    haptic();
    const updated = orders.map(o => o.id === trackingOrderId ? { ...o, trackingNumber: trackingInput.trim() } : o);
    await saveOrdersAndSync(updated);

    try {
      const stored = await AsyncStorage.getItem("riva_tracked_orders");
      const tracked = stored ? JSON.parse(stored) : [];
      const exists = tracked.find((t: any) => t.trackingNumber === trackingInput.trim());
      if (!exists) {
        const newTracked = {
          id: Date.now().toString(),
          trackingNumber: trackingInput.trim(),
          statusStep: 0,
          stepDates: [new Date().toISOString()],
          createdAt: new Date().toISOString(),
        };
        await AsyncStorage.setItem("riva_tracked_orders", JSON.stringify([newTracked, ...tracked]));
      }
    } catch {}

    setTrackingModalVisible(false);
    setTrackingOrderId(null);
    Alert.alert(t("trackingAdded", language));
  };

  const handleSaveImages = async (order: FullOrder) => {
    haptic();
    const imageUris = order.products.map(p => p.imageUri).filter(Boolean);
    if (imageUris.length === 0) return;
    try {
      if (Platform.OS === "web") {
        for (const uri of imageUris) {
          const link = document.createElement("a");
          link.href = uri;
          link.download = `product_${Date.now()}.jpg`;
          link.click();
        }
        return;
      }
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status === "granted") {
        let saved = 0;
        for (const uri of imageUris) {
          try {
            await MediaLibrary.saveToLibraryAsync(uri);
            saved++;
          } catch {}
        }
        Alert.alert(language === "ar" ? `تم حفظ ${saved} صورة` : `${saved} images saved`);
      } else {
        for (const uri of imageUris) {
          try {
            await Sharing.shareAsync(uri);
          } catch {}
        }
      }
    } catch {}
  };

  const handleChangeStatus = (order: FullOrder) => {
    setStatusOrder(order);
    setStatusModalVisible(true);
  };

  const setOrderStatus = async (status: "received" | "cancelled") => {
    if (!statusOrder) return;
    haptic();

    if (status === "received") {
      setReceivedOrder(statusOrder);
      setReceivedItemCount(statusOrder.totalItems);
      setStatusModalVisible(false);
      setReceivedConfirmVisible(true);
      return;
    }

    setCancellingOrder(statusOrder);
    setStatusModalVisible(false);
    setCancelDirectSaleVisible(true);
  };

  const confirmCancelOrder = async (addToDirectSales: boolean) => {
    if (!cancellingOrder) return;
    haptic();

    if (addToDirectSales) {
      try {
        const stored = await AsyncStorage.getItem("riva_direct_sales");
        const existing = stored ? JSON.parse(stored) : [];
        const newSaleItems = cancellingOrder.products.map((p) => ({
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9) + p.id,
          imageUri: p.imageUri,
          title: t(cancellingOrder.orderType as any, language),
          size: p.size === "غير ذلك" ? p.customSize || p.size : p.size,
          price: String(p.price),
        }));
        const updated = [...newSaleItems, ...existing];
        await saveSalesAndSync(updated);
        Alert.alert(t("addedToDirectSales", language));
      } catch {}
    }

    const updated = orders.map(o => o.id === cancellingOrder.id ? { ...o, status: "cancelled" as const } : o);
    await saveOrdersAndSync(updated);
    setCancelDirectSaleVisible(false);
    setCancellingOrder(null);
    setStatusOrder(null);
  };

  const confirmReceived = async () => {
    if (!receivedOrder) return;
    haptic();
    const count = receivedItemCount;
    const updated = orders.map(o => o.id === receivedOrder.id ? { ...o, status: "received" as const, receivedItemCount: count } : o);
    await saveOrdersAndSync(updated);
    setReceivedConfirmVisible(false);
    setReceivedOrder(null);
    Alert.alert(t("orderMarkedReceived", language));
  };

  const handleActionsMenu = (order: FullOrder) => {
    setActionsMenuOrder(order);
    setActionsMenuVisible(true);
  };

  const invoicePageRefs = useRef<(View | null)[]>([]);
  const [invoicePageCount, setInvoicePageCount] = useState(0);

  const handleCaptureInvoice = async (order: FullOrder) => {
    setActionsMenuVisible(false);
    const productPages = Math.max(1, Math.ceil(order.products.length / 12));
    const pageCount = 1 + productPages;
    setInvoicePageCount(pageCount);
    setInvoiceCaptureOrder(order);
    invoicePageRefs.current = new Array(pageCount).fill(null);

    setTimeout(async () => {
      try {
        let savedCount = 0;
        const { status } = Platform.OS !== "web" ? await MediaLibrary.requestPermissionsAsync() : { status: "granted" };

        for (let i = 0; i < pageCount; i++) {
          const ref = invoicePageRefs.current[i];
          if (!ref) continue;
          const uri = await captureRef(ref, { format: "png", quality: 1 });
          if (Platform.OS === "web") {
            const link = document.createElement("a");
            link.href = uri;
            link.download = `invoice_${String(order.orderNumber || 0).padStart(3, "0")}_${i + 1}.png`;
            link.click();
            savedCount++;
          } else if (status === "granted") {
            await MediaLibrary.saveToLibraryAsync(uri);
            savedCount++;
          } else {
            await Sharing.shareAsync(uri);
            savedCount++;
          }
        }
        if (savedCount > 0 && Platform.OS !== "web") {
          Alert.alert(
            language === "ar"
              ? `تم حفظ ${savedCount} ${savedCount > 1 ? "صور فواتير" : "فاتورة"} بنجاح`
              : `${savedCount} invoice${savedCount > 1 ? "s" : ""} saved`
          );
        }
      } catch {
        try {
          const ref = invoicePageRefs.current[0];
          if (ref) {
            const uri = await captureRef(ref, { format: "png", quality: 1 });
            await Sharing.shareAsync(uri);
          }
        } catch {}
      }
      setInvoiceCaptureOrder(null);
      setInvoicePageCount(0);
    }, 800);
  };

  const handleReplaceItems = (order: FullOrder) => {
    setReplaceOrder(order);
    setSelectedReplaceItems([]);
    setNewReplaceProducts([]);
    setReplaceDeliveryFee(5000);
    setActionsMenuVisible(false);
    setReplaceModalVisible(true);
  };

  const pickReplaceImage = async () => {
    haptic();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 20,
      quality: 0.7,
    });
    if (!result.canceled && result.assets.length > 0) {
      const newProducts: ProductItem[] = result.assets.map((asset) => ({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9) + asset.uri.slice(-6),
        imageUri: asset.uri,
        size: "",
        price: 0,
        quantity: 1,
      }));
      setNewReplaceProducts((prev) => [...prev, ...newProducts]);
    }
  };

  const confirmReplacement = async () => {
    if (!replaceOrder || selectedReplaceItems.length === 0 || newReplaceProducts.length === 0) return;
    haptic();

    let seq = 1;
    try {
      const seqRes = await fetch(`${getApiBase()}/api/order-sequence/next`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: "order_seq" }),
      });
      const seqResult = await seqRes.json();
      if (seqResult.success) seq = seqResult.sequence;
    } catch {
      try {
        const storedSeq = await AsyncStorage.getItem(ORDER_SEQ_KEY);
        if (storedSeq) seq = parseInt(storedSeq) + 1;
      } catch {}
    }
    await AsyncStorage.setItem(ORDER_SEQ_KEY, seq.toString());
    const oldItems = replaceOrder.products.filter(p => selectedReplaceItems.includes(p.id));
    const oldTotal = oldItems.reduce((sum, p) => sum + (p.price * p.quantity), 0);
    const newTotal = newReplaceProducts.reduce((sum, p) => sum + (p.price * p.quantity), 0) - replaceDiscount;

    const now = new Date();
    const dateStr = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()}`;

    const minDate = new Date(now);
    minDate.setDate(minDate.getDate() + 20);
    const maxDate = new Date(now);
    maxDate.setDate(maxDate.getDate() + 35);
    const minStr = `${minDate.getFullYear()}/${minDate.getMonth() + 1}/${minDate.getDate()}`;
    const maxStr = `${maxDate.getFullYear()}/${maxDate.getMonth() + 1}/${maxDate.getDate()}`;

    const replacementOrder: FullOrder = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      orderNumber: seq,
      orderType: replaceOrder.orderType,
      customerName: replaceOrder.customerName,
      customerProvince: replaceOrder.customerProvince,
      customerArea: replaceOrder.customerArea,
      nearestPoint: replaceOrder.nearestPoint,
      customerPhone1: replaceOrder.customerPhone1,
      customerPhone2: replaceOrder.customerPhone2,
      products: newReplaceProducts,
      totalCost: newTotal,
      totalItems: newReplaceProducts.reduce((sum, p) => sum + p.quantity, 0),
      deliveryFee: replaceDeliveryFee,
      discount: replaceDiscount > 0 ? replaceDiscount : undefined,
      accountPlatform: replaceOrder.accountPlatform,
      accountScreenshot: replaceOrder.accountScreenshot,
      date: dateStr,
      estimatedDeliveryMin: minStr,
      estimatedDeliveryMax: maxStr,
      status: "pending",
      isReplacement: true,
      replacedItemCount: selectedReplaceItems.length,
    };

    const updatedOrders = [replacementOrder, ...orders];
    await saveOrdersAndSync(updatedOrders);

    setReplaceModalVisible(false);
    setReplaceOrder(null);
    setSelectedReplaceItems([]);
    setNewReplaceProducts([]);
    setReplaceDiscount(0);
    Alert.alert(
      t("replacementCreated", language),
      `${t("priceDifference", language)}: ${newTotal - oldTotal}`
    );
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
      onEdit={openEditModal}
      onImagePress={(uri: string) => setZoomImageUri(uri)}
      onAddTracking={handleAddTracking}
      onSaveImages={handleSaveImages}
      onChangeStatus={handleChangeStatus}
      onReplaceItems={handleReplaceItems}
      onActionsMenu={handleActionsMenu}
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

  if (staffLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }]}>
        <MaterialCommunityIcons name="loading" size={40} color={colors.primary} />
      </View>
    );
  }

  if (!currentUser) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loginImageWrapper}>
          <Image source={headerLoginBg} style={styles.loginBgImage} contentFit="cover" />
          <LinearGradient
            colors={["transparent", isDark ? "#050E3C" : "rgba(0,0,0,0.85)", isDark ? "#050E3C" : colors.background]}
            style={styles.loginGradientOverlay}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
          />
          <View style={[styles.loginOverlayContent, { paddingTop: topInset + 12 }]}>
            <Pressable
              onPress={() => {
                haptic();
                router.back();
              }}
              style={[styles.loginBackBtn, { position: "absolute", left: 20, top: topInset + 12 }]}
            >
              <Ionicons
                name={isAr ? "chevron-forward" : "chevron-back"}
                size={24}
                color="#FFF"
              />
            </Pressable>
            <Animated.View entering={FadeInDown.delay(100).springify()} style={styles.lockIconContainer}>
              <View style={[styles.lockIconCircle, { backgroundColor: "rgba(0,0,0,0.35)" }]}>
                <Ionicons name="lock-closed" size={36} color="#FFF" />
              </View>
            </Animated.View>
            <Animated.Text
              entering={FadeInDown.delay(200).springify()}
              style={[styles.loginTitle, { color: "#FFF" }]}
            >
              {isFirstTime ? t("firstTimeSetup", language) : t("staffLogin", language)}
            </Animated.Text>
            <Animated.Text
              entering={FadeInDown.delay(300).springify()}
              style={[styles.loginSubtitle, { color: "rgba(255,255,255,0.8)" }]}
            >
              {t("restrictedMessage", language)}
            </Animated.Text>
          </View>
        </View>

        <ScrollView
          style={styles.loginFormScroll}
          contentContainerStyle={[styles.loginFormContainer, { paddingBottom: bottomInset + 40 }]}
          keyboardShouldPersistTaps="handled"
        >
          {isFirstTime ? (
            <>
              <Animated.View entering={FadeInUp.delay(400).springify()}>
                <Text style={[styles.loginFieldLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
                  {t("username", language)}
                </Text>
                <TextInput
                  style={[styles.loginInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left" }]}
                  value={setupUsername}
                  onChangeText={setSetupUsername}
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize="none"
                />
              </Animated.View>
              <Animated.View entering={FadeInUp.delay(500).springify()}>
                <Text style={[styles.loginFieldLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
                  {t("password", language)}
                </Text>
                <TextInput
                  style={[styles.loginInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left" }]}
                  value={setupPassword}
                  onChangeText={setSetupPassword}
                  secureTextEntry
                  placeholderTextColor={colors.textSecondary}
                />
              </Animated.View>
              {loginError ? (
                <Animated.Text entering={FadeInUp.springify()} style={[styles.loginErrorText, { color: colors.error }]}>
                  {loginError}
                </Animated.Text>
              ) : null}
              <Animated.View entering={FadeInUp.delay(700).springify()}>
                <Pressable onPress={handleCreateAdmin} style={[styles.loginButton, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.loginButtonText, { color: colors.textLight }]}>
                    {t("createAdmin", language)}
                  </Text>
                </Pressable>
              </Animated.View>
            </>
          ) : (
            <>
              <Animated.View entering={FadeInUp.delay(400).springify()}>
                <Text style={[styles.loginFieldLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
                  {t("username", language)}
                </Text>
                <TextInput
                  style={[styles.loginInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left" }]}
                  value={loginField}
                  onChangeText={setLoginField}
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize="none"
                />
              </Animated.View>
              <Animated.View entering={FadeInUp.delay(500).springify()}>
                <Text style={[styles.loginFieldLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
                  {t("password", language)}
                </Text>
                <TextInput
                  style={[styles.loginInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left" }]}
                  value={loginPassword}
                  onChangeText={setLoginPassword}
                  secureTextEntry
                  placeholderTextColor={colors.textSecondary}
                />
              </Animated.View>
              {loginError ? (
                <Animated.Text entering={FadeInUp.springify()} style={[styles.loginErrorText, { color: colors.error }]}>
                  {loginError}
                </Animated.Text>
              ) : null}
              <Animated.View entering={FadeInUp.delay(600).springify()}>
                <Pressable onPress={handleLogin} style={[styles.loginButton, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.loginButtonText, { color: colors.textLight }]}>
                    {t("login", language)}
                  </Text>
                </Pressable>
              </Animated.View>
            </>
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.staffImageWrapper}>
        <Image source={headerStaffBg} style={styles.staffBgImage} contentFit="cover" />
        <LinearGradient
          colors={["transparent", isDark ? "#050E3C" : "rgba(0,0,0,0.85)", isDark ? "#050E3C" : colors.background]}
          style={styles.staffGradientOverlay}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
        />
        <View style={[styles.staffOverlayContent, { paddingTop: topInset + 12 }]}>
          <View style={styles.staffHeaderRow}>
            <Pressable
              onPress={() => {
                haptic();
                router.back();
              }}
              style={styles.staffHeaderBtn}
            >
              <Ionicons
                name={isAr ? "chevron-forward" : "chevron-back"}
                size={24}
                color="#FFF"
              />
            </Pressable>
            <View style={styles.staffHeaderCenter}>
              <Text style={styles.staffHeaderTitle}>{t("latestOrders", language)}</Text>
              <Text style={styles.staffHeaderSub}>RIVA</Text>
            </View>
            <View style={[styles.staffHeaderRight, { flexDirection: isAr ? "row-reverse" : "row" }]}>
              {currentUser.isAdmin && (
                <Pressable
                  onPress={() => {
                    haptic();
                    setStaffModalVisible(true);
                  }}
                  style={styles.staffHeaderBtn}
                >
                  <Ionicons name="settings-outline" size={22} color="#FFF" />
                </Pressable>
              )}
              <Pressable onPress={handleLogout} style={styles.staffHeaderBtn}>
                <Ionicons name="log-out-outline" size={22} color="#FFF" />
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomInset + 20 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.dashboardSection}>
          <Text style={[styles.dashboardTitle, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
            {t("controlPanel", language)}
          </Text>

          <Animated.View entering={FadeInDown.delay(100).springify()}>
            <Pressable
              onPress={() => {
                haptic();
                setInboxSelectedPage(null);
                setInboxSelectedConv(null);
                setInboxModalVisible(true);
              }}
              style={[styles.dashboardCard, { backgroundColor: colors.card, borderColor: "#1877F2" + "40", shadowColor: "#1877F2", flexDirection: isAr ? "row-reverse" : "row" }]}
            >
              <View style={[styles.dashboardCardIcon, { backgroundColor: "#1877F2" + "25" }]}>
                <View>
                  <MaterialCommunityIcons name="message-text-outline" size={28} color="#1877F2" />
                  {inboxTotalUnread > 0 && (
                    <View style={styles.inboxBadge}>
                      <Text style={styles.inboxBadgeText}>{inboxTotalUnread > 99 ? "99+" : inboxTotalUnread}</Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={[styles.dashboardCardContent, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                <Text style={[styles.dashboardCardTitle, { color: colors.text }]}>
                  {isAr ? "البريد الوارد" : "Inbox"}
                </Text>
                <Text style={[styles.dashboardCardDesc, { color: colors.textSecondary }]}>
                  {isAr ? `${inboxConversations.length} محادثة • ${inboxTotalUnread} غير مقروءة` : `${inboxConversations.length} conversations • ${inboxTotalUnread} unread`}
                </Text>
              </View>
              <View style={{ alignItems: "center" }}>
                {inboxTotalUnread > 0 && (
                  <View style={[styles.inboxTotalBadge, { backgroundColor: colors.error }]}>
                    <Text style={styles.inboxTotalBadgeText}>{inboxTotalUnread}</Text>
                  </View>
                )}
                <Ionicons name={isAr ? "chevron-back" : "chevron-forward"} size={22} color={colors.textSecondary} />
              </View>
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(200).springify()}>
            <Pressable
              onPress={openModal}
              style={[styles.dashboardCard, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary, flexDirection: isAr ? "row-reverse" : "row" }]}
            >
              <View style={[styles.dashboardCardIcon, { backgroundColor: colors.primaryLight + "25" }]}>
                <Ionicons name="receipt-outline" size={28} color={colors.primary} />
              </View>
              <View style={[styles.dashboardCardContent, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                <Text style={[styles.dashboardCardTitle, { color: colors.text }]}>
                  {t("addNewOrderSection", language)}
                </Text>
                <Text style={[styles.dashboardCardDesc, { color: colors.textSecondary }]}>
                  {t("addOrderDesc", language)}
                </Text>
              </View>
              <Ionicons name={isAr ? "chevron-back" : "chevron-forward"} size={22} color={colors.textSecondary} />
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(200).springify()}>
            <Pressable
              onPress={() => {
                haptic();
                setSaleImageUri("");
                setSaleType("clothes");
                setSaleSize("");
                setSaleCustomSize("");
                loadExistingSales();
                setSaleModalVisible(true);
              }}
              style={[styles.dashboardCard, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary, flexDirection: isAr ? "row-reverse" : "row" }]}
            >
              <View style={[styles.dashboardCardIcon, { backgroundColor: colors.success + "25" }]}>
                <Ionicons name="storefront-outline" size={28} color={colors.success} />
              </View>
              <View style={[styles.dashboardCardContent, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                <Text style={[styles.dashboardCardTitle, { color: colors.text }]}>
                  {t("addDirectSale", language)}
                </Text>
                <Text style={[styles.dashboardCardDesc, { color: colors.textSecondary }]}>
                  {t("addDirectSaleDesc", language)}
                </Text>
              </View>
              <Ionicons name={isAr ? "chevron-back" : "chevron-forward"} size={22} color={colors.textSecondary} />
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(300).springify()}>
            <Pressable
              onPress={() => {
                haptic();
                setStoryImageUri("");
                setStoryCategory("womens_clothing");
                setStoryModalVisible(true);
              }}
              style={[styles.dashboardCard, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary, flexDirection: isAr ? "row-reverse" : "row" }]}
            >
              <View style={[styles.dashboardCardIcon, { backgroundColor: colors.info + "25" }]}>
                <Ionicons name="camera-outline" size={28} color={colors.info} />
              </View>
              <View style={[styles.dashboardCardContent, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                <Text style={[styles.dashboardCardTitle, { color: colors.text }]}>
                  {t("addStorySection", language)}
                </Text>
                <Text style={[styles.dashboardCardDesc, { color: colors.textSecondary }]}>
                  {t("addStoryDesc", language)}
                </Text>
              </View>
              <Ionicons name={isAr ? "chevron-back" : "chevron-forward"} size={22} color={colors.textSecondary} />
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(400).springify()}>
            <Pressable
              onPress={() => {
                haptic();
                setSearchQuery("");
                setOrdersPageVisible(true);
              }}
              style={[styles.dashboardCard, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary, flexDirection: isAr ? "row-reverse" : "row" }]}
            >
              <View style={[styles.dashboardCardIcon, { backgroundColor: colors.warning + "25" }]}>
                <Ionicons name="list-outline" size={28} color={colors.warning} />
              </View>
              <View style={[styles.dashboardCardContent, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                <Text style={[styles.dashboardCardTitle, { color: colors.text }]}>
                  {t("pinnedOrders", language)}
                </Text>
                <Text style={[styles.dashboardCardDesc, { color: colors.textSecondary }]}>
                  {t("pinnedOrdersDesc", language)}
                </Text>
              </View>
              <Ionicons name={isAr ? "chevron-back" : "chevron-forward"} size={22} color={colors.textSecondary} />
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(500).springify()}>
            <Pressable
              onPress={() => {
                haptic();
                setAccountingModalVisible(true);
                setAccountingCategoryDetail(null);
              }}
              style={[styles.dashboardCard, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary, flexDirection: isAr ? "row-reverse" : "row" }]}
            >
              <View style={[styles.dashboardCardIcon, { backgroundColor: colors.success + "25" }]}>
                <Ionicons name="calculator-outline" size={28} color={colors.success} />
              </View>
              <View style={[styles.dashboardCardContent, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                <Text style={[styles.dashboardCardTitle, { color: colors.text }]}>
                  {t("accounting", language)}
                </Text>
                <Text style={[styles.dashboardCardDesc, { color: colors.textSecondary }]}>
                  {t("accountingDesc", language)}
                </Text>
              </View>
              <Ionicons name={isAr ? "chevron-back" : "chevron-forward"} size={22} color={colors.textSecondary} />
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(600).springify()}>
            <Pressable
              onPress={() => {
                haptic();
                loadTrackedOrders();
                setShipmentModalVisible(true);
                setSelectedShipment(null);
              }}
              style={[styles.dashboardCard, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary, flexDirection: isAr ? "row-reverse" : "row" }]}
            >
              <View style={[styles.dashboardCardIcon, { backgroundColor: colors.info + "25" }]}>
                <Ionicons name="airplane-outline" size={28} color={colors.info} />
              </View>
              <View style={[styles.dashboardCardContent, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                <Text style={[styles.dashboardCardTitle, { color: colors.text }]}>
                  {t("shipmentClassification", language)}
                </Text>
                <Text style={[styles.dashboardCardDesc, { color: colors.textSecondary }]}>
                  {t("shipmentClassificationDesc", language)}
                </Text>
              </View>
              <Ionicons name={isAr ? "chevron-back" : "chevron-forward"} size={22} color={colors.textSecondary} />
            </Pressable>
          </Animated.View>

        </View>
      </ScrollView>

      <Modal
        visible={ordersPageVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setOrdersPageVisible(false)}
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
                  setOrdersPageVisible(false);
                }}
                style={styles.headerButton}
              >
                <Ionicons name={isAr ? "arrow-forward" : "arrow-back"} size={24} color={colors.textLight} />
              </Pressable>
              <Text style={[styles.headerTitle, { color: colors.textLight }]}>
                {t("pinnedOrders", language)}
              </Text>
              <View style={{ width: 40 }} />
            </View>
          </LinearGradient>

          <View style={[styles.searchBarContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
            <TextInput
              style={[styles.searchBarInput, { color: colors.text, textAlign: isAr ? "right" : "left" }]}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t("searchOrders", language)}
              placeholderTextColor={colors.textSecondary}
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>

          {!isOnline && (
            <View style={[styles.offlineBanner, { backgroundColor: colors.error + "15" }]}>
              <Ionicons name="cloud-offline-outline" size={18} color={colors.error} />
              <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 12, color: colors.error }}>
                {t("noInternet", language)}
              </Text>
            </View>
          )}

          <FlatList
            data={filteredOrders}
            renderItem={renderAdminItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: bottomInset + 20 },
            ]}
            scrollEnabled={true}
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
        </View>
      </Modal>

      <Modal
        visible={zoomImageUri !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomImageUri(null)}
      >
        <Pressable style={styles.zoomOverlay} onPress={() => setZoomImageUri(null)}>
          {zoomImageUri && (
            <Image source={{ uri: zoomImageUri }} style={styles.zoomImage} contentFit="contain" />
          )}
          <Pressable onPress={() => { haptic(); setZoomImageUri(null); }} style={styles.zoomCloseBtn}>
            <Ionicons name="close" size={28} color="#fff" />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showWelcome}
        transparent
        animationType="fade"
        onRequestClose={() => setShowWelcome(false)}
      >
        <View style={styles.welcomeOverlay}>
          <LinearGradient
            colors={["#4C1D95", "#7C3AED", "#D97706"]}
            style={styles.welcomeCard}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Animated.View entering={FadeInDown.delay(200).springify()} style={styles.welcomeContent}>
              <View style={styles.welcomeIconCircle}>
                <Ionicons name="star" size={40} color="#FBBF24" />
              </View>
              <Text style={styles.welcomeTitle}>
                {t("welcomeTitle", language)}
              </Text>
              <Text style={styles.welcomeSubtitle}>
                {t("welcomeSubtitle", language)}
              </Text>
              <Pressable
                onPress={() => {
                  haptic();
                  setShowWelcome(false);
                }}
                style={styles.welcomeButton}
              >
                <Text style={styles.welcomeButtonText}>
                  {t("welcomeButton", language)}
                </Text>
              </Pressable>
            </Animated.View>
          </LinearGradient>
        </View>
      </Modal>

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
                  resetForm();
                }}
                style={styles.headerButton}
              >
                <Ionicons name="close" size={24} color={colors.textLight} />
              </Pressable>
              <Text style={[styles.headerTitle, { color: colors.textLight }]}>
                {editingOrderId ? t("editOrder", language) : t("addNewOrder", language)}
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
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryContainer}
            >
              {IRAQ_PROVINCES.map((prov) => (
                <Pressable
                  key={prov}
                  onPress={() => {
                    haptic();
                    setFormProvince(prov);
                  }}
                  style={[
                    styles.categoryPill,
                    {
                      backgroundColor: formProvince === prov ? colors.primary : colors.card,
                      borderColor: formProvince === prov ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryPillText,
                      { color: formProvince === prov ? colors.textLight : colors.textSecondary },
                    ]}
                  >
                    {prov}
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
              {t("nearestPoint", language)} ({t("optional", language)})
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
              value={formNearestPoint}
              onChangeText={setFormNearestPoint}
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
              {t("customerPhone2", language)} ({t("optional", language)})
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
                    </View>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 4, paddingVertical: 2 }}
                    >
                      {SIZE_OPTIONS.map((sz) => (
                        <Pressable
                          key={sz}
                          onPress={() => {
                            haptic();
                            updateProduct(product.id, "size", sz);
                          }}
                          style={[
                            styles.sizePill,
                            {
                              backgroundColor: product.size === sz ? colors.primary : colors.background,
                              borderColor: product.size === sz ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.sizePillText,
                              { color: product.size === sz ? colors.textLight : colors.textSecondary },
                            ]}
                          >
                            {sz}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                    {product.size === "غير ذلك" && (
                      <TextInput
                        style={[
                          styles.formProductFieldInput,
                          {
                            backgroundColor: colors.background,
                            borderColor: colors.border,
                            color: colors.text,
                            textAlign: isAr ? "right" : "left",
                            marginTop: 4,
                          },
                        ]}
                        value={product.customSize || ""}
                        onChangeText={(v) => updateProduct(product.id, "customSize", v)}
                        placeholder={t("customSize", language)}
                        placeholderTextColor={colors.textSecondary}
                      />
                    )}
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

            <Text
              style={[
                styles.formLabel,
                { color: colors.text, textAlign: isAr ? "right" : "left" },
              ]}
            >
              {t("deliveryFee", language)}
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
              value={formDeliveryFee}
              onChangeText={setFormDeliveryFee}
              keyboardType="numeric"
              placeholderTextColor={colors.textSecondary}
            />

            <View
              style={[
                styles.totalsContainer,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={[styles.totalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                <Text style={[styles.totalItemLabel, { color: colors.textSecondary }]}>
                  {t("totalItems", language)}
                </Text>
                <Text style={[styles.totalItemValue, { color: colors.primary }]}>
                  {formTotalItems}
                </Text>
              </View>
              <View style={[styles.totalDividerH, { backgroundColor: colors.border }]} />
              <View style={[styles.totalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                <Text style={[styles.totalItemLabel, { color: colors.textSecondary }]}>
                  {t("deliveryFee", language)}
                </Text>
                <Text style={[styles.totalItemValue, { color: colors.primary }]}>
                  {parseInt(formDeliveryFee) || 0}
                </Text>
              </View>
              <View style={[styles.totalDividerH, { backgroundColor: colors.border }]} />
              <View style={[styles.totalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                <Text style={[styles.totalItemLabel, { color: colors.textSecondary, fontFamily: "Poppins_700Bold" as const }]}>
                  {t("totalCost", language)}
                </Text>
                <Text style={[styles.totalItemValue, { color: colors.primary, fontSize: 22, fontFamily: "Poppins_700Bold" as const }]}>
                  {formTotalCostBeforeDiscount}
                </Text>
              </View>
              <View style={[styles.totalDividerH, { backgroundColor: colors.border }]} />
              <View style={[styles.totalsRow, { flexDirection: isAr ? "row-reverse" : "row", alignItems: "center" }]}>
                <Text style={[styles.totalItemLabel, { color: "#F472B6" }]}>
                  {t("discount", language)}
                </Text>
                <TextInput
                  style={[styles.discountInput, { color: "#F472B6", borderColor: "#F472B6" + "40", backgroundColor: "#F472B6" + "10" }]}
                  keyboardType="numeric"
                  value={formDiscount}
                  onChangeText={setFormDiscount}
                  placeholder="0"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
              {formDiscountValue > 0 && (
                <>
                  <View style={[styles.totalDividerH, { backgroundColor: "#F472B6" + "30" }]} />
                  <View style={[styles.totalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                    <Text style={[styles.totalItemLabel, { color: "#F472B6", fontFamily: "Poppins_700Bold" as const }]}>
                      {t("totalAfterDiscount", language)}
                    </Text>
                    <Text style={[styles.totalItemValue, { color: "#F472B6", fontSize: 22, fontFamily: "Poppins_700Bold" as const }]}>
                      {formTotalCost}
                    </Text>
                  </View>
                </>
              )}
            </View>

            <Text
              style={[
                styles.formLabel,
                { color: colors.text, textAlign: isAr ? "right" : "left" },
              ]}
            >
              {t("accountScreenshot", language)} ({t("required", language)})
            </Text>
            <Text
              style={[
                styles.formLabel,
                { color: colors.textSecondary, textAlign: isAr ? "right" : "left", fontSize: 12, marginTop: 0 },
              ]}
            >
              {t("selectPlatform", language)}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryContainer}
            >
              {PLATFORM_OPTIONS.map((plat) => (
                <Pressable
                  key={plat.key}
                  onPress={() => {
                    haptic();
                    setFormAccountPlatform(formAccountPlatform === plat.key ? "" : plat.key);
                  }}
                  style={[
                    styles.categoryPill,
                    {
                      backgroundColor:
                        formAccountPlatform === plat.key
                          ? colors.primary
                          : colors.card,
                      borderColor:
                        formAccountPlatform === plat.key
                          ? colors.primary
                          : colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={plat.icon}
                    size={18}
                    color={
                      formAccountPlatform === plat.key
                        ? colors.textLight
                        : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.categoryPillText,
                      {
                        color:
                          formAccountPlatform === plat.key
                            ? colors.textLight
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    {t(plat.label as any, language)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {formAccountPlatform ? (
              <Pressable
                onPress={pickAccountScreenshot}
                style={[styles.imagePickerButton, { borderColor: colors.primary, backgroundColor: colors.primaryLight + "15", marginTop: 8 }]}
              >
                {formAccountScreenshot ? (
                  <Image source={{ uri: formAccountScreenshot }} style={styles.pickedImageSmall} contentFit="cover" />
                ) : (
                  <View style={styles.imagePickerPlaceholderSmall}>
                    <Ionicons name="camera-outline" size={28} color={colors.primary} />
                    <Text style={[styles.imagePickerText, { color: colors.primary }]}>
                      {t("addImage", language)}
                    </Text>
                  </View>
                )}
              </Pressable>
            ) : null}

            <Pressable
              onPress={submitOrder}
              style={[styles.submitButton, { backgroundColor: colors.primary }]}
            >
              <Text
                style={[styles.submitButtonText, { color: colors.textLight }]}
              >
                {editingOrderId ? t("updateOrder", language) : t("addNewOrder", language)}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={staffModalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => {
          setStaffModalVisible(false);
          setAddStaffMode(false);
        }}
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
                  setStaffModalVisible(false);
                  setAddStaffMode(false);
                }}
                style={styles.headerButton}
              >
                <Ionicons name="close" size={24} color={colors.textLight} />
              </Pressable>
              <Text style={[styles.headerTitle, { color: colors.textLight }]}>
                {t("staffManagement", language)}
              </Text>
              <View style={{ width: 40 }} />
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={[styles.formContent, { paddingBottom: bottomInset + 40 }]}
            showsVerticalScrollIndicator={false}
          >
            {staffMembers.map((staff) => (
              <View key={staff.id}>
                <View
                  style={[
                    styles.staffCard,
                    { backgroundColor: colors.card, borderColor: colors.border, flexDirection: isAr ? "row-reverse" : "row" },
                  ]}
                >
                  <View style={[styles.staffCardIcon, { backgroundColor: colors.primaryLight + "25" }]}>
                    <Ionicons
                      name={staff.isAdmin ? "shield-checkmark" : "person"}
                      size={22}
                      color={colors.primary}
                    />
                  </View>
                  <View style={[styles.staffCardInfo, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                    <Text style={[styles.staffCardName, { color: colors.text }]}>
                      {staff.username}
                    </Text>
                    <Text style={[styles.staffCardEmail, { color: colors.textSecondary }]}>
                      {staff.isAdmin ? "Admin" : t("addStaff", language).split(" ")[0]}
                    </Text>
                    {!staff.isAdmin && staff.assignedPageId && INBOX_PAGE_MAP[staff.assignedPageId] && (
                      <View style={{ flexDirection: isAr ? "row-reverse" : "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                        <MaterialCommunityIcons name={INBOX_PAGE_MAP[staff.assignedPageId].icon as any} size={14} color={INBOX_PAGE_MAP[staff.assignedPageId].color} />
                        <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: INBOX_PAGE_MAP[staff.assignedPageId].color }}>
                          {isAr ? INBOX_PAGE_MAP[staff.assignedPageId].nameAr : INBOX_PAGE_MAP[staff.assignedPageId].nameEn}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={{ flexDirection: isAr ? "row-reverse" : "row", gap: 8, alignItems: "center" }}>
                    {currentUser?.isAdmin && !staff.isAdmin && (
                      <Pressable
                        onPress={() => { haptic(); setAssignPageStaffId(assignPageStaffId === staff.id ? null : staff.id); }}
                        style={[styles.staffRemoveBtn, { borderColor: "#1877F2" + "30", backgroundColor: "#1877F2" + "10" }]}
                      >
                        <MaterialCommunityIcons name="message-cog-outline" size={18} color="#1877F2" />
                      </Pressable>
                    )}
                    {currentUser && staff.id !== currentUser.id && (
                      <Pressable
                        onPress={() => handleRemoveStaff(staff.id)}
                        style={styles.staffRemoveBtn}
                      >
                        <Ionicons name="trash-outline" size={20} color={colors.error} />
                      </Pressable>
                    )}
                  </View>
                </View>
                {assignPageStaffId === staff.id && (
                  <View style={{ backgroundColor: colors.card, marginTop: -8, marginBottom: 12, borderRadius: 12, borderWidth: 1, borderColor: "#1877F2" + "30", padding: 12 }}>
                    <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 12, color: colors.text, textAlign: isAr ? "right" : "left", marginBottom: 8 }}>
                      {isAr ? "تخصيص بيج للموظف:" : "Assign page to staff:"}
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      <Pressable
                        onPress={() => { haptic(); handleAssignPage(staff.id, undefined); }}
                        style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: !staff.assignedPageId ? colors.error : colors.border, backgroundColor: !staff.assignedPageId ? colors.error + "15" : colors.background }}
                      >
                        <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 11, color: !staff.assignedPageId ? colors.error : colors.textSecondary }}>
                          {isAr ? "بدون بيج" : "No page"}
                        </Text>
                      </Pressable>
                      {Object.entries(INBOX_PAGE_MAP).map(([pid, info]) => (
                        <Pressable
                          key={pid}
                          onPress={() => { haptic(); handleAssignPage(staff.id, pid); }}
                          style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: staff.assignedPageId === pid ? info.color : colors.border, backgroundColor: staff.assignedPageId === pid ? info.color + "15" : colors.background }}
                        >
                          <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 11, color: staff.assignedPageId === pid ? info.color : colors.textSecondary }}>
                            {isAr ? info.nameAr : info.nameEn}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            ))}

            {staffMembers.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {t("noStaff", language)}
                </Text>
              </View>
            )}

            {addStaffMode ? (
              <View style={[styles.addStaffForm, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.loginFieldLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
                  {t("username", language)}
                </Text>
                <TextInput
                  style={[styles.loginInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left" }]}
                  value={newStaffUsername}
                  onChangeText={setNewStaffUsername}
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize="none"
                />
                <Text style={[styles.loginFieldLabel, { color: colors.text, textAlign: isAr ? "right" : "left", marginTop: 12 }]}>
                  {t("password", language)}
                </Text>
                <TextInput
                  style={[styles.loginInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left" }]}
                  value={newStaffPassword}
                  onChangeText={setNewStaffPassword}
                  secureTextEntry
                  placeholderTextColor={colors.textSecondary}
                />
                <View style={[styles.addStaffActions, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                  <Pressable
                    onPress={() => {
                      haptic();
                      setAddStaffMode(false);
                      setNewStaffUsername("");
                      setNewStaffPassword("");
                    }}
                    style={[styles.addStaffActionBtn, { backgroundColor: colors.border }]}
                  >
                    <Text style={[styles.addStaffActionText, { color: colors.text }]}>
                      {t("cancel", language)}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleAddStaff}
                    style={[styles.addStaffActionBtn, { backgroundColor: colors.primary }]}
                  >
                    <Text style={[styles.addStaffActionText, { color: colors.textLight }]}>
                      {t("addStaff", language)}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => {
                  haptic();
                  setAddStaffMode(true);
                }}
                style={[styles.addStaffButton, { borderColor: colors.primary, backgroundColor: colors.primaryLight + "15" }]}
              >
                <Ionicons name="person-add-outline" size={20} color={colors.primary} />
                <Text style={[styles.addProductButtonText, { color: colors.primary }]}>
                  {t("addStaff", language)}
                </Text>
              </Pressable>
            )}

            {currentUser?.isAdmin && (
              <View style={{ marginTop: 24, gap: 10 }}>
                <Text style={{ fontSize: 16, fontFamily: "Poppins_600SemiBold", color: colors.text, textAlign: isAr ? "right" : "left", marginBottom: 4 }}>
                  {isAr ? "النسخ الاحتياطي والمزامنة" : "Backup & Sync"}
                </Text>

                <View style={[styles.syncStatusCard, { backgroundColor: isOnline ? colors.success + "10" : colors.error + "10", borderColor: isOnline ? colors.success + "30" : colors.error + "30" }]}>
                  <View style={{ flexDirection: isAr ? "row-reverse" : "row", alignItems: "center", gap: 8 }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: isOnline ? colors.success : colors.error }} />
                    <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13, color: isOnline ? colors.success : colors.error }}>
                      {isOnline ? t("onlineMode", language) : t("offlineMode", language)}
                    </Text>
                  </View>
                  {lastSyncTime && (
                    <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: colors.textSecondary, textAlign: isAr ? "right" : "left", marginTop: 4 }}>
                      {t("lastSync", language)}: {formatSyncTime(lastSyncTime)}
                    </Text>
                  )}
                  {!lastSyncTime && (
                    <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: colors.textSecondary, textAlign: isAr ? "right" : "left", marginTop: 4 }}>
                      {t("neverSynced", language)}
                    </Text>
                  )}
                </View>

                <Pressable
                  onPress={handleQuickSync}
                  disabled={isSyncing || !isOnline}
                  style={[styles.addStaffButton, { borderColor: isSyncing ? colors.textSecondary : colors.primary, backgroundColor: isSyncing ? colors.textSecondary + "10" : colors.primary + "15", opacity: !isOnline ? 0.5 : 1 }]}
                >
                  <Ionicons name={isSyncing ? "sync" : "sync-outline"} size={20} color={isSyncing ? colors.textSecondary : colors.primary} />
                  <Text style={[styles.addProductButtonText, { color: isSyncing ? colors.textSecondary : colors.primary }]}>
                    {isSyncing ? t("syncing", language) : t("syncNow", language)}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleBackupData}
                  style={[styles.addStaffButton, { borderColor: colors.success, backgroundColor: colors.success + "15" }]}
                >
                  <Ionicons name="cloud-upload-outline" size={20} color={colors.success} />
                  <Text style={[styles.addProductButtonText, { color: colors.success }]}>
                    {isAr ? "نسخ احتياطي للبيانات" : "Backup Data"}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleRestoreData}
                  style={[styles.addStaffButton, { borderColor: colors.info, backgroundColor: colors.info + "15" }]}
                >
                  <Ionicons name="cloud-download-outline" size={20} color={colors.info} />
                  <Text style={[styles.addProductButtonText, { color: colors.info }]}>
                    {isAr ? "استعادة البيانات" : "Restore Data"}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleExportCSV}
                  style={[styles.addStaffButton, { borderColor: colors.warning, backgroundColor: colors.warning + "15" }]}
                >
                  <Ionicons name="download-outline" size={20} color={colors.warning} />
                  <Text style={[styles.addProductButtonText, { color: colors.warning }]}>
                    {t("exportOrders", language)}
                  </Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={saleModalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setSaleModalVisible(false)}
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
                  setSaleModalVisible(false);
                }}
                style={styles.headerButton}
              >
                <Ionicons name="close" size={24} color={colors.textLight} />
              </Pressable>
              <Text style={[styles.headerTitle, { color: colors.textLight }]}>
                {t("addDirectSale", language)}
              </Text>
              <View style={{ width: 40 }} />
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={[styles.formContent, { paddingBottom: bottomInset + 40 }]}
            showsVerticalScrollIndicator={false}
          >
            <Pressable
              onPress={pickSaleImage}
              style={[styles.imagePickerButton, { borderColor: colors.primary, backgroundColor: colors.primaryLight + "15" }]}
            >
              {saleImages.length > 0 ? (
                <View style={{ width: "100%", height: 200 }}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 8 }}>
                    {saleImages.map((uri, idx) => (
                      <View key={idx} style={{ position: "relative" }}>
                        <Image source={{ uri }} style={{ width: 140, height: 184, borderRadius: 12 }} contentFit="cover" />
                        <Pressable
                          onPress={() => { haptic(); setSaleImages(prev => prev.filter((_, i) => i !== idx)); }}
                          style={{ position: "absolute", top: 4, right: 4, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 12, width: 24, height: 24, alignItems: "center", justifyContent: "center" }}
                        >
                          <Ionicons name="close" size={14} color="#FFF" />
                        </Pressable>
                      </View>
                    ))}
                    <Pressable onPress={pickSaleImage} style={{ width: 80, height: 184, borderRadius: 12, borderWidth: 1, borderColor: colors.primary, borderStyle: "dashed", alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryLight + "10" }}>
                      <Ionicons name="add" size={28} color={colors.primary} />
                      <Text style={{ fontSize: 10, fontFamily: "Poppins_500Medium", color: colors.primary, marginTop: 4 }}>{saleImages.length}</Text>
                    </Pressable>
                  </ScrollView>
                </View>
              ) : (
                <View style={styles.imagePickerPlaceholder}>
                  <Ionicons name="images-outline" size={40} color={colors.primary} />
                  <Text style={[styles.imagePickerText, { color: colors.primary }]}>
                    {t("addImage", language)}
                  </Text>
                </View>
              )}
            </Pressable>

            <Text style={[styles.formLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
              {t("saleType", language)}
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
                    setSaleType(cat.key);
                  }}
                  style={[
                    styles.categoryPill,
                    {
                      backgroundColor: saleType === cat.key ? colors.primary : colors.card,
                      borderColor: saleType === cat.key ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={cat.icon}
                    size={18}
                    color={saleType === cat.key ? colors.textLight : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.categoryPillText,
                      { color: saleType === cat.key ? colors.textLight : colors.textSecondary },
                    ]}
                  >
                    {t(cat.key as any, language)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={[styles.formLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
              {t("size", language)}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 4, paddingVertical: 2 }}
            >
              {SIZE_OPTIONS.map((sz) => (
                <Pressable
                  key={sz}
                  onPress={() => {
                    haptic();
                    setSaleSize(sz);
                  }}
                  style={[
                    styles.sizePill,
                    {
                      backgroundColor: saleSize === sz ? colors.primary : colors.card,
                      borderColor: saleSize === sz ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.sizePillText,
                      { color: saleSize === sz ? colors.textLight : colors.textSecondary },
                    ]}
                  >
                    {sz}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            {saleSize === "غير ذلك" && (
              <TextInput
                style={[styles.formInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left", marginTop: 8 }]}
                value={saleCustomSize}
                onChangeText={setSaleCustomSize}
                placeholder={isAr ? "ادخل القياس" : "Enter size"}
                placeholderTextColor={colors.textSecondary}
              />
            )}

            <Text style={[styles.formLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
              {t("price", language)}
            </Text>
            <TextInput
              style={[styles.formInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left" }]}
              value={salePrice}
              onChangeText={setSalePrice}
              placeholder={isAr ? "ادخل السعر (اختياري)" : "Enter price (optional)"}
              placeholderTextColor={colors.textSecondary}
              keyboardType="numeric"
            />

            <Pressable
              onPress={submitDirectSale}
              style={[styles.submitButton, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.submitButtonText, { color: colors.textLight }]}>
                {t("addDirectSale", language)}
              </Text>
            </Pressable>

            {existingSales.length > 0 && (
              <View style={{ marginTop: 24 }}>
                <View style={[styles.invoiceCaptureDivider, { marginBottom: 16 }]} />
                <Text style={[styles.sectionLabel, { color: colors.text, textAlign: isAr ? "right" : "left", marginBottom: 12 }]}>
                  {t("directSales", language)} ({existingSales.length})
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 4, marginBottom: 14 }}>
                  {[{ key: "all", icon: "view-grid-outline" as const }, ...ORDER_CATEGORIES].map((cat) => {
                    const count = cat.key === "all" ? existingSales.length : existingSales.filter(s => (s.category || s.title) === cat.key || (!s.category && s.title === t(cat.key as any, language))).length;
                    if (cat.key !== "all" && count === 0) return null;
                    const isActive = saleCategoryFilter === cat.key;
                    return (
                      <Pressable
                        key={cat.key}
                        onPress={() => { haptic(); setSaleCategoryFilter(cat.key); }}
                        style={[styles.categoryPill, { backgroundColor: isActive ? colors.primary : colors.card, borderColor: isActive ? colors.primary : colors.border }]}
                      >
                        <MaterialCommunityIcons name={cat.icon} size={16} color={isActive ? colors.textLight : colors.textSecondary} />
                        <Text style={[styles.categoryPillText, { color: isActive ? colors.textLight : colors.textSecondary, fontSize: 11 }]}>
                          {cat.key === "all" ? (isAr ? "الكل" : "All") : t(cat.key as any, language)}
                        </Text>
                        <Text style={{ fontSize: 10, fontFamily: "Poppins_700Bold", color: isActive ? colors.textLight : colors.primary }}>{count}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {(saleCategoryFilter === "all" ? ORDER_CATEGORIES : ORDER_CATEGORIES.filter(c => c.key === saleCategoryFilter)).map((cat) => {
                  const catSales = existingSales.filter(s => (s.category || s.title) === cat.key || (!s.category && s.title === t(cat.key as any, language)));
                  if (catSales.length === 0) return null;
                  const catInfo = ORDER_CATEGORIES.find(c => c.key === cat.key);
                  return (
                    <View key={cat.key} style={{ marginBottom: 18 }}>
                      <View style={{ flexDirection: isAr ? "row-reverse" : "row", alignItems: "center", gap: 8, marginBottom: 10, paddingHorizontal: 4 }}>
                        <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.primaryLight + "20", alignItems: "center", justifyContent: "center" }}>
                          <MaterialCommunityIcons name={catInfo?.icon || "package-variant-closed"} size={18} color={colors.primary} />
                        </View>
                        <Text style={{ fontSize: 14, fontFamily: "Poppins_600SemiBold", color: colors.text }}>
                          {t(cat.key as any, language)}
                        </Text>
                        <View style={{ backgroundColor: colors.primary + "20", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                          <Text style={{ fontSize: 11, fontFamily: "Poppins_600SemiBold", color: colors.primary }}>{catSales.length}</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 10 }}>
                        {catSales.map((sale) => {
                          const cardW = (width - 64) / 2;
                          return (
                            <View key={sale.id} style={{ width: cardW, borderRadius: 12, overflow: "hidden", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
                              <Image source={{ uri: sale.imageUri }} style={{ width: cardW, height: cardW * (4/3) }} contentFit="cover" />
                              <Pressable
                                onPress={() => {
                                  haptic();
                                  Alert.alert(
                                    isAr ? "حذف المنتج" : "Delete Item",
                                    isAr ? "هل تريد حذف هذا المنتج من البيع المباشر؟" : "Delete this item from direct sales?",
                                    [
                                      { text: t("cancel", language), style: "cancel" },
                                      { text: t("delete", language), style: "destructive", onPress: () => deleteExistingSale(sale.id) },
                                    ]
                                  );
                                }}
                                style={{ position: "absolute", top: 4, left: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" }}
                              >
                                <Ionicons name="close" size={14} color="#FFF" />
                              </Pressable>
                              <View style={{ padding: 8, gap: 3 }}>
                                {sale.price && sale.price !== "0" ? (
                                  <Text style={{ fontSize: 12, fontFamily: "Poppins_700Bold", color: colors.primary, textAlign: "right" }}>
                                    {Number(sale.price).toLocaleString()} {t("dinar", language)}
                                  </Text>
                                ) : null}
                                {sale.size ? (
                                  <Text style={{ fontSize: 11, fontFamily: "Poppins_500Medium", color: colors.textSecondary, textAlign: "right" }} numberOfLines={1}>
                                    {sale.size}
                                  </Text>
                                ) : null}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
                {(() => {
                  const uncategorized = existingSales.filter(s => {
                    if (s.category) return !ORDER_CATEGORIES.some(c => c.key === s.category);
                    return !ORDER_CATEGORIES.some(c => t(c.key as any, language) === s.title);
                  });
                  if (uncategorized.length === 0) return null;
                  return (
                    <View style={{ marginBottom: 18 }}>
                      <View style={{ flexDirection: isAr ? "row-reverse" : "row", alignItems: "center", gap: 8, marginBottom: 10, paddingHorizontal: 4 }}>
                        <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.textSecondary + "20", alignItems: "center", justifyContent: "center" }}>
                          <MaterialCommunityIcons name="package-variant-closed" size={18} color={colors.textSecondary} />
                        </View>
                        <Text style={{ fontSize: 14, fontFamily: "Poppins_600SemiBold", color: colors.text }}>
                          {isAr ? "أخرى" : "Other"}
                        </Text>
                        <View style={{ backgroundColor: colors.textSecondary + "20", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                          <Text style={{ fontSize: 11, fontFamily: "Poppins_600SemiBold", color: colors.textSecondary }}>{uncategorized.length}</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 10 }}>
                        {uncategorized.map((sale) => {
                          const cardW = (width - 64) / 2;
                          return (
                            <View key={sale.id} style={{ width: cardW, borderRadius: 12, overflow: "hidden", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
                              <Image source={{ uri: sale.imageUri }} style={{ width: cardW, height: cardW }} contentFit="cover" />
                              <Pressable
                                onPress={() => {
                                  haptic();
                                  Alert.alert(
                                    isAr ? "حذف المنتج" : "Delete Item",
                                    isAr ? "هل تريد حذف هذا المنتج من البيع المباشر؟" : "Delete this item from direct sales?",
                                    [
                                      { text: t("cancel", language), style: "cancel" },
                                      { text: t("delete", language), style: "destructive", onPress: () => deleteExistingSale(sale.id) },
                                    ]
                                  );
                                }}
                                style={{ position: "absolute", top: 4, left: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" }}
                              >
                                <Ionicons name="close" size={14} color="#FFF" />
                              </Pressable>
                              <View style={{ padding: 8, gap: 3 }}>
                                {sale.size ? (
                                  <Text style={{ fontSize: 11, fontFamily: "Poppins_500Medium", color: colors.textSecondary, textAlign: "right" }} numberOfLines={1}>
                                    {sale.size}
                                  </Text>
                                ) : null}
                                {sale.price && sale.price !== "0" ? (
                                  <Text style={{ fontSize: 12, fontFamily: "Poppins_700Bold", color: colors.primary, textAlign: "right" }}>
                                    {sale.price} {t("dinar", language)}
                                  </Text>
                                ) : null}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  );
                })()}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={storyModalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setStoryModalVisible(false)}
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
                  setStoryModalVisible(false);
                }}
                style={styles.headerButton}
              >
                <Ionicons name="close" size={24} color={colors.textLight} />
              </Pressable>
              <Text style={[styles.headerTitle, { color: colors.textLight }]}>
                {t("addStorySection", language)}
              </Text>
              <View style={{ width: 40 }} />
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={[styles.formContent, { paddingBottom: bottomInset + 40 }]}
            showsVerticalScrollIndicator={false}
          >
            <Pressable
              onPress={pickStoryImage}
              style={[styles.imagePickerButton, { borderColor: colors.primary, backgroundColor: colors.primaryLight + "15" }]}
            >
              {storyImageUri ? (
                <Image source={{ uri: storyImageUri }} style={styles.pickedImage} contentFit="cover" />
              ) : (
                <View style={styles.imagePickerPlaceholder}>
                  <Ionicons name="camera-outline" size={40} color={colors.primary} />
                  <Text style={[styles.imagePickerText, { color: colors.primary }]}>
                    {t("addImage", language)}
                  </Text>
                </View>
              )}
            </Pressable>

            <Text style={[styles.formLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
              {t("selectCategory", language)}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryContainer}
            >
              {STORY_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat.key}
                  onPress={() => {
                    haptic();
                    setStoryCategory(cat.key);
                  }}
                  style={[
                    styles.categoryPill,
                    {
                      backgroundColor: storyCategory === cat.key ? colors.primary : colors.card,
                      borderColor: storyCategory === cat.key ? colors.primary : colors.border,
                    },
                  ]}
                >
                  {cat.iconSet === "mci" ? (
                    <MaterialCommunityIcons
                      name={cat.icon as any}
                      size={18}
                      color={storyCategory === cat.key ? colors.textLight : colors.textSecondary}
                    />
                  ) : (
                    <Ionicons
                      name={cat.icon as any}
                      size={18}
                      color={storyCategory === cat.key ? colors.textLight : colors.textSecondary}
                    />
                  )}
                  <Text
                    style={[
                      styles.categoryPillText,
                      { color: storyCategory === cat.key ? colors.textLight : colors.textSecondary },
                    ]}
                  >
                    {t(cat.labelKey as any, language)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={trackingModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTrackingModalVisible(false)}
      >
        <View style={styles.deleteOverlay}>
          <View style={[styles.deleteDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.deleteDialogTitle, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
              {t("addTrackingNumber", language)}
            </Text>
            <TextInput
              style={[styles.formInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left", marginVertical: 12 }]}
              value={trackingInput}
              onChangeText={setTrackingInput}
              placeholder={t("enterTracking", language)}
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="characters"
            />
            <View style={[styles.deleteDialogActions, { flexDirection: isAr ? "row-reverse" : "row" }]}>
              <Pressable onPress={() => { haptic(); setTrackingModalVisible(false); }} style={[styles.deleteDialogButton, { backgroundColor: colors.border }]}>
                <Text style={[styles.deleteDialogButtonText, { color: colors.text }]}>{t("cancel", language)}</Text>
              </Pressable>
              <Pressable onPress={submitTracking} style={[styles.deleteDialogButton, { backgroundColor: colors.primary }]}>
                <Text style={[styles.deleteDialogButtonText, { color: colors.textLight }]}>{t("addOrder", language)}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={statusModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusModalVisible(false)}
      >
        <View style={styles.deleteOverlay}>
          <View style={[styles.deleteDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.deleteDialogTitle, { color: colors.text, textAlign: "center" }]}>
              {t("updateOrderStatus", language)}
            </Text>
            <View style={{ gap: 12, marginTop: 16 }}>
              <Pressable
                onPress={() => setOrderStatus("received")}
                style={[styles.statusOptionBtn, { backgroundColor: colors.success + "15", borderColor: colors.success + "40" }]}
              >
                <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                <Text style={[styles.statusOptionText, { color: colors.success }]}>{t("orderReceived", language)}</Text>
              </Pressable>
              <Pressable
                onPress={() => setOrderStatus("cancelled")}
                style={[styles.statusOptionBtn, { backgroundColor: colors.error + "15", borderColor: colors.error + "40" }]}
              >
                <Ionicons name="close-circle" size={24} color={colors.error} />
                <Text style={[styles.statusOptionText, { color: colors.error }]}>{t("orderCancelled", language)}</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => { haptic(); setStatusModalVisible(false); }} style={[styles.deleteDialogButton, { backgroundColor: colors.border, marginTop: 16 }]}>
              <Text style={[styles.deleteDialogButtonText, { color: colors.text }]}>{t("cancel", language)}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={receivedConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setReceivedConfirmVisible(false)}
      >
        <View style={styles.deleteOverlay}>
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.summaryTitle, { color: colors.primary }]}>
              {t("receivedItemsManual", language)}
            </Text>
            {receivedOrder && (
              <>
                <Text style={[styles.summaryOrderNum, { color: colors.text }]}>
                  #{String(receivedOrder.orderNumber || 0).padStart(3, "0")}
                </Text>
                <View style={[styles.receivedSummaryBox, { backgroundColor: colors.primaryLight + "15", borderColor: colors.border }]}>
                  <View style={[styles.summaryTotalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                    <Text style={[styles.summaryTotalLabel, { color: colors.textSecondary }]}>{t("totalItems", language)}:</Text>
                    <View style={{ flexDirection: isAr ? "row-reverse" : "row", alignItems: "center", gap: 12 }}>
                      <Pressable onPress={() => { haptic(); setReceivedItemCount(Math.max(0, receivedItemCount - 1)); }} style={[styles.counterBtn, { backgroundColor: colors.error + "20" }]}>
                        <Ionicons name="remove" size={20} color={colors.error} />
                      </Pressable>
                      <Text style={[styles.summaryTotalValue, { color: colors.primary, minWidth: 40, textAlign: "center" }]}>{receivedItemCount}</Text>
                      <Pressable onPress={() => { haptic(); setReceivedItemCount(receivedItemCount + 1); }} style={[styles.counterBtn, { backgroundColor: colors.success + "20" }]}>
                        <Ionicons name="add" size={20} color={colors.success} />
                      </Pressable>
                    </View>
                  </View>
                  <View style={[styles.summaryTotalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                    <Text style={[styles.summaryTotalLabel, { color: colors.textSecondary }]}>{t("totalCost", language)}:</Text>
                    <Text style={[styles.summaryTotalValue, { color: colors.primary }]}>{receivedOrder.totalCost}</Text>
                  </View>
                  <View style={[styles.summaryTotalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                    <Text style={[styles.summaryTotalLabel, { color: colors.textSecondary }]}>{t("accountingAmount", language)}:</Text>
                    <Text style={[styles.summaryTotalValue, { color: colors.success, fontSize: 22 }]}>{receivedItemCount * 500}</Text>
                  </View>
                </View>
              </>
            )}
            <View style={[styles.deleteDialogActions, { flexDirection: isAr ? "row-reverse" : "row", marginTop: 16 }]}>
              <Pressable onPress={() => { haptic(); setReceivedConfirmVisible(false); }} style={[styles.deleteDialogButton, { backgroundColor: colors.border }]}>
                <Text style={[styles.deleteDialogButtonText, { color: colors.text }]}>{t("cancel", language)}</Text>
              </Pressable>
              <Pressable onPress={confirmReceived} style={[styles.deleteDialogButton, { backgroundColor: colors.success }]}>
                <Text style={[styles.deleteDialogButtonText, { color: colors.textLight }]}>{t("confirm", language)}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={actionsMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setActionsMenuVisible(false)}
      >
        <View style={styles.deleteOverlay}>
          <View style={[styles.deleteDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.deleteDialogTitle, { color: colors.text, textAlign: "center" }]}>
              {t("actionsMenu", language)}
            </Text>
            {actionsMenuOrder && (
              <Text style={{ color: colors.primary, textAlign: "center", fontFamily: "Poppins_600SemiBold", fontSize: 14, marginTop: 4 }}>
                #{String(actionsMenuOrder.orderNumber || 0).padStart(3, "0")}
              </Text>
            )}
            <View style={{ gap: 10, marginTop: 16 }}>
              {actionsMenuOrder && !actionsMenuOrder.trackingNumber && (
                <Pressable
                  onPress={() => { haptic(); setActionsMenuVisible(false); handleAddTracking(actionsMenuOrder.id); }}
                  style={[styles.statusOptionBtn, { backgroundColor: colors.info + "12", borderColor: colors.info + "30" }]}
                >
                  <Ionicons name="barcode-outline" size={22} color={colors.info} />
                  <Text style={[styles.statusOptionText, { color: colors.info, fontSize: 14 }]}>{t("addTrackingNumber", language)}</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => { haptic(); if (actionsMenuOrder) handleReplaceItems(actionsMenuOrder); }}
                style={[styles.statusOptionBtn, { backgroundColor: colors.warning + "12", borderColor: colors.warning + "30" }]}
              >
                <Ionicons name="swap-horizontal-outline" size={22} color={colors.warning} />
                <Text style={[styles.statusOptionText, { color: colors.warning, fontSize: 14 }]}>{t("replaceItems", language)}</Text>
              </Pressable>
              <Pressable
                onPress={() => { haptic(); setActionsMenuVisible(false); if (actionsMenuOrder) handleChangeStatus(actionsMenuOrder); }}
                style={[styles.statusOptionBtn, { backgroundColor: colors.success + "12", borderColor: colors.success + "30" }]}
              >
                <Ionicons name="checkmark-done-outline" size={22} color={colors.success} />
                <Text style={[styles.statusOptionText, { color: colors.success, fontSize: 14 }]}>{t("updateOrderStatus", language)}</Text>
              </Pressable>
              <Pressable
                onPress={() => { haptic(); setActionsMenuVisible(false); if (actionsMenuOrder) { setWhatsappTemplateOrder(actionsMenuOrder); setWhatsappTemplateVisible(true); } }}
                style={[styles.statusOptionBtn, { backgroundColor: "#25D366" + "12", borderColor: "#25D366" + "30" }]}
              >
                <Ionicons name="logo-whatsapp" size={22} color="#25D366" />
                <Text style={[styles.statusOptionText, { color: "#25D366", fontSize: 14 }]}>{t("whatsappTemplates", language)}</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => { haptic(); setActionsMenuVisible(false); }} style={[styles.deleteDialogButton, { backgroundColor: colors.border, marginTop: 16 }]}>
              <Text style={[styles.deleteDialogButtonText, { color: colors.text }]}>{t("cancel", language)}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={whatsappTemplateVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setWhatsappTemplateVisible(false)}
      >
        <View style={styles.deleteOverlay}>
          <View style={[styles.deleteDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={{ alignItems: "center", marginBottom: 12 }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "#25D366" + "20", alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
                <Ionicons name="logo-whatsapp" size={28} color="#25D366" />
              </View>
              <Text style={[styles.deleteDialogTitle, { color: colors.text, textAlign: "center" }]}>
                {t("whatsappTemplates", language)}
              </Text>
              {whatsappTemplateOrder && (
                <Text style={{ color: colors.primary, textAlign: "center", fontFamily: "Poppins_600SemiBold", fontSize: 13, marginTop: 2 }}>
                  {whatsappTemplateOrder.customerName} - #{String(whatsappTemplateOrder.orderNumber || 0).padStart(3, "0")}
                </Text>
              )}
            </View>
            <View style={{ gap: 10 }}>
              <Pressable
                onPress={() => { if (whatsappTemplateOrder) sendWhatsAppTemplate(whatsappTemplateOrder, "confirm"); setWhatsappTemplateVisible(false); }}
                style={[styles.statusOptionBtn, { backgroundColor: "#25D366" + "12", borderColor: "#25D366" + "30" }]}
              >
                <Ionicons name="checkmark-circle-outline" size={22} color="#25D366" />
                <Text style={[styles.statusOptionText, { color: "#25D366", fontSize: 14 }]}>{t("msgOrderConfirm", language)}</Text>
              </Pressable>
              <Pressable
                onPress={() => { if (whatsappTemplateOrder) sendWhatsAppTemplate(whatsappTemplateOrder, "shipping"); setWhatsappTemplateVisible(false); }}
                style={[styles.statusOptionBtn, { backgroundColor: colors.info + "12", borderColor: colors.info + "30" }]}
              >
                <Ionicons name="airplane-outline" size={22} color={colors.info} />
                <Text style={[styles.statusOptionText, { color: colors.info, fontSize: 14 }]}>{t("msgShippingUpdate", language)}</Text>
              </Pressable>
              <Pressable
                onPress={() => { if (whatsappTemplateOrder) sendWhatsAppTemplate(whatsappTemplateOrder, "delivery"); setWhatsappTemplateVisible(false); }}
                style={[styles.statusOptionBtn, { backgroundColor: colors.warning + "12", borderColor: colors.warning + "30" }]}
              >
                <Ionicons name="gift-outline" size={22} color={colors.warning} />
                <Text style={[styles.statusOptionText, { color: colors.warning, fontSize: 14 }]}>{t("msgDeliveryNotify", language)}</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => { haptic(); setWhatsappTemplateVisible(false); }} style={[styles.deleteDialogButton, { backgroundColor: colors.border, marginTop: 16 }]}>
              <Text style={[styles.deleteDialogButtonText, { color: colors.text }]}>{t("cancel", language)}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {invoiceCaptureOrder && (() => {
        const productPages = Math.max(1, Math.ceil(invoiceCaptureOrder.products.length / 12));
        const totalPages = 1 + productPages;
        return (
        <Modal visible={true} transparent animationType="none" onRequestClose={() => setInvoiceCaptureOrder(null)}>
          <View style={styles.deleteOverlay}>
            <ScrollView contentContainerStyle={{ alignItems: "center", paddingVertical: 20 }} showsVerticalScrollIndicator={false}>
              {Array.from({ length: totalPages }).map((_, pageIdx) => {
                const isInfoPage = pageIdx === 0;
                const productPageIdx = pageIdx - 1;
                const pageProducts = isInfoPage ? [] : invoiceCaptureOrder.products.slice(productPageIdx * 12, (productPageIdx + 1) * 12);
                const isLastPage = pageIdx === totalPages - 1;

                return (
                  <View
                    key={pageIdx}
                    ref={(ref) => { invoicePageRefs.current[pageIdx] = ref; }}
                    collapsable={false}
                    style={[styles.invoiceCaptureCard, { marginBottom: 20 }, isInfoPage ? { height: Math.round((width - 48) * 16 / 9) } : {}]}
                  >
                    <LinearGradient
                      colors={["#1E1B4B", "#312E81"]}
                      style={styles.invoiceCaptureHeader}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    >
                      <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 10, marginBottom: 4 }}>
                        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" }}>
                          <Ionicons name="bag-handle" size={18} color="#FDE68A" />
                        </View>
                        <View style={{ alignItems: "center", flex: 1 }}>
                          <Text style={styles.invoiceCaptureHeaderTitle}>مجموعة ريفا للتسوق</Text>
                          <Text style={styles.invoiceCaptureHeaderSub}>Riva Shopping Group</Text>
                        </View>
                        <View style={{ width: 36 }} />
                      </View>
                      <View style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "center", gap: 8 }}>
                        <View style={styles.invoiceCaptureOrderBadge}>
                          <Text style={styles.invoiceCaptureOrderNum}>#{String(invoiceCaptureOrder.orderNumber || 0).padStart(3, "0")}</Text>
                        </View>
                        {totalPages > 1 && (
                          <Text style={{ fontSize: 11, fontFamily: "Poppins_500Medium", color: "rgba(255,255,255,0.6)" }}>
                            ({pageIdx + 1}/{totalPages})
                          </Text>
                        )}
                      </View>
                    </LinearGradient>

                    <View style={styles.invoiceCaptureBody}>
                      {isInfoPage ? (
                        <>
                          <View style={{ backgroundColor: "#F8F7FF", borderRadius: 14, padding: 16, marginBottom: 16 }}>
                            <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: "#1E1B4B", textAlign: "right", marginBottom: 12 }}>
                              معلومات الزبون
                            </Text>
                            <View style={styles.invoiceCaptureRow}>
                              <Ionicons name="person" size={16} color="#7C3AED" />
                              <Text style={styles.invoiceCaptureLabel}>{invoiceCaptureOrder.customerName}</Text>
                            </View>
                            <View style={styles.invoiceCaptureRow}>
                              <Ionicons name="location" size={16} color="#7C3AED" />
                              <Text style={styles.invoiceCaptureLabel}>{invoiceCaptureOrder.customerProvince} - {invoiceCaptureOrder.customerArea}</Text>
                            </View>
                            {invoiceCaptureOrder.nearestPoint ? (
                              <View style={styles.invoiceCaptureRow}>
                                <Ionicons name="navigate" size={16} color="#7C3AED" />
                                <Text style={styles.invoiceCaptureLabel}>{invoiceCaptureOrder.nearestPoint}</Text>
                              </View>
                            ) : null}
                            <View style={[styles.invoiceCaptureRow, { marginBottom: 0 }]}>
                              <Ionicons name="call" size={16} color="#7C3AED" />
                              <Text style={styles.invoiceCaptureLabel}>{invoiceCaptureOrder.customerPhone1}</Text>
                            </View>
                            {invoiceCaptureOrder.customerPhone2 ? (
                              <View style={[styles.invoiceCaptureRow, { marginTop: 8, marginBottom: 0 }]}>
                                <Ionicons name="call" size={16} color="#7C3AED" />
                                <Text style={styles.invoiceCaptureLabel}>{invoiceCaptureOrder.customerPhone2}</Text>
                              </View>
                            ) : null}
                          </View>

                          <View style={{ backgroundColor: "#F0FDF4", borderRadius: 14, padding: 16, marginBottom: 16 }}>
                            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 8, marginBottom: 8 }}>
                              <Ionicons name="pin" size={16} color="#16A34A" />
                              <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: "#166534" }}>
                                تاريخ تثبيت الطلب
                              </Text>
                            </View>
                            <Text style={{ fontSize: 15, fontFamily: "Poppins_600SemiBold", color: "#16A34A", textAlign: "right", paddingRight: 24 }}>
                              {invoiceCaptureOrder.date}
                            </Text>
                          </View>

                          {invoiceCaptureOrder.estimatedDeliveryMin && invoiceCaptureOrder.estimatedDeliveryMax ? (
                            <View style={{ backgroundColor: "#EFF6FF", borderRadius: 14, padding: 16, marginBottom: 16 }}>
                              <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 8, marginBottom: 8 }}>
                                <Ionicons name="calendar" size={16} color="#2563EB" />
                                <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: "#1E40AF" }}>
                                  موعد التسليم المحدد
                                </Text>
                              </View>
                              <Text style={{ fontSize: 15, fontFamily: "Poppins_600SemiBold", color: "#2563EB", textAlign: "right", paddingRight: 24 }}>
                                من {invoiceCaptureOrder.estimatedDeliveryMin} الى {invoiceCaptureOrder.estimatedDeliveryMax}
                              </Text>
                            </View>
                          ) : null}

                          <View style={{ backgroundColor: "#FEF3C7", borderRadius: 14, padding: 16, marginBottom: 16 }}>
                            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 8, marginBottom: 8 }}>
                              <Ionicons name="alert-circle" size={16} color="#D97706" />
                              <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: "#92400E" }}>
                                ملاحظة
                              </Text>
                            </View>
                            <Text style={{ fontSize: 12, fontFamily: "Poppins_500Medium", color: "#92400E", textAlign: "right", lineHeight: 20, paddingHorizontal: 4 }}>
                              {t("autoNote", language)}
                            </Text>
                          </View>

                          <View style={{ backgroundColor: "#F0F9FF", borderRadius: 14, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: "#BAE6FD" }}>
                            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 8, marginBottom: 10 }}>
                              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: "#0EA5E9", alignItems: "center", justifyContent: "center" }}>
                                <Ionicons name="time" size={14} color="#FFF" />
                              </View>
                              <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: "#0C4A6E" }}>
                                مدة التوصيل
                              </Text>
                            </View>
                            <Text style={{ fontSize: 14, fontFamily: "Poppins_600SemiBold", color: "#0369A1", textAlign: "right", lineHeight: 22, paddingRight: 8 }}>
                              من ١٠ أيام الى ١٥ يوم عمل
                            </Text>
                          </View>

                          <View style={{ backgroundColor: "#F8F7FF", borderRadius: 14, padding: 16 }}>
                            <View style={styles.invoiceCaptureTotalRow}>
                              <Text style={styles.invoiceCaptureTotalLabel}>{t("totalItems", language)}</Text>
                              <Text style={styles.invoiceCaptureTotalValue}>{invoiceCaptureOrder.totalItems}</Text>
                            </View>
                            <View style={[styles.invoiceCaptureDivider, { marginVertical: 8 }]} />
                            <View style={styles.invoiceCaptureTotalRow}>
                              <Text style={styles.invoiceCaptureTotalLabel}>{t("deliveryFee", language)}</Text>
                              <Text style={styles.invoiceCaptureTotalValue}>{invoiceCaptureOrder.deliveryFee || 0} IQD</Text>
                            </View>
                            {(invoiceCaptureOrder.discount && invoiceCaptureOrder.discount > 0) ? (
                              <>
                                <View style={[styles.invoiceCaptureDivider, { marginVertical: 8 }]} />
                                <View style={styles.invoiceCaptureTotalRow}>
                                  <Text style={[styles.invoiceCaptureTotalLabel, { color: "#EC4899" }]}>{t("discount", language)}</Text>
                                  <Text style={[styles.invoiceCaptureTotalValue, { color: "#EC4899" }]}>-{invoiceCaptureOrder.discount} IQD</Text>
                                </View>
                              </>
                            ) : null}
                            <View style={[styles.invoiceCaptureDivider, { marginVertical: 8 }]} />
                            <View style={styles.invoiceCaptureTotalRow}>
                              <Text style={[styles.invoiceCaptureTotalLabel, { fontFamily: "Poppins_700Bold", fontSize: 16, color: "#1E1B4B" }]}>{t("totalCost", language)}</Text>
                              <Text style={[styles.invoiceCaptureTotalValue, { fontFamily: "Poppins_700Bold", fontSize: 16, color: "#7C3AED" }]}>{invoiceCaptureOrder.totalCost} IQD</Text>
                            </View>
                          </View>

                          {invoiceCaptureOrder.isReplacement ? (
                            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6, marginTop: 12, backgroundColor: "#FFF7ED", padding: 12, borderRadius: 12 }}>
                              <Ionicons name="swap-horizontal" size={14} color="#EA580C" />
                              <Text style={{ fontSize: 12, fontFamily: "Poppins_600SemiBold", color: "#EA580C", textAlign: "right" }}>
                                طلب استبدال ({invoiceCaptureOrder.replacedItemCount || 0} قطع)
                              </Text>
                            </View>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <Text style={{ fontSize: 14, fontFamily: "Poppins_700Bold", color: "#1E1B4B", textAlign: "right", marginBottom: 10 }}>
                            {t("productImages", language)} ({invoiceCaptureOrder.products.length})
                            {productPages > 1 ? ` - ${isAr ? "صفحة" : "page"} ${productPageIdx + 1}` : ""}
                          </Text>

                          <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "space-between" }}>
                            {pageProducts.map((p, i) => {
                              const globalIdx = productPageIdx * 12 + i;
                              const colGap = 6;
                              const imgSize = Math.floor((width - 48 - 40 - colGap * 2) / 3);
                              return (
                                <View key={p.id} style={{ width: imgSize, marginBottom: 6 }}>
                                  <View style={{ borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: "#F0F0F0", backgroundColor: "#FAFAFA" }}>
                                    {p.imageUri ? (
                                      <Image source={{ uri: p.imageUri }} style={{ width: imgSize, height: imgSize }} contentFit="cover" />
                                    ) : (
                                      <View style={{ width: imgSize, height: imgSize, backgroundColor: "#EDE9FE", alignItems: "center", justifyContent: "center" }}>
                                        <Ionicons name="image-outline" size={20} color="#7C3AED" />
                                      </View>
                                    )}
                                    <View style={{ padding: 4, alignItems: "center" }}>
                                      <Text style={{ fontSize: 8, fontFamily: "Poppins_600SemiBold", color: "#7C3AED" }}>#{globalIdx + 1}</Text>
                                      <Text style={{ fontSize: 8, fontFamily: "Poppins_500Medium", color: "#6B7280" }} numberOfLines={1}>
                                        {p.size === "غير ذلك" ? p.customSize || p.size : p.size} | x{p.quantity}
                                      </Text>
                                      <Text style={{ fontSize: 10, fontFamily: "Poppins_700Bold", color: "#7C3AED" }}>{p.price}</Text>
                                    </View>
                                  </View>
                                </View>
                              );
                            })}
                          </View>

                          {isLastPage && (
                            <>
                              <View style={[styles.invoiceCaptureDivider, { marginTop: 12 }]} />
                              <View style={{ backgroundColor: "#F8F7FF", borderRadius: 14, padding: 14 }}>
                                <View style={styles.invoiceCaptureTotalRow}>
                                  <Text style={styles.invoiceCaptureTotalLabel}>{t("deliveryFee", language)}</Text>
                                  <Text style={styles.invoiceCaptureTotalValue}>{invoiceCaptureOrder.deliveryFee || 0} IQD</Text>
                                </View>
                                {(invoiceCaptureOrder.discount && invoiceCaptureOrder.discount > 0) ? (
                                  <>
                                    <View style={[styles.invoiceCaptureDivider, { marginVertical: 8 }]} />
                                    <View style={styles.invoiceCaptureTotalRow}>
                                      <Text style={[styles.invoiceCaptureTotalLabel, { color: "#EC4899" }]}>{t("discount", language)}</Text>
                                      <Text style={[styles.invoiceCaptureTotalValue, { color: "#EC4899" }]}>-{invoiceCaptureOrder.discount} IQD</Text>
                                    </View>
                                  </>
                                ) : null}
                                <View style={[styles.invoiceCaptureDivider, { marginVertical: 8 }]} />
                                <View style={styles.invoiceCaptureTotalRow}>
                                  <Text style={[styles.invoiceCaptureTotalLabel, { fontFamily: "Poppins_700Bold", fontSize: 16, color: "#1E1B4B" }]}>{t("totalCost", language)}</Text>
                                  <Text style={[styles.invoiceCaptureTotalValue, { fontFamily: "Poppins_700Bold", fontSize: 16, color: "#7C3AED" }]}>{invoiceCaptureOrder.totalCost} IQD</Text>
                                </View>
                              </View>
                            </>
                          )}
                        </>
                      )}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </Modal>
        );
      })()}

      <Modal
        visible={cancelDirectSaleVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelDirectSaleVisible(false)}
      >
        <View style={styles.deleteOverlay}>
          <View style={[styles.deleteDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="storefront-outline" size={40} color={colors.primary} style={{ alignSelf: "center", marginBottom: 12 }} />
            <Text style={[styles.deleteDialogTitle, { color: colors.text, textAlign: "center" }]}>
              {t("cancelToDirectSales", language)}
            </Text>
            <View style={[styles.deleteDialogActions, { flexDirection: isAr ? "row-reverse" : "row", marginTop: 20 }]}>
              <Pressable onPress={() => confirmCancelOrder(false)} style={[styles.deleteDialogButton, { backgroundColor: colors.border }]}>
                <Text style={[styles.deleteDialogButtonText, { color: colors.text }]}>{t("no", language)}</Text>
              </Pressable>
              <Pressable onPress={() => confirmCancelOrder(true)} style={[styles.deleteDialogButton, { backgroundColor: colors.primary }]}>
                <Text style={[styles.deleteDialogButtonText, { color: colors.textLight }]}>{t("yes", language)}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={replaceModalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setReplaceModalVisible(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            style={styles.modalHeader}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={[styles.modalHeaderRow, { paddingTop: topInset + 8, flexDirection: isAr ? "row-reverse" : "row" }]}>
              <Pressable onPress={() => { haptic(); setReplaceModalVisible(false); }} style={styles.headerButton}>
                <Ionicons name="close" size={24} color={colors.textLight} />
              </Pressable>
              <Text style={[styles.headerTitle, { color: colors.textLight }]}>
                {t("replaceItems", language)}
              </Text>
              <View style={{ width: 40 }} />
            </View>
          </LinearGradient>

          <ScrollView contentContainerStyle={[styles.formContent, { paddingBottom: bottomInset + 40 }]} showsVerticalScrollIndicator={false}>
            {replaceOrder && (
              <>
                <Text style={[styles.sectionLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
                  {t("selectItemsToReplace", language)}
                </Text>
                <View style={{ gap: 8, marginBottom: 20 }}>
                  {replaceOrder.products.map((product) => {
                    const isSelected = selectedReplaceItems.includes(product.id);
                    return (
                      <Pressable
                        key={product.id}
                        onPress={() => {
                          haptic();
                          setSelectedReplaceItems(prev =>
                            isSelected ? prev.filter(id => id !== product.id) : [...prev, product.id]
                          );
                        }}
                        style={[styles.replaceItemRow, {
                          backgroundColor: isSelected ? colors.primary + "15" : colors.card,
                          borderColor: isSelected ? colors.primary : colors.border,
                        }]}
                      >
                        <Image source={{ uri: product.imageUri }} style={styles.replaceItemImage} contentFit="cover" />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.productInfoText, { color: colors.text }]}>
                            {t("size", language)}: {product.size === "غير ذلك" ? product.customSize || product.size : product.size}
                          </Text>
                          <Text style={[styles.productInfoText, { color: colors.primary }]}>
                            {t("price", language)}: {product.price}
                          </Text>
                        </View>
                        <Ionicons
                          name={isSelected ? "checkmark-circle" : "ellipse-outline"}
                          size={24}
                          color={isSelected ? colors.primary : colors.textSecondary}
                        />
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.sectionLabel, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
                  {t("addNewItems", language)}
                </Text>
                <Pressable onPress={pickReplaceImage} style={[styles.orderActionBtn, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "30", marginBottom: 12 }]}>
                  <Ionicons name="camera-outline" size={18} color={colors.primary} />
                  <Text style={[styles.orderActionBtnText, { color: colors.primary }]}>{t("addProduct", language)}</Text>
                </Pressable>
                {newReplaceProducts.length > 0 && (
                  <View style={{ gap: 10, marginBottom: 20 }}>
                    {newReplaceProducts.map((product, idx) => (
                      <View key={product.id} style={[styles.replaceItemRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Image source={{ uri: product.imageUri }} style={styles.replaceItemImage} contentFit="cover" />
                        <View style={{ flex: 1, gap: 6 }}>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View style={{ flexDirection: "row", gap: 6 }}>
                              {SIZE_OPTIONS.map((s) => (
                                <Pressable
                                  key={s}
                                  onPress={() => {
                                    haptic();
                                    setNewReplaceProducts(prev => prev.map((p, i) => i === idx ? { ...p, size: s } : p));
                                  }}
                                  style={[styles.sizeChip, { backgroundColor: product.size === s ? colors.primary : colors.card, borderColor: product.size === s ? colors.primary : colors.border }]}
                                >
                                  <Text style={{ color: product.size === s ? colors.textLight : colors.text, fontSize: 11, fontFamily: "Poppins_500Medium" }}>{s}</Text>
                                </Pressable>
                              ))}
                            </View>
                          </ScrollView>
                          <TextInput
                            placeholder={t("price", language)}
                            placeholderTextColor={colors.textSecondary}
                            style={[styles.replaceInput, { color: colors.text, borderColor: colors.border }]}
                            keyboardType="numeric"
                            value={product.price ? String(product.price) : ""}
                            onChangeText={(v) => setNewReplaceProducts(prev => prev.map((p, i) => i === idx ? { ...p, price: Number(v) || 0 } : p))}
                          />
                        </View>
                        <Pressable onPress={() => { haptic(); setNewReplaceProducts(prev => prev.filter((_, i) => i !== idx)); }}>
                          <Ionicons name="close-circle" size={22} color={colors.error} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}

                {newReplaceProducts.length > 0 && (
                  <View style={{ marginBottom: 12 }}>
                    <Text style={{ fontSize: 14, fontFamily: "Poppins_600SemiBold", color: colors.textSecondary, textAlign: isAr ? "right" : "left" }}>
                      {t("deliveryFee", language)}
                    </Text>
                    <TextInput
                      style={[styles.replaceInput, { color: colors.text, borderColor: colors.border, marginTop: 4 }]}
                      keyboardType="numeric"
                      value={String(replaceDeliveryFee)}
                      onChangeText={(v) => setReplaceDeliveryFee(Number(v) || 0)}
                    />
                  </View>
                )}

                {newReplaceProducts.length > 0 && (
                  <View style={{ marginBottom: 12 }}>
                    <Text style={{ fontSize: 14, fontFamily: "Poppins_600SemiBold", color: "#F472B6", textAlign: isAr ? "right" : "left" }}>
                      {t("discount", language)}
                    </Text>
                    <TextInput
                      style={[styles.replaceInput, { color: "#F472B6", borderColor: "#F472B6" + "40", backgroundColor: "#F472B6" + "10", marginTop: 4 }]}
                      keyboardType="numeric"
                      value={String(replaceDiscount)}
                      onChangeText={(v) => setReplaceDiscount(Number(v) || 0)}
                      placeholder="0"
                      placeholderTextColor={colors.textSecondary}
                    />
                  </View>
                )}

                {selectedReplaceItems.length > 0 && newReplaceProducts.length > 0 && (
                  <View style={[styles.receivedSummaryBox, { backgroundColor: colors.primaryLight + "10", borderColor: colors.border, marginBottom: 16 }]}>
                    <View style={[styles.summaryTotalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                      <Text style={[styles.summaryTotalLabel, { color: colors.textSecondary }]}>{t("oldPrice", language)}:</Text>
                      <Text style={[styles.summaryTotalValue, { color: colors.error }]}>
                        {replaceOrder.products.filter(p => selectedReplaceItems.includes(p.id)).reduce((sum, p) => sum + (p.price * p.quantity), 0)}
                      </Text>
                    </View>
                    <View style={[styles.summaryTotalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                      <Text style={[styles.summaryTotalLabel, { color: colors.textSecondary }]}>{t("newPrice", language)}:</Text>
                      <Text style={[styles.summaryTotalValue, { color: colors.success }]}>
                        {newReplaceProducts.reduce((sum, p) => sum + (p.price * p.quantity), 0)}
                      </Text>
                    </View>
                    <View style={[styles.summaryTotalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                      <Text style={[styles.summaryTotalLabel, { color: colors.textSecondary }]}>{t("deliveryFee", language)}:</Text>
                      <Text style={[styles.summaryTotalValue, { color: colors.textSecondary }]}>
                        {replaceDeliveryFee}
                      </Text>
                    </View>
                    {replaceDiscount > 0 && (
                      <View style={[styles.summaryTotalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                        <Text style={[styles.summaryTotalLabel, { color: "#F472B6" }]}>{t("discount", language)}:</Text>
                        <Text style={[styles.summaryTotalValue, { color: "#F472B6" }]}>
                          -{replaceDiscount}
                        </Text>
                      </View>
                    )}
                    <View style={[styles.summaryTotalsRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                      <Text style={[styles.summaryTotalLabel, { color: colors.textSecondary }]}>{t("priceDifference", language)}:</Text>
                      <Text style={[styles.summaryTotalValue, { color: colors.primary, fontSize: 22 }]}>
                        {(newReplaceProducts.reduce((sum, p) => sum + (p.price * p.quantity), 0) - replaceDiscount) - replaceOrder.products.filter(p => selectedReplaceItems.includes(p.id)).reduce((sum, p) => sum + (p.price * p.quantity), 0)}
                      </Text>
                    </View>
                  </View>
                )}

                <Pressable
                  onPress={confirmReplacement}
                  style={[styles.submitButton, {
                    backgroundColor: (selectedReplaceItems.length > 0 && newReplaceProducts.length > 0) ? colors.primary : colors.border,
                  }]}
                >
                  <Text style={[styles.submitButtonText, { color: (selectedReplaceItems.length > 0 && newReplaceProducts.length > 0) ? colors.textLight : colors.textSecondary }]}>
                    {t("confirmReplacement", language)}
                  </Text>
                </Pressable>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={accountingModalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => { setAccountingModalVisible(false); setAccountingCategoryDetail(null); }}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            style={styles.modalHeader}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={[styles.modalHeaderRow, { paddingTop: topInset + 8, flexDirection: isAr ? "row-reverse" : "row" }]}>
              <Pressable
                onPress={() => {
                  haptic();
                  if (accountingCategoryDetail) {
                    setAccountingCategoryDetail(null);
                  } else {
                    setAccountingModalVisible(false);
                  }
                }}
                style={styles.headerButton}
              >
                <Ionicons name={accountingCategoryDetail ? (isAr ? "arrow-forward" : "arrow-back") : "close"} size={24} color={colors.textLight} />
              </Pressable>
              <Text style={[styles.headerTitle, { color: colors.textLight }]}>
                {accountingCategoryDetail ? t(accountingCategoryDetail as any, language) : t("accounting", language)}
              </Text>
              <View style={{ width: 40 }} />
            </View>
          </LinearGradient>

          {!accountingCategoryDetail ? (
            <ScrollView contentContainerStyle={[styles.formContent, { paddingBottom: bottomInset + 40 }]} showsVerticalScrollIndicator={false}>
              <View style={[styles.accountingTotalCard, { backgroundColor: colors.primaryLight + "15", borderColor: colors.border }]}>
                <Text style={[styles.accountingTotalLabel, { color: colors.textSecondary }]}>{t("totalAccountingAmount", language)}</Text>
                <Text style={[styles.accountingTotalValue, { color: colors.primary }]}>
                  {orders.filter(o => o.status === "received").reduce((sum, o) => sum + o.totalItems, 0) * 500} {t("dinar", language)}
                </Text>
              </View>
              {orders.some(o => o.status === "received" || o.status === "cancelled") && (
                <Pressable
                  onPress={() => {
                    haptic();
                    Alert.alert(
                      t("resetAccounting", language),
                      isAr ? "هل تريد تصفير جميع التحاسبات؟" : "Reset all accounting to zero?",
                      [
                        { text: t("cancel", language), style: "cancel" },
                        {
                          text: t("yes", language),
                          style: "destructive",
                          onPress: async () => {
                            const reset = orders.map(o => ({ ...o, status: "pending" as const, receivedItemCount: undefined }));
                            await saveOrdersAndSync(reset);
                            Alert.alert(t("accountingReset", language));
                          },
                        },
                      ]
                    );
                  }}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, marginBottom: 8, borderRadius: 12, backgroundColor: colors.error + "12", borderWidth: 1, borderColor: colors.error + "30" }}
                >
                  <Ionicons name="refresh-outline" size={18} color={colors.error} />
                  <Text style={{ fontSize: 14, fontFamily: "Poppins_600SemiBold", color: colors.error }}>
                    {isAr ? "تصفير جميع التحاسبات" : "Reset All Accounting"}
                  </Text>
                </Pressable>
              )}
              {ORDER_CATEGORIES.map((cat) => {
                const catOrders = orders.filter(o => o.orderType === cat.key);
                const receivedOrders = catOrders.filter(o => o.status === "received");
                const cancelledOrders = catOrders.filter(o => o.status === "cancelled");
                const receivedItems = receivedOrders.reduce((sum, o) => sum + o.totalItems, 0);
                const amount = receivedItems * 500;

                return (
                  <View key={cat.key} style={[styles.accountingCatCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Pressable
                      onPress={() => { haptic(); setAccountingCategoryDetail(cat.key); setAccountingDetailStatus("received"); }}
                    >
                      <View style={[styles.accountingCatHeader, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                        <View style={[styles.dashboardCardIcon, { backgroundColor: colors.primaryLight + "25", width: 44, height: 44, borderRadius: 14 }]}>
                          <MaterialCommunityIcons name={cat.icon} size={22} color={colors.primary} />
                        </View>
                        <View style={[styles.accountingCatInfo, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                          <Text style={[styles.accountingCatTitle, { color: colors.text }]}>{t(cat.key as any, language)}</Text>
                          <Text style={[styles.accountingCatAmount, { color: colors.success }]}>{amount} {t("dinar", language)}</Text>
                        </View>
                        <Ionicons name={isAr ? "chevron-back" : "chevron-forward"} size={20} color={colors.textSecondary} />
                      </View>
                      <View style={[styles.accountingCatStats, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                        <View style={[styles.accountingStatBadge, { backgroundColor: colors.success + "15" }]}>
                          <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                          <Text style={[styles.accountingStatText, { color: colors.success }]}>{receivedOrders.length} {t("received", language)}</Text>
                        </View>
                        <View style={[styles.accountingStatBadge, { backgroundColor: colors.error + "15" }]}>
                          <Ionicons name="close-circle" size={14} color={colors.error} />
                          <Text style={[styles.accountingStatText, { color: colors.error }]}>{cancelledOrders.length} {t("cancelled", language)}</Text>
                        </View>
                      </View>
                    </Pressable>
                    {(receivedOrders.length > 0 || cancelledOrders.length > 0) && (
                      <Pressable
                        onPress={() => {
                          haptic();
                          Alert.alert(
                            t("resetAccounting", language),
                            isAr
                              ? `هل تريد تصفير حساب ${t(cat.key as any, language)}؟`
                              : `Reset accounting for ${t(cat.key as any, language)}?`,
                            [
                              { text: t("cancel", language), style: "cancel" },
                              {
                                text: t("yes", language),
                                style: "destructive",
                                onPress: async () => {
                                  const reset = orders.map(o =>
                                    o.orderType === cat.key
                                      ? { ...o, status: "pending" as const, receivedItemCount: undefined }
                                      : o
                                  );
                                  await saveOrdersAndSync(reset);
                                  Alert.alert(t("accountingReset", language));
                                },
                              },
                            ]
                          );
                        }}
                        style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8, marginTop: 4, borderTopWidth: 1, borderTopColor: colors.border }}
                      >
                        <Ionicons name="refresh-outline" size={16} color={colors.error} />
                        <Text style={{ fontSize: 12, fontFamily: "Poppins_600SemiBold", color: colors.error }}>
                          {t("resetAccounting", language)}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            <View style={{ flex: 1 }}>
              <View style={[styles.accountingTabBar, { flexDirection: isAr ? "row-reverse" : "row", borderColor: colors.border }]}>
                <Pressable
                  onPress={() => { haptic(); setAccountingDetailStatus("received"); }}
                  style={[styles.accountingTab, accountingDetailStatus === "received" && { borderBottomColor: colors.success, borderBottomWidth: 2 }]}
                >
                  <Text style={[styles.accountingTabText, { color: accountingDetailStatus === "received" ? colors.success : colors.textSecondary }]}>
                    {t("received", language)} ({orders.filter(o => o.orderType === accountingCategoryDetail && o.status === "received").length})
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => { haptic(); setAccountingDetailStatus("cancelled"); }}
                  style={[styles.accountingTab, accountingDetailStatus === "cancelled" && { borderBottomColor: colors.error, borderBottomWidth: 2 }]}
                >
                  <Text style={[styles.accountingTabText, { color: accountingDetailStatus === "cancelled" ? colors.error : colors.textSecondary }]}>
                    {t("cancelled", language)} ({orders.filter(o => o.orderType === accountingCategoryDetail && o.status === "cancelled").length})
                  </Text>
                </Pressable>
              </View>
              <FlatList
                data={orders.filter(o => o.orderType === accountingCategoryDetail && o.status === accountingDetailStatus)}
                renderItem={renderAdminItem}
                keyExtractor={(item) => item.id}
                contentContainerStyle={[styles.listContent, { paddingBottom: bottomInset + 20 }]}
                scrollEnabled={true}
                ListEmptyComponent={
                  <View style={styles.emptyState}>
                    <MaterialCommunityIcons name="inbox-outline" size={64} color={colors.primaryLight} />
                    <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("noItems", language)}</Text>
                  </View>
                }
              />
            </View>
          )}
        </View>
      </Modal>

      <Modal
        visible={shipmentModalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => { setShipmentModalVisible(false); setSelectedShipment(null); resetShipmentForm(); }}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            style={styles.modalHeader}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={[styles.modalHeaderRow, { paddingTop: topInset + 8, flexDirection: isAr ? "row-reverse" : "row" }]}>
              <Pressable
                onPress={() => {
                  haptic();
                  if (shipmentAddMode) {
                    resetShipmentForm();
                  } else if (selectedShipment !== null) {
                    setSelectedShipment(null);
                  } else {
                    setShipmentModalVisible(false);
                    resetShipmentForm();
                  }
                }}
                style={styles.headerButton}
              >
                <Ionicons name={(shipmentAddMode || selectedShipment !== null) ? (isAr ? "arrow-forward" : "arrow-back") : "close"} size={24} color={colors.textLight} />
              </Pressable>
              <Text style={[styles.headerTitle, { color: colors.textLight }]}>
                {shipmentAddMode ? (isAr ? "تحديد حالة الشحن" : "Set Shipping Status") : selectedShipment !== null ? t("shipmentOrders", language) : t("shipmentClassification", language)}
              </Text>
              {!shipmentAddMode && selectedShipment === null ? (
                <Pressable
                  onPress={() => { haptic(); loadTrackedOrders(); setShipmentAddMode(true); }}
                  style={styles.headerButton}
                >
                  <Ionicons name="settings-outline" size={22} color={colors.textLight} />
                </Pressable>
              ) : (
                <View style={{ width: 40 }} />
              )}
            </View>
          </LinearGradient>

          {shipmentAddMode ? (
            <ScrollView contentContainerStyle={[styles.formContent, { paddingBottom: bottomInset + 40 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16 }}>
                <Text style={{ fontSize: 16, fontFamily: "Poppins_600SemiBold", color: colors.text, textAlign: isAr ? "right" : "left", marginBottom: 14 }}>
                  {shipmentEditingId ? (isAr ? "تعديل الشحنة" : "Edit Shipment") : t("addOrder", language)}
                </Text>

                <Text style={{ fontSize: 13, fontFamily: "Poppins_500Medium", color: colors.text, textAlign: isAr ? "right" : "left", marginBottom: 6 }}>
                  {t("trackingNumber", language)} *
                </Text>
                <View style={{ flexDirection: isAr ? "row-reverse" : "row", alignItems: "center", backgroundColor: colors.background, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, height: 46, gap: 8, marginBottom: 14 }}>
                  <Ionicons name="barcode-outline" size={16} color={colors.textSecondary} />
                  <TextInput
                    style={{ flex: 1, fontSize: 14, fontFamily: "Poppins_400Regular", color: colors.text, textAlign: isAr ? "right" : "left" }}
                    placeholder="e.g. RV-2024-001234"
                    placeholderTextColor={colors.textSecondary}
                    value={shipmentTrackingInput}
                    onChangeText={setShipmentTrackingInput}
                    autoCapitalize="characters"
                  />
                </View>

                <Text style={{ fontSize: 13, fontFamily: "Poppins_500Medium", color: colors.text, textAlign: isAr ? "right" : "left", marginBottom: 6 }}>
                  {t("selectStatus", language)}
                </Text>
                <View style={{ gap: 6, marginBottom: 16 }}>
                  {TRACKING_STEP_KEYS.map((stepKey, index) => (
                    <Pressable
                      key={index}
                      onPress={() => { haptic(); setShipmentSelectedStep(index); }}
                      style={[
                        { flexDirection: isAr ? "row-reverse" : "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background },
                        shipmentSelectedStep === index && { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}
                    >
                      <Ionicons
                        name={TRACKING_STEP_ICONS[index] as any}
                        size={18}
                        color={shipmentSelectedStep === index ? "#FFF" : colors.primary}
                      />
                      <Text
                        style={{ flex: 1, fontSize: 11, fontFamily: "Poppins_500Medium", color: shipmentSelectedStep === index ? "#FFF" : colors.text, textAlign: isAr ? "right" : "left" }}
                        numberOfLines={2}
                      >
                        {t(stepKey as any, language)}
                      </Text>
                      <Text style={{ fontSize: 12, fontFamily: "Poppins_700Bold", color: shipmentSelectedStep === index ? "#FFF" : colors.textSecondary, minWidth: 36, textAlign: "right" }}>
                        {Math.min(100, Math.round(((index + 1) / TRACKING_TOTAL_STEPS) * 100))}%
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Pressable
                  onPress={handleShipmentTrackingSave}
                  style={({ pressed }) => [{ backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 14, alignItems: "center", opacity: pressed ? 0.85 : 1 }]}
                >
                  <Text style={{ fontSize: 15, fontFamily: "Poppins_600SemiBold", color: "#FFF" }}>
                    {shipmentEditingId ? (isAr ? "تحديث" : "Update") : t("addOrder", language)}
                  </Text>
                </Pressable>
              </View>

              {shipmentTrackingList.length > 0 && (
                <View style={{ marginTop: 20 }}>
                  {shipmentTrackingList.map((item) => {
                    const safeStep = Math.min(item.statusStep, TRACKING_TOTAL_STEPS - 1);
                    const stepPercent = Math.min(100, Math.round(((safeStep + 1) / TRACKING_TOTAL_STEPS) * 100));
                    return (
                      <View key={item.id} style={{ backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 10 }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 15, fontFamily: "Poppins_600SemiBold", color: colors.text }}>{item.trackingNumber}</Text>
                            <Text style={{ fontSize: 11, fontFamily: "Poppins_400Regular", color: colors.textSecondary, marginTop: 2 }}>{item.createdAt}</Text>
                          </View>
                          <View style={{ flexDirection: "row", gap: 8 }}>
                            <Pressable onPress={() => handleShipmentTrackingEdit(item)} style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
                              <Ionicons name="create-outline" size={16} color={colors.primary} />
                            </Pressable>
                            <Pressable onPress={() => handleShipmentTrackingDelete(item.id)} style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
                              <Ionicons name="trash-outline" size={16} color={colors.danger || "#EF4444"} />
                            </Pressable>
                          </View>
                        </View>
                        <View style={{ marginTop: 10, flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: (safeStep >= TRACKING_TOTAL_STEPS - 1 ? colors.success : colors.primary) + "15", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, maxWidth: "70%" }}>
                            <Ionicons name={TRACKING_STEP_ICONS[safeStep] as any} size={14} color={safeStep >= TRACKING_TOTAL_STEPS - 1 ? colors.success : colors.primary} />
                            <Text style={{ fontSize: 11, fontFamily: "Poppins_500Medium", color: safeStep >= TRACKING_TOTAL_STEPS - 1 ? colors.success : colors.primary, flexShrink: 1 }} numberOfLines={2}>
                              {t(TRACKING_STEP_KEYS[safeStep] as any, language)}
                            </Text>
                          </View>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary + "10", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}>
                            <MaterialCommunityIcons name="truck-delivery-outline" size={14} color={colors.primary} />
                            <Text style={{ fontSize: 11, fontFamily: "Poppins_500Medium", color: colors.primary }}>{stepPercent}%</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              {shipmentTrackingList.length === 0 && (
                <View style={{ alignItems: "center", paddingTop: 40, gap: 12 }}>
                  <MaterialCommunityIcons name="clipboard-text-outline" size={64} color={colors.primaryLight} />
                  <Text style={{ fontSize: 20, fontFamily: "Poppins_600SemiBold", color: colors.text }}>{t("noOrders", language)}</Text>
                  <Text style={{ fontSize: 14, fontFamily: "Poppins_400Regular", color: colors.textSecondary, textAlign: "center", paddingHorizontal: 40, lineHeight: 22 }}>
                    {t("addFirstOrder", language)}
                  </Text>
                </View>
              )}
            </ScrollView>
          ) : selectedShipment === null ? (
            <ScrollView contentContainerStyle={[styles.formContent, { paddingBottom: bottomInset + 40 }]} showsVerticalScrollIndicator={false}>
              {(() => {
                const shipmentMap = new Map<string, FullOrder[]>();
                orders.forEach(o => {
                  const key = o.trackingNumber || "__none__";
                  if (!shipmentMap.has(key)) shipmentMap.set(key, []);
                  shipmentMap.get(key)!.push(o);
                });
                const shipments = Array.from(shipmentMap.entries()).sort((a, b) => {
                  if (a[0] === "__none__") return 1;
                  if (b[0] === "__none__") return -1;
                  return a[0].localeCompare(b[0]);
                });

                const totalWithTracking = shipments.filter(s => s[0] !== "__none__").length;

                return (
                  <>
                    <View style={[styles.accountingTotalCard, { backgroundColor: colors.info + "12", borderColor: colors.border }]}>
                      <Ionicons name="airplane" size={28} color={colors.info} />
                      <Text style={[styles.accountingTotalLabel, { color: colors.textSecondary, marginTop: 6 }]}>
                        {isAr ? "عدد الشحنات" : "Total Shipments"}
                      </Text>
                      <Text style={[styles.accountingTotalValue, { color: colors.info }]}>
                        {totalWithTracking}
                      </Text>
                    </View>

                    {shipments.map(([trackNum, shipOrders]) => {
                      const isNone = trackNum === "__none__";
                      const totalItems = shipOrders.reduce((sum, o) => sum + o.totalItems, 0);
                      return (
                        <Pressable
                          key={trackNum}
                          onPress={() => { haptic(); setSelectedShipment(trackNum); }}
                          style={[styles.accountingCatCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                        >
                          <View style={[styles.accountingCatHeader, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                            <View style={[styles.dashboardCardIcon, {
                              backgroundColor: isNone ? colors.textSecondary + "20" : colors.info + "20",
                              width: 44, height: 44, borderRadius: 14
                            }]}>
                              <Ionicons name={isNone ? "help-circle-outline" : "barcode-outline"} size={22} color={isNone ? colors.textSecondary : colors.info} />
                            </View>
                            <View style={[styles.accountingCatInfo, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                              <Text style={[styles.accountingCatTitle, { color: colors.text }]} numberOfLines={1}>
                                {isNone ? t("noTrackingNumber", language) : trackNum}
                              </Text>
                              <Text style={{ fontSize: 12, fontFamily: "Poppins_500Medium", color: colors.textSecondary }}>
                                {shipOrders.length} {t("ordersCount", language)}
                              </Text>
                            </View>
                            <Ionicons name={isAr ? "chevron-back" : "chevron-forward"} size={20} color={colors.textSecondary} />
                          </View>
                          <View style={[styles.accountingCatStats, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                            <View style={[styles.accountingStatBadge, { backgroundColor: colors.info + "15" }]}>
                              <Ionicons name="cube" size={14} color={colors.info} />
                              <Text style={[styles.accountingStatText, { color: colors.info }]}>
                                {totalItems} {t("totalItemsInShipment", language)}
                              </Text>
                            </View>
                            <View style={[styles.accountingStatBadge, { backgroundColor: colors.primary + "15" }]}>
                              <Ionicons name="document-text" size={14} color={colors.primary} />
                              <Text style={[styles.accountingStatText, { color: colors.primary }]}>
                                {shipOrders.length} {isAr ? "طلب" : "orders"}
                              </Text>
                            </View>
                          </View>
                        </Pressable>
                      );
                    })}
                  </>
                );
              })()}
            </ScrollView>
          ) : (
            <FlatList
              data={orders.filter(o => selectedShipment === "__none__" ? !o.trackingNumber : o.trackingNumber === selectedShipment)}
              renderItem={renderAdminItem}
              keyExtractor={(item) => item.id}
              contentContainerStyle={[styles.listContent, { paddingBottom: bottomInset + 20 }]}
              scrollEnabled={true}
              ListHeaderComponent={
                <View style={[styles.accountingTotalCard, { backgroundColor: colors.info + "12", borderColor: colors.border, marginBottom: 12 }]}>
                  <Ionicons name={selectedShipment === "__none__" ? "help-circle-outline" : "barcode"} size={22} color={colors.info} />
                  <Text style={{ fontSize: 14, fontFamily: "Poppins_600SemiBold", color: colors.info, marginTop: 4 }}>
                    {selectedShipment === "__none__" ? t("noTrackingNumber", language) : selectedShipment}
                  </Text>
                  <Text style={{ fontSize: 12, fontFamily: "Poppins_400Regular", color: colors.textSecondary, marginTop: 2 }}>
                    {orders.filter(o => selectedShipment === "__none__" ? !o.trackingNumber : o.trackingNumber === selectedShipment).length} {t("ordersCount", language)} - {orders.filter(o => selectedShipment === "__none__" ? !o.trackingNumber : o.trackingNumber === selectedShipment).reduce((sum, o) => sum + o.totalItems, 0)} {t("totalItemsInShipment", language)}
                  </Text>
                </View>
              }
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="inbox-outline" size={64} color={colors.primaryLight} />
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("noItems", language)}</Text>
                </View>
              }
            />
          )}
        </View>
      </Modal>

      <Modal
        visible={inboxModalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => {
          if (inboxOrderMode) {
            setInboxOrderMode(false);
            setInboxOrderStep(0);
          } else if (inboxSelectedConv) {
            setInboxSelectedConv(null);
            setInboxMessages([]);
            setInboxSelectedImages([]);
          } else if (inboxSelectedPage) {
            if (!currentUser?.isAdmin && currentUser?.assignedPageId) {
              setInboxSelectedPage(null);
              setInboxModalVisible(false);
            } else {
              setInboxSelectedPage(null);
            }
          } else {
            setInboxModalVisible(false);
          }
        }}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            style={styles.modalHeader}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={[styles.modalHeaderRow, { paddingTop: topInset + 8, flexDirection: isAr ? "row-reverse" : "row" }]}>
              <Pressable
                onPress={() => {
                  haptic();
                  if (inboxOrderMode) {
                    setInboxOrderMode(false);
                    setInboxOrderStep(0);
                  } else if (inboxSelectedConv) {
                    setInboxSelectedConv(null);
                    setInboxMessages([]);
                    setInboxSelectedImages([]);
                    setInboxOrderMode(false);
                    setInboxOrderStep(0);
                  } else if (inboxSelectedPage) {
                    if (!currentUser?.isAdmin && currentUser?.assignedPageId) {
                      setInboxSelectedPage(null);
                      setInboxModalVisible(false);
                    } else {
                      setInboxSelectedPage(null);
                    }
                  } else {
                    setInboxModalVisible(false);
                  }
                }}
                style={styles.headerButton}
              >
                <Ionicons name={isAr ? "arrow-forward" : "arrow-back"} size={24} color="#FFF" />
              </Pressable>
              <View style={{ flex: 1, alignItems: "center" }}>
                <Text style={[styles.headerTitle, { color: "#FFF" }]}>
                  {inboxSelectedConv
                    ? inboxSelectedConv.senderName
                    : inboxSelectedPage
                      ? (INBOX_PAGE_MAP[inboxSelectedPage]?.[isAr ? "nameAr" : "nameEn"] || "")
                      : (isAr ? "البريد الوارد" : "Inbox")}
                </Text>
                {!inboxSelectedConv && !inboxSelectedPage && inboxTotalUnread > 0 && (
                  <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: "rgba(255,255,255,0.7)" }}>
                    {inboxTotalUnread} {isAr ? "رسالة غير مقروءة" : "unread"}
                  </Text>
                )}
                {inboxSelectedConv && (
                  <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: "rgba(255,255,255,0.7)" }}>
                    {INBOX_PAGE_MAP[inboxSelectedConv.pageId]?.[isAr ? "nameAr" : "nameEn"]} • {inboxSelectedConv.platform === "instagram" ? "Instagram" : "Messenger"}
                  </Text>
                )}
              </View>
              {!inboxSelectedConv && (
                <Pressable
                  onPress={() => { haptic(); fetchInboxConversations(); }}
                  style={styles.headerButton}
                >
                  <Ionicons name="refresh" size={22} color="#FFF" />
                </Pressable>
              )}
              {inboxSelectedConv && <View style={{ width: 40 }} />}
            </View>
          </LinearGradient>

          {!inboxSelectedPage && !inboxSelectedConv && (() => {
            const isAdmin = currentUser?.isAdmin === true;
            const assignedPage = currentUser?.assignedPageId;
            const visiblePages = isAdmin
              ? Object.entries(INBOX_PAGE_MAP)
              : assignedPage
                ? Object.entries(INBOX_PAGE_MAP).filter(([pid]) => pid === assignedPage)
                : [];

            if (!isAdmin && !assignedPage) {
              return (
                <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 32 }}>
                  <Ionicons name="lock-closed-outline" size={56} color={colors.textSecondary} />
                  <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 15, color: colors.textSecondary, marginTop: 12, textAlign: "center" }}>
                    {isAr ? "لم يتم تخصيص بيج لك بعد. تواصل مع المسؤول." : "No page assigned to you yet. Contact admin."}
                  </Text>
                </View>
              );
            }

            if (!isAdmin && assignedPage && !inboxSelectedPage) {
              setTimeout(() => setInboxSelectedPage(assignedPage), 0);
              return null;
            }

            return (
              <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: bottomInset + 20 }}>
                {inboxLoading && inboxConversations.length === 0 ? (
                  <View style={{ alignItems: "center", paddingTop: 60 }}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 14, color: colors.textSecondary, marginTop: 12 }}>
                      {isAr ? "جاري تحميل الرسائل..." : "Loading messages..."}
                    </Text>
                  </View>
                ) : (
                  <>
                    <View style={[styles.inboxSummaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <MaterialCommunityIcons name="email-multiple-outline" size={32} color={colors.primary} />
                      <View style={{ marginLeft: 12, flex: 1 }}>
                        <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 18, color: colors.text }}>
                          {inboxConversations.length}
                        </Text>
                        <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, color: colors.textSecondary }}>
                          {isAr ? "إجمالي المحادثات" : "Total conversations"}
                        </Text>
                      </View>
                      {inboxTotalUnread > 0 && (
                        <View style={[styles.inboxSummaryBadge, { backgroundColor: colors.error }]}>
                          <Text style={styles.inboxSummaryBadgeText}>{inboxTotalUnread}</Text>
                          <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 9, color: "#FFF" }}>
                            {isAr ? "غير مقروءة" : "unread"}
                          </Text>
                        </View>
                      )}
                    </View>

                    {visiblePages.map(([pageId, info]) => {
                      const pageConvs = inboxConversations.filter(c => c.pageId === pageId);
                      const pageUnread = pageConvs.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
                      const totalConvs = pageConvs.length;
                      const messengerCount = pageConvs.filter(c => c.platform === "messenger").length;
                      const igCount = pageConvs.filter(c => c.platform === "instagram").length;

                      return (
                        <Pressable
                          key={pageId}
                          onPress={() => {
                            haptic();
                            setInboxSelectedPage(pageId);
                          }}
                          style={[styles.inboxPageCard, { backgroundColor: colors.card, borderColor: colors.border, flexDirection: isAr ? "row-reverse" : "row" }]}
                        >
                          <View style={[styles.inboxPageIcon, { backgroundColor: info.color + "20" }]}>
                            <MaterialCommunityIcons name={info.icon as any} size={26} color={info.color} />
                          </View>
                          <View style={[styles.inboxPageInfo, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                            <Text style={[styles.inboxPageName, { color: colors.text }]}>
                              {isAr ? info.nameAr : info.nameEn}
                            </Text>
                            <View style={[styles.inboxPagePlatforms, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                              <View style={[styles.inboxPlatformTag, { backgroundColor: colors.primary + "15" }]}>
                                <Ionicons name="chatbubbles-outline" size={10} color={colors.primary} />
                                <Text style={[styles.inboxPlatformTagText, { color: colors.primary }]}>{totalConvs}</Text>
                              </View>
                              {messengerCount > 0 && (
                                <View style={[styles.inboxPlatformTag, { backgroundColor: "#1877F2" + "15" }]}>
                                  <Ionicons name="chatbubble" size={10} color="#1877F2" />
                                  <Text style={[styles.inboxPlatformTagText, { color: "#1877F2" }]}>{messengerCount}</Text>
                                </View>
                              )}
                              {igCount > 0 && (
                                <View style={[styles.inboxPlatformTag, { backgroundColor: "#E1306C" + "15" }]}>
                                  <Ionicons name="logo-instagram" size={10} color="#E1306C" />
                                  <Text style={[styles.inboxPlatformTagText, { color: "#E1306C" }]}>{igCount}</Text>
                                </View>
                              )}
                            </View>
                          </View>
                          <View style={{ alignItems: "center", gap: 4 }}>
                            {pageUnread > 0 && (
                              <View style={[styles.inboxPageBadge, { backgroundColor: colors.error }]}>
                                <Text style={styles.inboxPageBadgeText}>{pageUnread}</Text>
                              </View>
                            )}
                            <Ionicons name={isAr ? "chevron-back" : "chevron-forward"} size={18} color={colors.textSecondary} />
                          </View>
                        </Pressable>
                      );
                    })}
                  </>
                )}
              </ScrollView>
            );
          })()}

          {inboxSelectedPage && !inboxSelectedConv && (
            <FlatList
              data={getInboxPageConvs(inboxSelectedPage)}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: 16, paddingBottom: bottomInset + 20 }}
              ListEmptyComponent={
                <View style={{ alignItems: "center", paddingTop: 60 }}>
                  <MaterialCommunityIcons name="message-text-outline" size={56} color={colors.primaryLight} />
                  <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 15, color: colors.textSecondary, marginTop: 12 }}>
                    {isAr ? "لا توجد محادثات لهذا البيج" : "No conversations for this page"}
                  </Text>
                </View>
              }
              renderItem={({ item: conv }) => (
                <Pressable
                  onPress={() => {
                    haptic();
                    setInboxSelectedConv(conv);
                    fetchInboxMessages(conv.id, conv.pageId);
                  }}
                  style={[styles.inboxConvCard, { backgroundColor: colors.card, borderColor: conv.unreadCount > 0 ? colors.primary + "40" : colors.border, flexDirection: isAr ? "row-reverse" : "row" }]}
                >
                  <View style={[styles.inboxConvAvatar, { backgroundColor: conv.platform === "instagram" ? "#E1306C" + "20" : "#1877F2" + "20", borderColor: conv.platform === "instagram" ? "#E1306C" : "#1877F2" }]}>
                    <Text style={[styles.inboxConvAvatarText, { color: conv.platform === "instagram" ? "#E1306C" : "#1877F2" }]}>
                      {conv.senderName?.charAt(0)?.toUpperCase() || "?"}
                    </Text>
                  </View>
                  <View style={[styles.inboxConvInfo, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                    <View style={[styles.inboxConvHeader, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                      <Text style={[styles.inboxConvName, { color: colors.text, fontFamily: conv.unreadCount > 0 ? "Poppins_700Bold" : "Poppins_500Medium" }]} numberOfLines={1}>
                        {conv.senderName}
                      </Text>
                      <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: colors.textSecondary }}>
                        {formatInboxTime(conv.updatedTime)}
                      </Text>
                    </View>
                    <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, color: colors.textSecondary, textAlign: isAr ? "right" : "left" }} numberOfLines={1}>
                      {conv.snippet || (isAr ? "بدون رسالة" : "No message")}
                    </Text>
                    <View style={[styles.inboxConvFooter, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                      <View style={[styles.inboxPlatformTag, { backgroundColor: conv.platform === "instagram" ? "#E1306C15" : "#1877F215" }]}>
                        <Ionicons name={conv.platform === "instagram" ? "logo-instagram" : "chatbubble"} size={10} color={conv.platform === "instagram" ? "#E1306C" : "#1877F2"} />
                        <Text style={[styles.inboxPlatformTagText, { color: conv.platform === "instagram" ? "#E1306C" : "#1877F2" }]}>
                          {conv.platform === "instagram" ? "Instagram" : "Messenger"}
                        </Text>
                      </View>
                      {conv.unreadCount > 0 && (
                        <View style={[styles.inboxConvBadge, { backgroundColor: colors.primary }]}>
                          <Text style={styles.inboxConvBadgeText}>{conv.unreadCount}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </Pressable>
              )}
            />
          )}

          {inboxSelectedConv && (
            <View style={{ flex: 1 }}>
              {inboxMsgLoading ? (
                <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
                  <ActivityIndicator size="large" color={colors.primary} />
                </View>
              ) : (
                <FlatList
                  data={inboxMessages}
                  keyExtractor={(item) => item.id}
                  inverted
                  contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
                  renderItem={({ item: msg }) => {
                    const imageAttachments = msg.attachments?.filter((a: any) => a.mime_type?.startsWith("image/") || a.image_data) || [];
                    return (
                      <View style={[{ flexDirection: "row", marginBottom: 8 }, msg.isFromPage ? { justifyContent: "flex-end" } : { justifyContent: "flex-start" }]}>
                        <View style={[styles.inboxMsgBubble, { maxWidth: width * 0.8 }, msg.isFromPage ? { backgroundColor: colors.primary, borderBottomRightRadius: 4 } : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderBottomLeftRadius: 4 }]}>
                          {imageAttachments.map((att: any, idx: number) => {
                            const imgUrl = att.image_data?.url || att.image_data?.preview_url || "";
                            if (!imgUrl) return null;
                            const isSelected = inboxSelectedImages.includes(imgUrl);
                            return (
                              <Pressable
                                key={idx}
                                onPress={() => { haptic(); toggleInboxImage(imgUrl); }}
                                style={{ marginBottom: 6, borderRadius: 10, overflow: "hidden", borderWidth: isSelected ? 2 : 0, borderColor: colors.success }}
                              >
                                <Image source={{ uri: imgUrl }} style={{ width: width * 0.6, height: width * 0.6 * (9/16), borderRadius: 10 }} contentFit="cover" />
                                {isSelected && (
                                  <View style={{ position: "absolute", top: 6, right: 6, backgroundColor: colors.success, borderRadius: 12, width: 24, height: 24, justifyContent: "center", alignItems: "center" }}>
                                    <Ionicons name="checkmark" size={16} color="#FFF" />
                                  </View>
                                )}
                              </Pressable>
                            );
                          })}
                          {msg.text ? (
                            <Text style={[styles.inboxMsgText, { color: msg.isFromPage ? "#FFF" : colors.text }]}>
                              {msg.text}
                            </Text>
                          ) : imageAttachments.length === 0 ? (
                            <Text style={[styles.inboxMsgText, { color: msg.isFromPage ? "#FFF" : colors.text }]}>
                              {msg.attachments?.length > 0 ? (isAr ? "📎 مرفق" : "📎 Attachment") : ""}
                            </Text>
                          ) : null}
                          <Text style={[styles.inboxMsgTime, { color: msg.isFromPage ? "rgba(255,255,255,0.6)" : colors.textSecondary }]}>
                            {new Date(msg.timestamp).toLocaleTimeString(isAr ? "ar-IQ" : "en", { hour: "2-digit", minute: "2-digit" })}
                          </Text>
                        </View>
                      </View>
                    );
                  }}
                />
              )}

              {inboxSelectedImages.length > 0 && !inboxOrderMode && (
                <View style={[styles.inboxOrderBar, { backgroundColor: colors.success, paddingBottom: 4 }]}>
                  <Pressable
                    onPress={() => { haptic(); setInboxOrderMode(true); setInboxOrderStep(0); setInboxOrderInput(""); }}
                    style={{ flexDirection: isAr ? "row-reverse" : "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 10 }}
                  >
                    <Ionicons name="add-circle" size={22} color="#FFF" />
                    <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 14, color: "#FFF" }}>
                      {isAr ? `تثبيت طلب جديد (${inboxSelectedImages.length} صورة)` : `Pin New Order (${inboxSelectedImages.length} images)`}
                    </Text>
                  </Pressable>
                </View>
              )}

              {inboxOrderMode && (
                <View style={[styles.inboxOrderPanel, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
                  {inboxOrderStep < INBOX_ORDER_STEPS.length ? (() => {
                    const step = INBOX_ORDER_STEPS[inboxOrderStep];
                    return (
                      <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
                        <View style={{ flexDirection: isAr ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                          <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13, color: colors.text }}>
                            {isAr ? step.labelAr : step.labelEn} {step.required ? "*" : `(${isAr ? "اختياري" : "optional"})`}
                          </Text>
                          <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: colors.textSecondary }}>
                            {inboxOrderStep + 1}/{INBOX_ORDER_STEPS.length}
                          </Text>
                        </View>
                        {step.type === "province" ? (
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                            {IRAQ_PROVINCES.map(p => (
                              <Pressable
                                key={p}
                                onPress={() => {
                                  haptic();
                                  setInboxOrderData(prev => ({ ...prev, customerProvince: p }));
                                  setInboxOrderStep(s => s + 1);
                                }}
                                style={[{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, marginRight: 6, borderWidth: 1 }, inboxOrderData.customerProvince === p ? { backgroundColor: colors.primary, borderColor: colors.primary } : { backgroundColor: colors.background, borderColor: colors.border }]}
                              >
                                <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 12, color: inboxOrderData.customerProvince === p ? "#FFF" : colors.text }}>{p}</Text>
                              </Pressable>
                            ))}
                          </ScrollView>
                        ) : (
                          <View style={{ flexDirection: isAr ? "row-reverse" : "row", gap: 8 }}>
                            <TextInput
                              style={[styles.inboxTextInput, { flex: 1, backgroundColor: colors.background, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left" }]}
                              value={inboxOrderInput}
                              onChangeText={setInboxOrderInput}
                              placeholder={isAr ? step.labelAr : step.labelEn}
                              placeholderTextColor={colors.textSecondary}
                              keyboardType={step.type === "number" || step.key.includes("Phone") ? "numeric" : "default"}
                              autoFocus
                            />
                            <Pressable
                              onPress={() => {
                                haptic();
                                if (inboxOrderInput.trim() || !step.required) {
                                  setInboxOrderData(prev => ({ ...prev, [step.key]: step.type === "number" ? parseInt(inboxOrderInput) || 5000 : inboxOrderInput.trim() }));
                                  setInboxOrderInput("");
                                  setInboxOrderStep(s => s + 1);
                                }
                              }}
                              style={[styles.inboxSendBtn, { backgroundColor: (inboxOrderInput.trim() || !step.required) ? colors.primary : colors.border }]}
                            >
                              <Ionicons name={inboxOrderInput.trim() || step.required ? "arrow-forward" : "play-skip-forward"} size={18} color="#FFF" />
                            </Pressable>
                            {!step.required && (
                              <Pressable
                                onPress={() => { haptic(); setInboxOrderInput(""); setInboxOrderStep(s => s + 1); }}
                                style={{ justifyContent: "center", paddingHorizontal: 6 }}
                              >
                                <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 11, color: colors.textSecondary }}>
                                  {isAr ? "تخطي" : "Skip"}
                                </Text>
                              </Pressable>
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })() : (
                    <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
                      <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 14, color: colors.text, textAlign: "center", marginBottom: 8 }}>
                        {isAr ? "تأكيد تثبيت الطلب" : "Confirm Order"}
                      </Text>
                      <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, color: colors.textSecondary, textAlign: "center" }}>
                        {inboxOrderData.customerName} • {inboxOrderData.customerProvince} • {inboxSelectedImages.length} {isAr ? "صورة" : "images"}
                      </Text>
                      <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
                        <Pressable
                          onPress={() => { haptic(); setInboxOrderMode(false); setInboxOrderStep(0); }}
                          style={{ flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: colors.border, alignItems: "center" }}
                        >
                          <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 13, color: colors.text }}>{isAr ? "إلغاء" : "Cancel"}</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => { haptic(); submitInboxOrder(); }}
                          style={{ flex: 2, paddingVertical: 10, borderRadius: 10, backgroundColor: colors.success, alignItems: "center" }}
                        >
                          <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13, color: "#FFF" }}>{isAr ? "تثبيت الطلب" : "Pin Order"}</Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                </View>
              )}

              {!inboxOrderMode && (
                <View style={[styles.inboxInputBar, { borderTopColor: colors.border, paddingBottom: bottomInset + 8 }]}>
                  <TextInput
                    style={[styles.inboxTextInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text, textAlign: isAr ? "right" : "left" }]}
                    value={inboxReplyText}
                    onChangeText={setInboxReplyText}
                    placeholder={isAr ? "اكتب رسالة..." : "Type a message..."}
                    placeholderTextColor={colors.textSecondary}
                    multiline
                  />
                  <Pressable
                    onPress={() => { haptic(); sendInboxReply(); }}
                    disabled={inboxSending || !inboxReplyText.trim()}
                    style={[styles.inboxSendBtn, { backgroundColor: inboxReplyText.trim() ? colors.primary : colors.border }]}
                  >
                    {inboxSending ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <Ionicons name="send" size={18} color="#FFF" />
                    )}
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  staffImageWrapper: {
    width: "100%",
    height: 200,
    position: "relative",
  },
  staffBgImage: {
    width: "100%",
    height: "100%",
  },
  staffGradientOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "70%",
  },
  staffOverlayContent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
  },
  staffHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  staffHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  staffHeaderCenter: {
    flex: 1,
    alignItems: "center",
  },
  staffHeaderTitle: {
    fontSize: 24,
    fontFamily: "Poppins_700Bold",
    color: "#C084FC",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  staffHeaderSub: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    color: "#FBCFE8",
    letterSpacing: 5,
    marginTop: -2,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  staffHeaderRight: {
    gap: 6,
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
  orderNumberBadge: {
    fontSize: 13,
    fontFamily: "Poppins_700Bold",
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
    flexWrap: "wrap",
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
    width: 75,
    height: 100,
    borderRadius: 10,
  },
  formProductFields: {
    flex: 1,
    gap: 8,
    justifyContent: "center",
  },
  formProductFieldRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  formProductFieldLabel: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
    width: 55,
  },
  formProductFieldInput: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    justifyContent: "center",
  },
  sizePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    minWidth: 36,
    alignItems: "center",
  },
  sizePillText: {
    fontSize: 11,
    fontFamily: "Poppins_500Medium",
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
    gap: 12,
  },
  totalsRow: {
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalItem: {
    alignItems: "center",
    gap: 4,
  },
  totalItemLabel: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
  },
  totalItemValue: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
  },
  totalDivider: {
    width: 1,
    height: 40,
  },
  totalDividerH: {
    height: 1,
    width: "100%",
  },
  discountInput: {
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
    textAlign: "center",
    minWidth: 90,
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
  loginImageWrapper: {
    width: "100%",
    height: 240,
    position: "relative",
  },
  loginBgImage: {
    width: "100%",
    height: "100%",
  },
  loginGradientOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "70%",
  },
  loginOverlayContent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  loginBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  lockIconContainer: {
    marginBottom: 16,
    marginTop: 12,
  },
  lockIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  loginTitle: {
    fontSize: 24,
    fontFamily: "Poppins_700Bold",
    textAlign: "center",
    color: "#A78BFA",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  loginSubtitle: {
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
    textAlign: "center",
    color: "#FBCFE8",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
    marginTop: 6,
  },
  loginFormScroll: {
    flex: 1,
  },
  loginFormContainer: {
    paddingHorizontal: 24,
    paddingTop: 28,
  },
  loginFieldLabel: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
    marginBottom: 8,
    marginTop: 4,
  },
  loginInput: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 15,
    fontFamily: "Poppins_400Regular",
    marginBottom: 16,
  },
  loginErrorText: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    textAlign: "center",
    marginBottom: 12,
  },
  loginButton: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 8,
  },
  loginButtonText: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
  },
  headerLeftGroup: {
    gap: 6,
  },
  headerRightGroup: {
    gap: 6,
  },
  staffCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    alignItems: "center",
    gap: 12,
  },
  staffCardIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  staffCardInfo: {
    flex: 1,
    gap: 2,
  },
  staffCardName: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  staffCardEmail: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
  },
  staffRemoveBtn: {
    padding: 8,
  },
  addStaffForm: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginTop: 16,
  },
  addStaffActions: {
    gap: 12,
    marginTop: 16,
  },
  addStaffActionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  addStaffActionText: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  addStaffButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed" as const,
    gap: 8,
    marginTop: 16,
  },
  dashboardSection: {
    marginBottom: 20,
    gap: 12,
  },
  dashboardTitle: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    marginBottom: 4,
  },
  dashboardCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    alignItems: "center",
    gap: 14,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  dashboardCardIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  dashboardCardContent: {
    flex: 1,
    gap: 2,
  },
  dashboardCardTitle: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  dashboardCardDesc: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
  },
  imagePickerButton: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: "dashed" as const,
    overflow: "hidden",
    marginBottom: 12,
  },
  pickedImage: {
    width: "100%",
    height: 200,
    borderRadius: 14,
  },
  pickedImageSmall: {
    width: "100%",
    height: 120,
    borderRadius: 14,
  },
  imagePickerPlaceholder: {
    height: 200,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  imagePickerPlaceholderSmall: {
    height: 100,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  imagePickerText: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
  },
  welcomeOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
  },
  welcomeCard: {
    width: "100%",
    borderRadius: 24,
    overflow: "hidden",
  },
  welcomeContent: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 24,
    gap: 16,
  },
  welcomeIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  welcomeTitle: {
    fontSize: 20,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    textAlign: "center",
    lineHeight: 30,
  },
  welcomeSubtitle: {
    fontSize: 15,
    fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.85)",
    textAlign: "center",
    lineHeight: 24,
  },
  welcomeButton: {
    backgroundColor: "#FBBF24",
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 24,
    marginTop: 8,
  },
  welcomeButtonText: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
    color: "#4C1D95",
  },
  summaryCard: {
    width: "100%",
    maxHeight: "80%",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
  },
  summaryTitle: {
    fontSize: 20,
    fontFamily: "Poppins_700Bold",
    textAlign: "center",
    marginBottom: 8,
  },
  summaryOrderNum: {
    fontSize: 24,
    fontFamily: "Poppins_700Bold",
    textAlign: "center",
    marginBottom: 16,
  },
  summaryRow: {
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  summaryText: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    flex: 1,
  },
  summaryProductRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    marginBottom: 4,
  },
  summaryTotalsRow: {
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  summaryTotalLabel: {
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
  },
  summaryTotalValue: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
  },
  summaryActions: {
    gap: 12,
    marginTop: 16,
  },
  summaryActionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  summaryActionText: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  searchBarContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 14,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  searchBarInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Poppins_400Regular",
    height: 48,
  },
  estimatedBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 6,
    marginHorizontal: 14,
    marginBottom: 6,
  },
  estimatedBadgeText: {
    fontSize: 11,
    fontFamily: "Poppins_500Medium",
  },
  zoomOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  zoomImage: {
    width: "90%",
    height: "80%",
  },
  zoomCloseBtn: {
    position: "absolute",
    top: 60,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  copyIcon: {
    padding: 4,
  },
  autoNoteBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 14,
    marginBottom: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  autoNoteText: {
    flex: 1,
    fontSize: 11,
    fontFamily: "Poppins_500Medium",
    lineHeight: 18,
  },
  orderActionButtons: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 8,
  },
  orderActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  orderActionBtnText: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
  },
  trackingBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
  },
  trackingBadgeText: {
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  statusBadgeText: {
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
  },
  statusOptionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  statusOptionText: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
  },
  receivedSummaryBox: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 12,
    gap: 12,
  },
  accountingTotalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    marginBottom: 16,
  },
  accountingTotalLabel: {
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
    marginBottom: 4,
  },
  accountingTotalValue: {
    fontSize: 28,
    fontFamily: "Poppins_700Bold",
  },
  accountingCatCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    gap: 12,
  },
  accountingCatHeader: {
    alignItems: "center",
    gap: 12,
  },
  accountingCatInfo: {
    flex: 1,
    gap: 2,
  },
  accountingCatTitle: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  accountingCatAmount: {
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
  },
  accountingCatStats: {
    gap: 8,
  },
  accountingStatBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  accountingStatText: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
  },
  accountingTabBar: {
    borderBottomWidth: 1,
    marginHorizontal: 16,
  },
  accountingTab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  accountingTabText: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
  },
  deliveryDateBox: {
    marginHorizontal: 14,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  deliveryDateRow: {
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  deliveryDateValue: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
  },
  deliveryDateLabel: {
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    flex: 1,
  },
  autoNoteInline: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
    borderTopWidth: 1,
  },
  autoNoteInlineText: {
    flex: 1,
    fontSize: 10,
    fontFamily: "Poppins_500Medium",
    lineHeight: 16,
  },
  pinDateBox: {
    alignItems: "center",
    justifyContent: "flex-start",
    marginHorizontal: 14,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  pinDateLabel: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  pinDateValue: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
  },
  mainActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  mainActionBtnText: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  counterBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  replaceItemRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  replaceItemImage: {
    width: 56,
    height: 56,
    borderRadius: 10,
  },
  replaceInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 15,
    fontFamily: "Poppins_500Medium",
    textAlignVertical: "center",
    textAlign: "right",
  },
  sizeChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  sectionLabel: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
    marginBottom: 10,
  },
  invoiceCaptureCard: {
    width: width - 48,
    minHeight: Math.round((width - 48) * 16 / 9),
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    overflow: "hidden",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  invoiceCaptureHeader: {
    paddingTop: 20,
    paddingBottom: 14,
    paddingHorizontal: 24,
    alignItems: "center",
  },
  invoiceCaptureHeaderTitle: {
    fontSize: 20,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
  },
  invoiceCaptureHeaderSub: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.7)",
    marginTop: 2,
  },
  invoiceCaptureBody: {
    padding: 20,
  },
  invoiceCaptureOrderBadge: {
    alignSelf: "center",
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 20,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 6,
  },
  invoiceCaptureOrderNum: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
    color: "#FDE68A",
  },
  invoiceCaptureRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  invoiceCaptureLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
    color: "#1F2937",
    textAlign: "right",
  },
  invoiceCaptureDivider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 12,
  },
  invoiceCaptureProductRow: {
    paddingVertical: 4,
  },
  invoiceCaptureProductText: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    color: "#374151",
    textAlign: "right",
  },
  invoiceCaptureTotalRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 6,
  },
  invoiceCaptureTotalLabel: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
    color: "#6B7280",
  },
  invoiceCaptureTotalValue: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
    color: "#1F2937",
  },
  invoiceCaptureDeliveryRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    backgroundColor: "#F3F4F6",
    padding: 10,
    borderRadius: 10,
  },
  invoiceCaptureDeliveryText: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    color: "#7C3AED",
  },
  invoiceCaptureDate: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: "#9CA3AF",
  },
  syncStatusCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  inboxBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#F44336",
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
  },
  inboxBadgeText: {
    fontFamily: "Poppins_700Bold",
    fontSize: 8,
    color: "#FFF",
  },
  inboxTotalBadge: {
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 6,
    marginBottom: 4,
  },
  inboxTotalBadgeText: {
    fontFamily: "Poppins_700Bold",
    fontSize: 10,
    color: "#FFF",
  },
  inboxSummaryCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  inboxSummaryBadge: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
  },
  inboxSummaryBadgeText: {
    fontFamily: "Poppins_700Bold",
    fontSize: 16,
    color: "#FFF",
  },
  inboxPageCard: {
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
    gap: 12,
  },
  inboxPageIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  inboxPageInfo: {
    flex: 1,
    gap: 4,
  },
  inboxPageName: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 14,
  },
  inboxPagePlatforms: {
    gap: 6,
  },
  inboxPlatformTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  inboxPlatformTagText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 10,
  },
  inboxPageBadge: {
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 6,
  },
  inboxPageBadgeText: {
    fontFamily: "Poppins_700Bold",
    fontSize: 10,
    color: "#FFF",
  },
  inboxConvCard: {
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  inboxConvAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
  },
  inboxConvAvatarText: {
    fontFamily: "Poppins_700Bold",
    fontSize: 18,
  },
  inboxConvInfo: {
    flex: 1,
    gap: 2,
  },
  inboxConvHeader: {
    justifyContent: "space-between",
    width: "100%",
    alignItems: "center",
  },
  inboxConvName: {
    fontSize: 13,
    flex: 1,
    marginRight: 8,
  },
  inboxConvFooter: {
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  inboxConvBadge: {
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  inboxConvBadgeText: {
    fontFamily: "Poppins_700Bold",
    fontSize: 9,
    color: "#FFF",
  },
  inboxMsgBubble: {
    maxWidth: width * 0.75,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  inboxMsgText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  inboxMsgTime: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    marginTop: 4,
    alignSelf: "flex-end",
  },
  inboxInputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  inboxTextInput: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    maxHeight: 100,
  },
  inboxSendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
  },
  inboxOrderBar: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.2)",
  },
  inboxOrderPanel: {
    borderTopWidth: 1,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center" as const,
    alignItems: "center" as const,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Poppins_600SemiBold",
    textAlign: "center" as const,
  },
});
