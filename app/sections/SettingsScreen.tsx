import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { BASE_URL } from "../utils/api";

export default function SettingsScreen({ navigation }: any) {
  const [userId, setUserId] = useState<string | null>(null);
  const [fname, setFname] = useState('');
  const [lname, setLname] = useState('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  useEffect(() => {
    const loadUserData = async () => {
      try {
        const userStr = await AsyncStorage.getItem('user');
        if (!userStr) {
          Alert.alert('Error', 'User not logged in.');
          return;
        }

        const user = JSON.parse(userStr);
        setUserId(user.id);

        // fetch updated user info from API
        const res = await fetch(`${BASE_URL}get_user_info.php?id=${user.id}`);
        const data = await res.json();

        if (data.success) {
          setFname(data.user.fname || '');
          setLname(data.user.lname || '');
          setGender(data.user.gender || '');
          setAge(data.user.age || '');
          setPhone(data.user.phone || '');
          setAddress(data.user.address || '');
        } else {
          Alert.alert('Error', data.message);
        }
      } catch (err) {
        console.error('Error fetching user data:', err);
        Alert.alert('Network Error', 'Failed to connect to the server.');
      }
    };
    loadUserData();
  }, []);

  const handleSave = async () => {
    if (!userId) return;
    try {
      const res = await fetch(`${BASE_URL}update_user_info.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: userId,
          fname,
          lname,
          gender,
          age,
          phone,
          address,
        }),
      });
      const data = await res.json();
      if (data.success) {
        Alert.alert('Success', 'Profile updated successfully!');
      } else {
        Alert.alert('Error', data.message || 'Update failed');
      }
    } catch (err) {
      console.error('Error saving user data:', err);
      Alert.alert('Network Error', 'Could not update profile.');
    }
  };

  const handleDeleteAccount = async () => {
    if (!userId) {
      Alert.alert('Error', 'User ID not found.');
      return;
    }

    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account?\n\nYou can restore it later from the login screen using "Lost your account? Restore it here".',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await fetch(`${BASE_URL}delete_account.php`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_id: userId }),
              });

              const data = await res.json();
              console.log('🗑 delete_account response:', data);

              if (data.success) {
                // Clear local session
                await AsyncStorage.removeItem('user');
                await AsyncStorage.removeItem('userId');
                await AsyncStorage.removeItem('username');
                await AsyncStorage.removeItem('role');
                await AsyncStorage.removeItem('businessUserId');

                Alert.alert(
                  'Account Deleted',
                  'Your account has been deleted.\nYou can restore it later from the login screen.',
                  [
                    {
                      text: 'OK',
                      onPress: () => {
                        navigation.reset({
                          index: 0,
                          routes: [{ name: 'Login' }],
                        });
                      },
                    },
                  ],
                );
              } else {
                Alert.alert('Error', data.message || 'Failed to delete account.');
              }
            } catch (err) {
              console.error('Error deleting account:', err);
              Alert.alert('Network Error', 'Could not delete account.');
            }
          },
        },
      ],
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.form}>
        <Text style={styles.label}>First Name</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your first name"
          value={fname}
          onChangeText={setFname}
        />

        <Text style={styles.label}>Last Name</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your last name"
          value={lname}
          onChangeText={setLname}
        />

        <Text style={styles.label}>Age</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your age"
          value={age}
          onChangeText={setAge}
          keyboardType="numeric"
        />

        <Text style={styles.label}>Gender</Text>
        <View style={styles.genderContainer}>
          <TouchableOpacity
            style={[styles.genderOption, gender === 'Male' && styles.genderSelected]}
            onPress={() => setGender('Male')}
          >
            <Text
              style={[
                styles.genderText,
                gender === 'Male' && styles.genderTextSelected,
              ]}
            >
              Male
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.genderOption, gender === 'Female' && styles.genderSelected]}
            onPress={() => setGender('Female')}
          >
            <Text
              style={[
                styles.genderText,
                gender === 'Female' && styles.genderTextSelected,
              ]}
            >
              Female
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Phone</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your phone number"
          value={phone}
          onChangeText={setPhone}
        />

        <Text style={styles.label}>Address</Text>
        <TextInput
          style={[styles.input, { height: 80 }]}
          placeholder="Enter your address"
          value={address}
          onChangeText={setAddress}
          multiline
        />

        <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
          <Text style={styles.saveText}>Save Changes</Text>
        </TouchableOpacity>

        {/* 🔴 Delete Account Button */}
        <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteAccount}>
          <Text style={styles.deleteText}>Delete Account</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  form: { padding: 20 },
  label: {
    fontSize: 14,
    color: '#333',
    marginBottom: 6,
    marginTop: 15,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    color: '#000',
  },
  genderContainer: { flexDirection: 'row', justifyContent: 'space-between' },
  genderOption: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    paddingVertical: 10,
    marginHorizontal: 5,
    alignItems: 'center',
  },
  genderSelected: { backgroundColor: '#008000', borderColor: '#008000' },
  genderText: { color: '#333', fontSize: 16 },
  genderTextSelected: { color: '#fff', fontWeight: '600' },
  saveButton: {
    backgroundColor: '#008000',
    paddingVertical: 14,
    borderRadius: 10,
    marginTop: 30,
    alignItems: 'center',
  },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  // 🔴 Delete button styles
  deleteButton: {
    backgroundColor: '#b00020',
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 20,
    alignItems: 'center',
  },
  deleteText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});
