import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ResizeMode, Video } from "expo-av";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { BASE_URL } from "../utils/api"; // ✅ FIXED IMPORT

type Product = {
  product_id?: number;
  name: string;
  price: string;
  category: string;
  media?: string[];
  image?: string;
};

type Business = {
  id: number;
  businessname: string;
  phone: string;
  address: string;
  hours: string;
  rating: number;
  image: string;
  cover: string;
  latitude: number;
  longitude: number;
};

export default function BusinessProfile() {
  const [activeTab, setActiveTab] = useState<"Posting" | "Info" | "Reviews">(
    "Posting"
  );
  const [business, setBusiness] = useState<Business>({
    id: 0,
    businessname: "",
    phone: "",
    address: "",
    hours: "",
    rating: 0,
    image: "",
    cover: "",
    latitude: 0,
    longitude: 0,
  });

  const [products, setProducts] = useState<Product[]>([]);
  const [newProduct, setNewProduct] = useState({
    name: "",
    price: "",
    category: null as string | null,
    media: [] as string[],
  });

  const [businessId, setBusinessId] = useState<string | null>(null);
  const [viewerVisible, setViewerVisible] = useState(false);
  const [currentMedia, setCurrentMedia] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);

  useEffect(() => {
    (async () => {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission required",
          "Please allow access to your photo library."
        );
      }
    })();
  }, []);

  useEffect(() => {
    const loadBusiness = async () => {
      try {
        const id = await AsyncStorage.getItem("businessUserId");
        if (!id) {
          Alert.alert("Error", "No business logged in");
          return;
        }
        setBusinessId(id);
        fetchBusinessProfile(id);
        fetchProducts(id);
      } catch (err) {
        console.error("Error loading business ID:", err);
      }
    };
    loadBusiness();
  }, []);

  // =============================
  //     FETCH BUSINESS PROFILE
  // =============================
  const fetchBusinessProfile = (id: string) => {
    fetch(`${BASE_URL}/get_business_profile.php?business_id=${id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setBusiness(data.business);
        } else {
          Alert.alert("Error", data.message || "Business not found");
        }
      })
      .catch((err) => console.error(err));
  };

  // =============================
  //       FETCH PRODUCTS
  // =============================
  const fetchProducts = (id: string) => {
    fetch(`${BASE_URL}/get_products.php?business_id=${id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setProducts(data.products);
        } else {
          setProducts([]);
        }
      })
      .catch((err) => console.error(err));
  };

  // =============================
  //      UPDATE PROFILE IMAGE
  // =============================
  const pickProfileImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;

        if (!businessId) {
          Alert.alert("Error", "No business logged in");
          return;
        }

        const formData = new FormData();
        formData.append("business_id", businessId);
        formData.append("image", {
          uri: uri.startsWith("file://") ? uri : "file://" + uri,
          type: "image/jpeg",
          name: "profile.jpg",
        } as any);

        const res = await fetch(`${BASE_URL}/upload_business_image.php`, {
          method: "POST",
          body: formData,
        });

        const text = await res.text();
        const data = JSON.parse(text);

        if (data.success) {
          setBusiness((prev) => ({ ...prev, image: data.image_url }));
          Alert.alert("Success", "Profile image updated!");
        } else {
          Alert.alert("Upload Error", data.message || "Failed to upload image");
        }
      }
    } catch (err) {
      console.error("Upload error:", err);
      Alert.alert("Upload Error", "Network or server error");
    }
  };

  // =============================
  //     PICK PRODUCT MEDIA
  // =============================
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsMultipleSelection: true,
      quality: 1,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setNewProduct({
        ...newProduct,
        media: result.assets.map((asset) => asset.uri),
      });
    }
  };

  // =============================
  //     ADD PRODUCT / SERVICE
  // =============================
  const handleAddProduct = async () => {
    if (!businessId) {
      Alert.alert("Error", "No business logged in");
      return;
    }

    if (!newProduct.name || !newProduct.price || newProduct.media.length === 0) {
      Alert.alert(
        "Missing Fields",
        "Please enter product name, price, and at least one media file."
      );
      return;
    }

    const formData = new FormData();
    formData.append("business_id", businessId);
    formData.append("name", newProduct.name);
    formData.append("price", newProduct.price);
    formData.append("category", newProduct.category || "");

    newProduct.media.forEach((uri, index) => {
      const isVideoFile = uri.endsWith(".mp4") || uri.endsWith(".mov");
      formData.append("media[]", {
        uri,
        type: isVideoFile ? "video/mp4" : "image/jpeg",
        name: `upload_${index}.${isVideoFile ? "mp4" : "jpg"}`,
      } as any);
    });

    try {
      const res = await fetch(`${BASE_URL}/add_product.php`, {
        method: "POST",
        body: formData,
      });

      const text = await res.text();
      const result = JSON.parse(text);

      if (result.success) {
        Alert.alert("Success", "Product added!");
        setNewProduct({ name: "", price: "", category: null, media: [] });
        fetchProducts(businessId);
      } else {
        Alert.alert("Error", result.message || "Failed to add product");
      }
    } catch (err) {
      console.error("Network error:", err);
      Alert.alert("Error", "Unable to connect to the server");
    }
  };

  const openInGoogleMaps = () => {
    const { latitude, longitude, businessname } = business;
    const url = `https://www.google.com/maps?q=${latitude},${longitude}(${encodeURIComponent(
      businessname
    )})`;
    Linking.openURL(url);
  };

  // =============================
  //        UI RENDERING
  // =============================
  return (
    <View style={styles.container}>
      <View style={styles.heroWrapper}>
        <TouchableOpacity onPress={pickProfileImage}>
          {business.image ? (
            <Image source={{ uri: business.image }} style={styles.heroImage} />
          ) : (
            <View style={[styles.heroImage, { backgroundColor: "#ccc" }]} />
          )}
          <View style={styles.overlay} />
          <View style={styles.editImageOverlay}>
            <Ionicons name="camera" size={28} color="#fff" />
          </View>
        </TouchableOpacity>

        <View style={styles.overlayContent}>
          <Text style={styles.heroName}>{business.businessname}</Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={16} color="#FFD700" />
            <Text style={styles.ratingText}>{business.rating || 0} Rating</Text>
          </View>
          <Text style={styles.heroAddress}>{business.address}</Text>
        </View>
      </View>

      <View style={styles.tabRow}>
        {["Posting", "Info", "Reviews"].map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab as any)}
          >
            <Text
              style={activeTab === tab ? styles.activeTab : styles.tab}
            >
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.separator} />

      {/* =============================
            POSTING TAB
      ============================= */}
      {activeTab === "Posting" && (
        <FlatList
          data={products}
          keyExtractor={(item, index) =>
            item.product_id
              ? item.product_id.toString()
              : `temp-${index}`
          }
          numColumns={2}
          columnWrapperStyle={{
            justifyContent: "space-between",
            paddingHorizontal: 15,
            marginBottom: 10,
          }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.productGridCard}
              onPress={() => {
                setCurrentMedia(item.media?.[0] || null);
                setIsVideo(item.media?.[0]?.endsWith(".mp4") || false);
                setViewerVisible(true);
              }}
            >
              {item.media && item.media.length > 0 ? (
                <Image
                  source={{ uri: item.media[0] }}
                  style={styles.productImage}
                />
              ) : (
                <View
                  style={[
                    styles.productImage,
                    { backgroundColor: "#eee" },
                  ]}
                />
              )}

              <Text style={styles.productName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.productPrice}>₱{item.price}</Text>
              <Text style={styles.productAddress} numberOfLines={2}>
                {business.address}
              </Text>
            </TouchableOpacity>
          )}
          ListHeaderComponent={
            <View style={{ padding: 15 }}>
              <Text style={[styles.infoHeader, { marginTop: 20 }]}>
                Products / Services
              </Text>
            </View>
          }
        />
      )}

      {/* =============================
            INFO TAB
      ============================= */}
      {activeTab === "Info" && (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingBottom: 80,
            paddingHorizontal: 15,
          }}
        >
          <Text style={[styles.infoLabel, { marginTop: 10 }]}>Hours</Text>
          <Text style={styles.infoText}>{business.hours}</Text>

          <Text style={[styles.infoLabel, { marginTop: 10 }]}>Call</Text>
          <View style={styles.callRow}>
            <Text style={styles.infoText}>{business.phone}</Text>
            <Ionicons name="call-outline" size={20} color="#2ecc71" />
          </View>

          <Text style={[styles.infoLabel, { marginTop: 10 }]}>
            Address
          </Text>
          <Text style={styles.infoText}>{business.address}</Text>

          <TouchableOpacity
            style={[styles.mapButton, { marginTop: 10 }]}
            onPress={openInGoogleMaps}
          >
            <Text style={styles.mapButtonText}>Open in Google Maps</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* =============================
            MEDIA VIEWER
      ============================= */}
      <Modal visible={viewerVisible} transparent>
        <View style={styles.viewer}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setViewerVisible(false)}
          >
            <Ionicons name="close-circle" size={36} color="#fff" />
          </TouchableOpacity>

          {isVideo && currentMedia ? (
            <Video
              source={{ uri: currentMedia }}
              style={{ width: "100%", height: "70%" }}
              useNativeControls
resizeMode={ResizeMode.CONTAIN}
              shouldPlay
            />
          ) : currentMedia ? (
            <Image
              source={{ uri: currentMedia }}
              style={styles.viewerImage}
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  heroWrapper: { height: 200 },
  heroImage: { width: "100%", height: "100%" },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  overlayContent: { position: "absolute", bottom: 10, left: 10 },
  heroName: { color: "#fff", fontSize: 24, fontWeight: "bold" },
  ratingRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  ratingText: { color: "#fff", marginLeft: 4 },
  heroAddress: { color: "#fff", marginTop: 2 },
  editImageOverlay: {
    position: "absolute",
    bottom: 10,
    right: 10,
    backgroundColor: "rgba(0,0,0,0.5)",
    padding: 6,
    borderRadius: 20,
  },

  tabRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 10,
  },
  tab: { fontSize: 16, color: "#555" },
  activeTab: { fontSize: 16, fontWeight: "bold", color: "#007a33" },
  separator: { height: 1, backgroundColor: "#ddd", marginVertical: 8 },

  productGridCard: {
    width: "48%",
    marginBottom: 10,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#fff",
    elevation: 3,
  },

  productImage: {
    width: "100%",
    aspectRatio: 3 / 4,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    resizeMode: "cover",
    backgroundColor: "#f5f5f5",
  },

  productName: { fontSize: 20, fontWeight: "600", marginTop: 5 },
  productPrice: { fontSize: 14, color: "#777" },
  productAddress: { fontSize: 12, color: "#555", marginTop: 2 },

  infoHeader: { fontSize: 16, fontWeight: "600", marginBottom: 10 },
  infoLabel: { fontSize: 14, fontWeight: "bold" },
  infoText: { fontSize: 14, color: "#555" },
  callRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  mapButton: { backgroundColor: "#007a33", padding: 10, borderRadius: 6 },
  mapButtonText: {
    color: "#fff",
    fontWeight: "600",
    textAlign: "center",
  },

  viewer: { flex: 1, backgroundColor: "#000", justifyContent: "center" },
  viewerImage: {
    width: "100%",
    height: "70%",
    resizeMode: "contain",
  },
  closeButton: {
    position: "absolute",
    top: 40,
    right: 20,
    zIndex: 10,
  },
});
