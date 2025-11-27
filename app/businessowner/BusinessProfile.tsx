import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Video } from "expo-av";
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
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import DropDownPicker from "react-native-dropdown-picker";
import { BASE_URL } from "../utils/api";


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
  businessname: string; // updated to businessname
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
const [activeTab, setActiveTab] = useState<"Posting" | "Info" | "Reviews">("Posting");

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

  const [businessId, setBusinessId] = useState<string | null>(null); // logged-in business ID

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([
    { label: "Bouquet", value: "Bouquet" },
    { label: "Sunflower", value: "Sunflower" },
    { label: "Dresses", value: "Dresses" },
    { label: "Shorts", value: "Shorts" },
  ]);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productModalVisible, setProductModalVisible] = useState(false);

  const [viewerVisible, setViewerVisible] = useState(false);
  const [currentMedia, setCurrentMedia] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);

  const [menuVisible, setMenuVisible] = useState<number | null>(null);

  // Request media library permission
  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission required", "Please allow access to your photo library.");
      }
    })();
  }, []);

  // Load business ID from AsyncStorage and fetch data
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

  // Fetch business info
  const fetchBusinessProfile = (id: string) => {
fetch(`${BASE_URL}get_business_profile.php?business_id=${id}`)      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setBusiness(data.business);
        } else {
          Alert.alert("Error", data.message || "Business not found");
        }
      })
      .catch((err) => console.error(err));
  };

  // Fetch products
  const fetchProducts = (id: string) => {
fetch(`${BASE_URL}/get_products.php?business_id=${id}`)
    .then((res) => res.json())
    .then((data) => {
      if (data.success) {
        setProducts(data.products);
      } else {
        setProducts([]);
        Alert.alert("Error", data.message || "Failed to load products");
      }
    })
    .catch((err) => console.error(err));
};


  // Upload profile image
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

      const res = await fetch(`${BASE_URL}/upload_business_image.php`,
        {
          method: "POST",
          body: formData,
        }
      );

      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (err) {
        console.error("JSON parse error:", err, text);
        Alert.alert("Error", "Invalid server response");
        return;
      }

      if (data.success) {
        // Update state with the new image URL from server
        setBusiness((prev) => ({ ...prev, image: data.image_url }));

        // Use setTimeout to guarantee alert pops after state update
        setTimeout(() => {
          Alert.alert("Success", data.message || "Profile image updated successfully!");
        }, 100);
      } else {
        Alert.alert("Upload Error", data.message || "Failed to upload image");
      }
    }
  } catch (err) {
    console.error("Upload error:", err);
    Alert.alert("Upload Error", "Network or server error");
  }
};

  // Upload product media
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

  const handleAddProduct = async () => {
    if (!businessId) {
      Alert.alert("Error", "No business logged in");
      return;
    }

    if (!newProduct.name || !newProduct.price || newProduct.media.length === 0) {
      Alert.alert(
        "Missing Fields",
        "Please enter product name, price, and at least one image/video."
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
      if (!text) {
        Alert.alert("Server Error", "Empty response received from server.");
        return;
      }

      let result;
      try {
        result = JSON.parse(text);
      } catch (err) {
        console.error("JSON parse failed:", err);
        Alert.alert("Server Error", "Invalid response format from server.");
        return;
      }

      if (result.success) {
        Alert.alert("Success", "Product/Service added!");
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

  const handleEditProduct = (product: Product) => {
    setSelectedProduct(product);
    setNewProduct({
      name: product.name,
      price: product.price,
      category: product.category,
      media: product.media || [],
    });
    Alert.alert("Edit Mode", "You can now modify this product’s details in the fields above.");
  };

  const openInGoogleMaps = () => {
    const { latitude, longitude, businessname } = business;
    const url = `https://www.google.com/maps?q=${latitude},${longitude}(${encodeURIComponent(
      businessname
    )})`;
    Linking.openURL(url);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.heroWrapper}>
                <TouchableOpacity onPress={pickProfileImage}>
          {business.image ? (
            <Image
              source={{ uri: `${BASE_URL}/${business.image}`,
 }}
              style={styles.heroImage}
            />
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

      {/* Tabs */}
      <View style={styles.tabRow}>
       {["Posting", "Info", "Reviews"].map((tab) => (
          <TouchableOpacity key={tab} onPress={() => setActiveTab(tab as any)}>
            <Text style={activeTab === tab ? styles.activeTab : styles.tab}>{tab}</Text>
          </TouchableOpacity>
        ))}

      </View>
      <View style={styles.separator} />

      {/* === Posting Section === */}
      {activeTab === "Posting" && (
        <FlatList
          data={products}
          keyExtractor={(item, index) =>
            item.product_id ? item.product_id.toString() : `temp-${index}`
          }
          numColumns={2}
          columnWrapperStyle={{ justifyContent: "space-between" }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.productGridCard}
              onPress={() => {
                setSelectedProduct(item);
                setProductModalVisible(true);
              }}
            >
              {item.media && item.media.length > 0 ? (
                <TouchableOpacity
                  onPress={() => {
                    setCurrentMedia(item.media![0]);
                    setIsVideo(item.media![0].endsWith(".mp4"));
                    setViewerVisible(true);
                  }}
                >
                  <Image source={{ uri: item.media[0] }} style={styles.productImage} />
                  {item.media[0].endsWith(".mp4") && (
                    <View style={styles.videoOverlay}>
                      <Ionicons name="play-circle" size={40} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              ) : (
                <View style={[styles.productImage, { backgroundColor: "#eee" }]} />
              )}
              <Text style={styles.productName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.productPrice}>₱{item.price}</Text>
            </TouchableOpacity>
          )}
          scrollEnabled={true}
          nestedScrollEnabled={true}
          ListHeaderComponent={
            <View style={{ padding: 15 }}>
              {/* Post Card */}
              <View style={styles.postCard}>
                <View style={styles.postRow}>
                  <Ionicons
                    name="storefront"
                    size={36}
                    color="#007a33"
                    style={styles.avatarIcon}
                  />
                  <TextInput
                    style={styles.postInput}
                    placeholder="Enter Product or Service name."
                    value={newProduct.name}
                    onChangeText={(t) => setNewProduct({ ...newProduct, name: t })}
                  />
                </View>

                <View style={styles.inputRow}>
                  <Ionicons name="pricetag" size={20} color="#777" />
                  <TextInput
                    style={styles.inputField}
                    placeholder="Enter Price (₱)"
                    keyboardType="numeric"
                    value={newProduct.price}
                    onChangeText={(t) => setNewProduct({ ...newProduct, price: t })}
                  />
                </View>

                <View style={{ marginBottom: 10 }}>
                  <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 6 }}>
                    Category / Service Type
                  </Text>
                  <View style={styles.inputRow}>
                    <Ionicons name="list" size={20} color="#777" />
                    <DropDownPicker
                      open={open}
                      value={newProduct.category}
                      items={items}
                      setOpen={setOpen}
                      setValue={(callback) =>
                        setNewProduct((prev) => ({ ...prev, category: callback(prev.category) }))
                      }
                      setItems={setItems}
                      style={styles.dropdownStyled}
                      dropDownContainerStyle={styles.dropdownContainer}
                      placeholder="Pick a category / services offered"
                      textStyle={{ fontSize: 14 }}
                    />
                  </View>
                </View>

                <TouchableOpacity style={styles.imageUploadButton} onPress={pickImage}>
                  <Ionicons name="camera" size={18} color="#007a33" />
                  <Text style={styles.imageUploadText}>Upload Media</Text>
                </TouchableOpacity>

                {newProduct.media.length > 0 && (
                  <ScrollView
                    horizontal
                    nestedScrollEnabled={true}
                    showsHorizontalScrollIndicator={false}
                  >
                    {newProduct.media.map((uri, idx) =>
                      uri.endsWith(".mp4") ? (
                        <TouchableOpacity
                          key={idx}
                          onPress={() => {
                            setCurrentMedia(uri);
                            setIsVideo(true);
                            setViewerVisible(true);
                          }}
                        >
                          <View style={styles.videoThumb}>
                            <Ionicons name="play-circle" size={32} color="#fff" />
                          </View>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          key={idx}
                          onPress={() => {
                            setCurrentMedia(uri);
                            setIsVideo(false);
                            setViewerVisible(true);
                          }}
                        >
                          <Image source={{ uri }} style={styles.previewImage} />
                        </TouchableOpacity>
                      )
                    )}
                  </ScrollView>
                )}

                <TouchableOpacity style={styles.postButton} onPress={handleAddProduct}>
                  <Text style={styles.postButtonText}>Post Product / Service</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.infoHeader, { marginTop: 20 }]}>Products / Services</Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 80 }}
        />
      )}

      {/* === INFO TAB === */}
      {activeTab === "Info" && (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 80, paddingHorizontal: 15 }}>
          <Text style={[styles.infoLabel, { marginTop: 10 }]}>Hours</Text>
          <Text style={styles.infoText}>{business.hours}</Text>

          <Text style={[styles.infoLabel, { marginTop: 10 }]}>Call</Text>
          <View style={styles.callRow}>
            <Text style={styles.infoText}>{business.phone}</Text>
            <Ionicons name="call-outline" size={20} color="#2ecc71" />
          </View>

          <Text style={[styles.infoLabel, { marginTop: 10 }]}>Address</Text>
          <Text style={styles.infoText}>{business.address}</Text>

          <TouchableOpacity style={[styles.mapButton, { marginTop: 10 }]} onPress={openInGoogleMaps}>
            <Text style={styles.mapButtonText}>Open in Google Maps</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* === Media Viewer Modal === */}
      <Modal visible={viewerVisible} transparent>
        <View style={styles.viewer}>
          <TouchableOpacity style={styles.closeButton} onPress={() => setViewerVisible(false)}>
            <Ionicons name="close-circle" size={36} color="#fff" />
          </TouchableOpacity>
          {isVideo && currentMedia ? (
            <Video
              source={{ uri: currentMedia }}
              style={{ width: "100%", height: "70%" }}
              useNativeControls
              resizeMode={"contain" as any}
              shouldPlay
            />
          ) : currentMedia ? (
            <Image source={{ uri: currentMedia }} style={styles.viewerImage} />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

// === Styles ===
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  heroWrapper: { height: 200 },
  heroImage: { width: "100%", height: "100%" },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)" },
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
  tabRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 10 },
  tab: { fontSize: 16, color: "#555" },
  activeTab: { fontSize: 16, fontWeight: "bold", color: "#007a33" },
  separator: { height: 1, backgroundColor: "#ddd", marginVertical: 8 },
  productGridCard: { width: "48%", marginBottom: 15 },
  productImage: { width: "100%", height: 120, borderRadius: 8 },
  productName: { fontSize: 14, fontWeight: "600", marginTop: 5 },
  productPrice: { fontSize: 12, color: "#777" },
  videoOverlay: { position: "absolute", top: 40, left: 40 },
  postCard: { backgroundColor: "#fff", padding: 10, borderRadius: 10, marginBottom: 15 },
  postRow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  avatarIcon: { marginRight: 10 },
  postInput: { flex: 1, borderBottomWidth: 1, borderColor: "#ccc", paddingVertical: 4 },
  inputRow: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: "#ccc", paddingVertical: 4, marginBottom: 10 },
  inputField: { flex: 1, marginLeft: 8 },
  dropdownStyled: { borderWidth: 1, borderColor: "#ccc", marginLeft: 8 },
  dropdownContainer: { borderWidth: 1, borderColor: "#ccc" },
  imageUploadButton: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  imageUploadText: { marginLeft: 6, color: "#007a33" },
  previewImage: { width: 70, height: 70, borderRadius: 6, marginRight: 6 },
  videoThumb: { width: 70, height: 70, borderRadius: 6, backgroundColor: "#000", justifyContent: "center", alignItems: "center", marginRight: 6 },
  postButton: { backgroundColor: "#007a33", paddingVertical: 8, borderRadius: 6, marginTop: 10 },
  postButtonText: { color: "#fff", textAlign: "center", fontWeight: "600" },
  infoHeader: { fontSize: 16, fontWeight: "600", marginBottom: 10 },
  infoLabel: { fontSize: 14, fontWeight: "bold" },
  infoText: { fontSize: 14, color: "#555" },
  callRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  mapButton: { backgroundColor: "#007a33", padding: 10, borderRadius: 6 },
  mapButtonText: { color: "#fff", fontWeight: "600", textAlign: "center" },
  viewer: { flex: 1, backgroundColor: "#000", justifyContent: "center", alignItems: "center" },
  viewerImage: { width: "100%", height: "70%", resizeMode: "contain" },
  closeButton: { position: "absolute", top: 30, right: 20 },
});

