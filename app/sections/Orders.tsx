import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BASE_URL } from '../utils/api';

interface Order {
  order_id: string;
  product_id: string;
  product_name: string;
  product_price: string;
  product_image: string | null;
  quantity: string;
  total_price: string;
  status: string;
  reference_code: string;
  created_at: string;
}

interface GroupedOrders {
  reference_code: string;
  orders: Order[];
}

const OrdersScreen = () => {
  const [groupedOrders, setGroupedOrders] = useState<GroupedOrders[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedRefs, setExpandedRefs] = useState<{ [key: string]: boolean }>({});

  const [userId, setUserId] = useState<string | null>(null);

  // ⭐ Review modal
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // ✅ List of order_ids already reviewed by this user
  const [reviewedOrderIds, setReviewedOrderIds] = useState<string[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        let storedUserId = await AsyncStorage.getItem('userId');

        // Fallback: try "user"
        if (!storedUserId) {
          const userData = await AsyncStorage.getItem('user');
          if (userData) {
            const parsed = JSON.parse(userData);
            storedUserId = parsed.id?.toString();
          }
        }

        if (!storedUserId) {
          console.log('❌ No user ID found (userId or user)');
          setLoading(false);
          return;
        }

        setUserId(storedUserId);

        // 1) Fetch reviewed order_ids (NOT product_ids anymore)
        try {
          const reviewedRes = await fetch(
            `${BASE_URL}/get_user_order_reviews.php?user_id=${storedUserId}`
          );
          const reviewedText = await reviewedRes.text();
          let reviewedData;
          try {
            reviewedData = JSON.parse(reviewedText);
          } catch (e) {
            console.error('Invalid JSON from get_user_order_reviews:', reviewedText);
          }

          if (reviewedData?.success && Array.isArray(reviewedData.order_ids)) {
            const idsAsString = reviewedData.order_ids.map((id: number | string) =>
              String(id)
            );
            setReviewedOrderIds(idsAsString);
          }
        } catch (e) {
          console.error('Error fetching reviewed order ids:', e);
        }

        // 2) Fetch orders
        const response = await fetch(
          `${BASE_URL}/load_orders.php?user_id=${storedUserId}`
        );
        const data = await response.json();

        if (data.success) {
          const grouped: Record<string, Order[]> = {};
          data.orders.forEach((order: Order) => {
            if (!grouped[order.reference_code]) {
              grouped[order.reference_code] = [];
            }
            grouped[order.reference_code].push(order);
          });

          setGroupedOrders(
            Object.keys(grouped).map((key) => ({
              reference_code: key,
              orders: grouped[key],
            }))
          );
        } else {
          console.log('❌ Failed to load orders:', data.message);
        }
      } catch (error) {
        console.error('Error loading orders:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const toggleExpand = (refCode: string) => {
    setExpandedRefs((prev) => ({
      ...prev,
      [refCode]: !prev[refCode],
    }));
  };

  const openReviewModal = (order: Order) => {
    if (!userId) {
      alert('Login required to submit a review.');
      return;
    }
    setSelectedOrder(order);
    setRating(0);
    setComment('');
    setReviewModalVisible(true);
  };

  const handleSubmitReview = async () => {
    if (!userId || !selectedOrder) {
      alert('Missing user or order info.');
      return;
    }

    if (!rating) {
      alert('Please select a rating.');
      return;
    }
    if (!comment.trim()) {
      alert('Please enter a review.');
      return;
    }

    const payload = {
      user_id: userId,
      product_id: selectedOrder.product_id,
      order_id: selectedOrder.order_id, // ✅ link review to this specific order row
      rating,
      comment,
    };

    try {
      setSubmittingReview(true);

      const res = await fetch(`${BASE_URL}/add_product_review.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const text = await res.text();

      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error('Invalid JSON from add_product_review:', text);
        alert('Server error. Please try again.');
        return;
      }

      if (data.success) {
        alert('Thank you! Your review was submitted.');

        // ✅ Mark THIS ORDER as reviewed (not all with same product)
        const idStr = String(selectedOrder.order_id);
        setReviewedOrderIds((prev) =>
          prev.includes(idStr) ? prev : [...prev, idStr]
        );

        setReviewModalVisible(false);
      } else {
        alert(data.message || 'Unable to submit review.');
      }
    } catch (e) {
      console.error('Submit review error:', e);
      alert('Something went wrong.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const Star = ({ filled }: { filled: boolean }) => (
    <Text style={filled ? styles.starFilled : styles.starEmpty}>★</Text>
  );

  const renderProduct = (item: Order) => {
    const isConfirmed = item.status?.toLowerCase() === 'confirmed';
    const orderIdStr = String(item.order_id);
    const alreadyReviewed = reviewedOrderIds.includes(orderIdStr);

    return (
      <View key={item.order_id} style={styles.card}>
        {item.product_image ? (
          <Image
            source={{ uri: `${BASE_URL}/${item.product_image}` }}
            style={styles.image}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.image, { backgroundColor: '#ddd' }]} />
        )}

        <View style={styles.details}>
          <Text style={styles.name}>{item.product_name}</Text>
          <Text style={styles.price}>₱{item.product_price}</Text>
          <Text style={styles.quantity}>Quantity: {item.quantity}</Text>
          <Text style={styles.total}>Total: ₱{item.total_price}</Text>
          <Text style={[styles.status, isConfirmed && { color: 'green' }]}>
            {item.status}
          </Text>

          {/* If order is confirmed AND already reviewed */}
          {isConfirmed && alreadyReviewed && (
            <Text style={styles.reviewedLabel}>Reviewed ✓</Text>
          )}

          {/* Show submit button only if Confirmed AND not yet reviewed */}
          {isConfirmed && !alreadyReviewed && (
            <TouchableOpacity
              style={styles.reviewButton}
              onPress={() => openReviewModal(item)}
            >
              <Text style={styles.reviewButtonText}>Submit Review</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const renderGroup = ({ item }: { item: GroupedOrders }) => {
    const isExpanded = expandedRefs[item.reference_code];
    const showViewMore = item.orders.length > 1 && !isExpanded;

    return (
      <View style={{ marginBottom: 20 }}>
        <Text style={styles.referenceCode}>
          Reference: {item.reference_code}
        </Text>

        {isExpanded
          ? item.orders.map(renderProduct)
          : renderProduct(item.orders[0])}

        {showViewMore && (
          <TouchableOpacity onPress={() => toggleExpand(item.reference_code)}>
            <Text style={styles.viewMore}>
              View More ({item.orders.length - 1} more)
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#000" />
      </View>
    );
  }

  if (groupedOrders.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 16, color: '#555' }}>
          You have no orders yet.
        </Text>
      </View>
    );
  }

  return (
    <>
      {/* ⭐ Review Modal */}
      <Modal transparent visible={reviewModalVisible} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Submit Review</Text>
            {selectedOrder && (
              <Text style={styles.modalProductName}>
                {selectedOrder.product_name}
              </Text>
            )}

            {/* Rating stars */}
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((i) => (
                <TouchableOpacity key={i} onPress={() => setRating(i)}>
                  <Star filled={i <= rating} />
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.modalInput}
              placeholder="Write your review..."
              multiline
              value={comment}
              onChangeText={setComment}
            />

            <TouchableOpacity
              style={styles.modalSubmit}
              onPress={handleSubmitReview}
              disabled={submittingReview}
            >
              {submittingReview ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.modalSubmitText}>Submit</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setReviewModalVisible(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <FlatList
        data={groupedOrders}
        keyExtractor={(item) => item.reference_code}
        renderItem={renderGroup}
        contentContainerStyle={{ padding: 10 }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  referenceCode: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 10,
    color: '#333',
  },
  viewMore: {
    color: 'green',
    fontWeight: 'bold',
    marginTop: 5,
    marginLeft: 10,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginBottom: 10,
    borderRadius: 10,
    overflow: 'hidden',
    elevation: 2,
  },
  image: {
    width: 100,
    height: 100,
  },
  details: {
    flex: 1,
    padding: 10,
  },
  name: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  price: {
    color: '#333',
    marginTop: 5,
  },
  quantity: {
    color: '#666',
    marginTop: 3,
  },
  total: {
    color: '#000',
    fontWeight: 'bold',
    marginTop: 5,
  },
  status: {
    color: 'red',
    marginTop: 3,
  },
  reviewButton: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: '#5b3b15',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  reviewButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  reviewedLabel: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: 'bold',
    color: 'green',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBox: {
    width: '85%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  modalProductName: {
    marginTop: 6,
    textAlign: 'center',
    fontSize: 14,
    color: '#555',
  },
  starRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginVertical: 10,
  },
  starFilled: {
    fontSize: 26,
    color: '#f1c40f',
    marginHorizontal: 2,
  },
  starEmpty: {
    fontSize: 26,
    color: '#ccc',
    marginHorizontal: 2,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 10,
  },
  modalSubmit: {
    backgroundColor: '#27ae60',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalSubmitText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  modalCancel: {
    marginTop: 8,
    alignItems: 'center',
  },
  modalCancelText: {
    color: '#777',
  },
});

export default OrdersScreen;
