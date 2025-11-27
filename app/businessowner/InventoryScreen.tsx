import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Picker } from "@react-native-picker/picker";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { BASE_URL } from "../utils/api"; // ✅ FIXED IMPORT


interface Product {
  product_id: number;
  name: string;
  price: number;
  category: string;
  quantity: number;
}


export default function InventoryScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"add" | "list" | "categories">("add");

  // Add Product fields
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [image, setImage] = useState<string | null>(null);

  // Category tab
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Bulk stock modal
  const [stockModalVisible, setStockModalVisible] = useState(false);
  const [stockAmount, setStockAmount] = useState("1");
  const [stockAction, setStockAction] = useState<"add" | "remove">("add");
  const [activeProductId, setActiveProductId] = useState<number | null>(null);

  const [businessId, setBusinessId] = useState<string | null>(null);

  // Load business ID
  useEffect(() => {
    const loadBusinessId = async () => {
      const id = await AsyncStorage.getItem("businessUserId");
      if (!id) {
        Alert.alert("Error", "No business logged in");
        return;
      }
      setBusinessId(id);
      fetchProducts(id);
    };
    loadBusinessId();
  }, []);

  const fetchProducts = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}get_products2.php?business_id=${id}`);
      const data = await res.json();

      if (Array.isArray(data)) {
        const clean: Product[] = data.map((p: any) => ({
          product_id: Number(p.product_id),
          name: p.name,
          price: Number(p.price) || 0,
          category: p.category || "Uncategorized",
          quantity: Number(p.quantity) || 0,
        }));

        setProducts(clean);

        const uniqueCats = [
          ...new Set(clean.map((p) => p.category).filter((c) => c && c !== "")),
        ];
        setCategories(uniqueCats);
      }
    } catch {
      Alert.alert("Error", "Failed to load products.");
    } finally {
      setLoading(false);
    }
  };

  /** 🧩 Pick Image **/
  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission required", "Allow access to your photos.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImage(result.assets[0].uri);
    }
  };

  /** 🧩 Add New Product **/
  const addProduct = async () => {
    if (!businessId) {
      Alert.alert("Error", "No business logged in");
      return;
    }

    const finalCategory =
      newCategory === "other" ? customCategory.trim() : newCategory.trim();

    if (!newName.trim() || !newPrice || !finalCategory) {
      Alert.alert("Missing fields", "Please fill in name, price, and category.");
      return;
    }

    const formData = new FormData();
    formData.append("business_id", businessId);
    formData.append("name", newName.trim());
    formData.append("price", newPrice);
    formData.append("category", finalCategory);

    if (image) {
      const filename = image.split("/").pop() || "photo.jpg";
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : `image/jpeg`;
      formData.append("media[]", { uri: image, name: filename, type } as any);
    }

    try {
      const res = await fetch(`${BASE_URL}add_product.php`, {
        method: "POST",
        body: formData,
        headers: { "Content-Type": "multipart/form-data" },
      });

      const data = await res.json();
      if (data.success) {
        Alert.alert("Success", "Product added successfully!");
        setNewName("");
        setNewPrice("");
        setNewCategory("");
        setCustomCategory("");
        setImage(null);
        fetchProducts(businessId);
      } else {
        Alert.alert("Error", data.message || "Failed to add product.");
      }
    } catch (err) {
      Alert.alert("Error", "Cannot connect to server.");
    }
  };

  /** 🧮 Update Stock **/
  const adjustStock = async (product_id: number, action: "add" | "remove", amount: number) => {
    if (!businessId) return;
    try {
      const res = await fetch(`${BASE_URL}update_stock.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id, action, amount }),
      });

      const data = await res.json();
      if (data.success) {
        Alert.alert("Success", `Stock ${action === "add" ? "added" : "removed"} successfully!`);
        fetchProducts(businessId);
      } else {
        Alert.alert("Error", data.message || "Failed to update stock.");
      }
    } catch {
      Alert.alert("Error", "Connection problem.");
    }
  };

  /** 🧮 Render Product **/
  const renderProduct = ({ item }: { item: Product }) => (
    <View style={styles.productCard}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.meta}>
          ₱{item.price.toFixed(2)} • {item.category}
        </Text>
        <Text style={styles.stock}>Stock: {item.quantity}</Text>
      </View>

      <View style={styles.stockControls}>
        <TouchableOpacity
          style={[styles.stockBtn, { backgroundColor: "#43A047" }]}
          onPress={() => {
            setActiveProductId(item.product_id);
            setStockAction("add");
            setStockAmount("1");
            setStockModalVisible(true);
          }}
        >
          <Text style={styles.stockBtnText}>+</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.stockBtn, { backgroundColor: "#E53935" }]}
          onPress={() => {
            if (item.quantity <= 0) {
              Alert.alert("Notice", "No stock to remove.");
              return;
            }
            setActiveProductId(item.product_id);
            setStockAction("remove");
            setStockAmount("1");
            setStockModalVisible(true);
          }}
        >
          <Text style={styles.stockBtnText}>-</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  /** 🧭 Category Grid **/
  const renderCategoryGrid = () => {
    if (selectedCategory) {
      const filtered = products.filter((p) => p.category === selectedCategory);
      return (
        <View style={{ flex: 1 }}>
          <View style={styles.categoryHeader}>
            <TouchableOpacity onPress={() => setSelectedCategory(null)}>
              <Ionicons name="arrow-back" size={22} color="#2E7D32" />
            </TouchableOpacity>
            <Text style={styles.categoryTitle}>{selectedCategory}</Text>
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(i) => String(i.product_id)}
            renderItem={renderProduct}
            ListEmptyComponent={
              <Text style={{ textAlign: "center", marginTop: 20 }}>
                No products found in this category.
              </Text>
            }
          />
        </View>
      );
    }

    return (
      <FlatList
        data={categories}
        keyExtractor={(item) => item}
        numColumns={2}
        contentContainerStyle={{ padding: 16 }}
        renderItem={({ item }) => {
          const count = products.filter((p) => p.category === item).length;
          return (
            <TouchableOpacity
              style={styles.categoryCard}
              onPress={() => setSelectedCategory(item)}
            >
              <Ionicons name="pricetag-outline" size={28} color="#2E7D32" />
              <Text style={styles.catName}>{item}</Text>
              <Text style={styles.catCount}>{count} items</Text>
            </TouchableOpacity>
          );
        }}
      />
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      {/* Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => setTab("add")}
          style={[styles.tab, tab === "add" && styles.activeTab]}
        >
          <Ionicons
            name="add-circle-outline"
            size={20}
            color={tab === "add" ? "#2E7D32" : "#666"}
          />
          <Text style={tab === "add" ? styles.activeText : styles.tabText}>
            Add
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setTab("list")}
          style={[styles.tab, tab === "list" && styles.activeTab]}
        >
          <Ionicons
            name="list-outline"
            size={20}
            color={tab === "list" ? "#2E7D32" : "#666"}
          />
          <Text style={tab === "list" ? styles.activeText : styles.tabText}>
            List
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setTab("categories")}
          style={[styles.tab, tab === "categories" && styles.activeTab]}
        >
          <Ionicons
            name="grid-outline"
            size={20}
            color={tab === "categories" ? "#2E7D32" : "#666"}
          />
          <Text
            style={tab === "categories" ? styles.activeText : styles.tabText}
          >
            Categories
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {tab === "list" && (
        <FlatList
          data={products}
          keyExtractor={(i) => String(i.product_id)}
          renderItem={renderProduct}
          refreshing={loading}
          onRefresh={() => businessId && fetchProducts(businessId)}
          contentContainerStyle={{ padding: 12 }}
        />
      )}

      {tab === "categories" && <View style={{ flex: 1 }}>{renderCategoryGrid()}</View>}

      {tab === "add" && (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.form}>
            <Text style={styles.formTitle}>Add New Product</Text>

            <TextInput
              placeholder="Product Name"
              style={styles.input}
              value={newName}
              onChangeText={setNewName}
            />
            <TextInput
              placeholder="Price"
              keyboardType="decimal-pad"
              style={styles.input}
              value={newPrice}
              onChangeText={(t) => setNewPrice(t.replace(/[^0-9.]/g, ""))}
            />

            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={newCategory}
                onValueChange={(value) => setNewCategory(value)}
              >
                <Picker.Item label="Select Category" value="" />
                {categories.map((cat) => (
                  <Picker.Item key={cat} label={cat} value={cat} />
                ))}
                <Picker.Item label="Other (Type New)" value="other" />
              </Picker>
            </View>

            {newCategory === "other" && (
              <TextInput
                placeholder="Enter new category"
                style={styles.input}
                value={customCategory}
                onChangeText={setCustomCategory}
              />
            )}

            <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
              <Ionicons name="image-outline" size={20} color="#2E7D32" />
              <Text style={{ color: "#2E7D32", marginLeft: 6 }}>Select Image</Text>
            </TouchableOpacity>

            {image && (
              <Image
                source={{ uri: image }}
                style={{ width: 120, height: 120, marginTop: 10, borderRadius: 10, alignSelf: "center" }}
              />
            )}

            <TouchableOpacity style={styles.addBtn} onPress={addProduct}>
              <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
              <Text style={styles.addBtnText}>Add Product</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Bulk Stock Modal */}
      <Modal
        visible={stockModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setStockModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={{ fontWeight: "700", marginBottom: 10 }}>
              {stockAction === "add" ? "Add Stock" : "Remove Stock"}
            </Text>
            <TextInput
              style={styles.modalInput}
              keyboardType="number-pad"
              value={stockAmount}
              onChangeText={setStockAmount}
            />
            <View style={{ flexDirection: "row", marginTop: 12 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: "#2E7D32" }]}
                onPress={() => {
                  const amount = parseInt(stockAmount);
                  if (activeProductId && !isNaN(amount) && amount > 0) {
                    Alert.alert(
                      "Confirm",
                      `Are you sure you want to ${stockAction} ${amount} item(s)?`,
                      [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Yes",
                          onPress: () => {
                            adjustStock(activeProductId, stockAction, amount);
                            setStockModalVisible(false);
                          },
                        },
                      ]
                    );
                  }
                }}
              >
                <Text style={{ color: "#fff", fontWeight: "700" }}>Confirm</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: "#E53935" }]}
                onPress={() => setStockModalVisible(false)}
              >
                <Text style={{ color: "#fff", fontWeight: "700" }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9f9f9" },
  tabBar: { flexDirection: "row", backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#ddd", justifyContent: "space-around" },
  tab: { flex: 1, paddingVertical: 10, alignItems: "center" },
  tabText: { color: "#666", fontWeight: "600", marginTop: 3 },
  activeTab: { borderBottomWidth: 3, borderBottomColor: "#2E7D32" },
  activeText: { color: "#2E7D32", fontWeight: "700", marginTop: 3 },
  productCard: { flexDirection: "row", alignItems: "center", padding: 12, backgroundColor: "#fff", marginBottom: 8, borderRadius: 8 },
  name: { fontWeight: "700", fontSize: 16 },
  meta: { color: "#666", marginTop: 4 },
  stock: { color: "#333", fontSize: 14, marginTop: 4 },
  stockControls: { flexDirection: "row", alignItems: "center" },
  stockBtn: { 
  width: 48,          // make button square
  height: 48,         // make button square
  justifyContent: "center", 
  alignItems: "center", 
  borderRadius: 12,   // rounded corners
  marginLeft: 6, 
},
stockBtnText: { 
  color: "#fff", 
  fontWeight: "700",  // bolder text
  fontSize: 20,       // bigger text
},
  form: { padding: 16 },
  formTitle: { fontWeight: "700", fontSize: 18, marginBottom: 12, color: "#2E7D32", textAlign: "center" },
  input: { borderWidth: 1, borderColor: "#ddd", borderRadius: 8, padding: 10, marginBottom: 10, backgroundColor: "#fff" },
  pickerContainer: { borderWidth: 1, borderColor: "#ddd", borderRadius: 8, marginBottom: 8, backgroundColor: "#fff" },
  imagePicker: { flexDirection: "row", alignItems: "center", padding: 10, borderRadius: 8, borderWidth: 1, borderColor: "#2E7D32", justifyContent: "center", backgroundColor: "#E8F5E9", marginTop: 8 },
  addBtn: { backgroundColor: "#2E7D32", flexDirection: "row", justifyContent: "center", alignItems: "center", padding: 12, borderRadius: 8, marginTop: 12, gap: 6 },
  addBtnText: { color: "#fff", fontWeight: "700" },
  categoryCard: { flex: 1, backgroundColor: "#fff", padding: 12, margin: 6, borderRadius: 8, alignItems: "center" },
  catName: { fontWeight: "700", fontSize: 16, marginTop: 6 },
  catCount: { color: "#666", marginTop: 4 },
  categoryHeader: { flexDirection: "row", alignItems: "center", padding: 12 },
  categoryTitle: { fontWeight: "700", fontSize: 18, marginLeft: 8 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center" },
  modalContent: { backgroundColor: "#fff", borderRadius: 12, padding: 20, width: "80%" },
  modalInput: { borderWidth: 1, borderColor: "#ddd", borderRadius: 8, padding: 10, marginBottom: 12 },
  modalBtn: { flex: 1, padding: 10, borderRadius: 6, alignItems: "center", marginHorizontal: 4 },
});

