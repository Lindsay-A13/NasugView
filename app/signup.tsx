import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useNavigation } from "@react-navigation/native";
import * as DocumentPicker from "expo-document-picker";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import DropDownPicker from "react-native-dropdown-picker";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { BASE_URL } from "./utils/api";

export default function Signup() {
  const navigation = useNavigation<any>();

  const [fname, setFname] = useState("");
  const [lname, setLname] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [roleOpen, setRoleOpen] = useState(false);
  const [roleValue, setRoleValue] = useState("consumer");
  const [roleItems, setRoleItems] = useState([
    { label: "Consumer", value: "consumer" },
    { label: "Business Owner", value: "business_owner" },
  ]);

  const [businessPermit, setBusinessPermit] = useState<any>(null);

  const [businessLineOpen, setBusinessLineOpen] = useState(false);
  const [businessLineValue, setBusinessLineValue] = useState<any>(null);
  const [businessLineItems, setBusinessLineItems] = useState<any[]>([]);

  const [genderOpen, setGenderOpen] = useState(false);
  const [genderValue, setGenderValue] = useState<any>(null);
  const [genderItems, setGenderItems] = useState([
    { label: "Male", value: "Male" },
    { label: "Female", value: "Female" },
  ]);

  const [birthday, setBirthday] = useState<Date | undefined>(undefined);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [age, setAge] = useState<number | null>(null);

  const [address, setAddress] = useState("");

  // Fetch business lines when Business Owner is selected
  useEffect(() => {
    if (roleValue === "business_owner") {
      fetch(`${BASE_URL}get_business_lines.php`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setBusinessLineItems(data.data);
          } else {
            Alert.alert("Error", data.message || "Failed to load business lines.");
          }
        })
        .catch(() => Alert.alert("Error", "Could not fetch business lines."));
    }
  }, [roleValue]);

  const isValidEmail = (email: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const passwordChecks = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  };

  const pickBusinessPermit = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/*"],
        copyToCacheDirectory: true,
      });

      if (!result.canceled) {
        setBusinessPermit(result.assets[0]);
      }
    } catch {
      Alert.alert("Error", "Failed to pick business permit.");
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === "ios");

    if (selectedDate) {
      setBirthday(selectedDate);
      const today = new Date();

      let calcAge = today.getFullYear() - selectedDate.getFullYear();
      const m = today.getMonth() - selectedDate.getMonth();

      if (m < 0 || (m === 0 && today.getDate() < selectedDate.getDate())) {
        calcAge--;
      }

      setAge(calcAge);
    }
  };

  const handleSignup = async () => {
    if (
      !fname ||
      !lname ||
      !email ||
      !username ||
      !password ||
      !confirmPassword ||
      !genderValue ||
      !birthday ||
      !address
    ) {
      Alert.alert("Error", "Please fill in all fields.");
      return;
    }

    if (!isValidEmail(email)) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return;
    }

    if (
      !(
        passwordChecks.length &&
        passwordChecks.uppercase &&
        passwordChecks.lowercase &&
        passwordChecks.number &&
        passwordChecks.special
      )
    ) {
      Alert.alert("Weak Password", "Password must meet all requirements.");
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Error", "Passwords do not match.");
      return;
    }

    if (
      roleValue === "business_owner" &&
      (!businessPermit || !businessLineValue)
    ) {
      Alert.alert(
        "Error",
        "Business Owners must upload a permit and select a business line."
      );
      return;
    }

    setIsLoading(true);

    const formData = new FormData();
    formData.append("fname", fname);
    formData.append("lname", lname);
    formData.append("email", email);
    formData.append("username", username);
    formData.append("password", password);
    formData.append("role", roleValue);
    formData.append("gender", genderValue);
    formData.append("birthday", birthday.toISOString().split("T")[0]);
    formData.append("age", age?.toString() || "0");
    formData.append("address", address);
    formData.append("business_line_id", businessLineValue || "");

    if (roleValue === "business_owner" && businessPermit) {
      formData.append("business_permit", {
        uri: businessPermit.uri,
        type: businessPermit.mimeType || "application/pdf",
        name: businessPermit.name,
      } as any);
    }

    try {
      const res = await fetch(`${BASE_URL}signup.php`, {
        method: "POST",
        body: formData,
      });

      const raw = await res.text();
      console.log("Signup raw response:", raw);

      let result: any = null;
      try {
        result = JSON.parse(raw);
      } catch (e) {
        setIsLoading(false);
        Alert.alert(
          "Error",
          "Server returned an invalid response.\n\nOpen console to see details."
        );
        return;
      }

      setIsLoading(false);

      if (!result.success) {
        Alert.alert("Error", result.message || "Signup failed.");
        return;
      }

      if (roleValue === "business_owner") {
        const status = result.permit_status ?? "pending";
        let message = "Signup successful!";

        if (status === "auto_verified") {
          message =
            "Signup successful!\nYour business permit QR was auto-verified.";
        } else {
          message =
            "Signup successful!\nYour business permit is pending manual review.";
        }

        Alert.alert("Success", message);
      } else {
        Alert.alert("Success", "Signup successful! You can now log in.");
      }

      navigation.navigate("Login");
    } catch (err) {
      console.log("Signup error:", err);
      setIsLoading(false);
      Alert.alert("Error", "Could not connect to the server.");
    }
  };

  return (
    <KeyboardAwareScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      extraScrollHeight={50}
      enableOnAndroid
    >
      <Text style={styles.header}>Create an Account</Text>

      {/* First & Last Name */}
      <View style={styles.inputWrapper}>
        <TextInput
          placeholder="First Name"
          placeholderTextColor="#888"
          style={styles.input}
          value={fname}
          onChangeText={setFname}
        />
      </View>
      <View style={styles.inputWrapper}>
        <TextInput
          placeholder="Last Name"
          placeholderTextColor="#888"
          style={styles.input}
          value={lname}
          onChangeText={setLname}
        />
      </View>

      {/* Role */}
      <View style={styles.inputWrapper}>
        <DropDownPicker
          open={roleOpen}
          value={roleValue}
          items={roleItems}
          setOpen={setRoleOpen}
          setValue={setRoleValue}
          setItems={setRoleItems}
          style={styles.dropdown}
          placeholder="Select Role"
          dropDownContainerStyle={{ borderColor: "#ccc" }}
          listMode="SCROLLVIEW"
          zIndex={3000}
          zIndexInverse={1000}
        />
      </View>

      {/* Gender */}
      <View style={styles.inputWrapper}>
        <DropDownPicker
          open={genderOpen}
          value={genderValue}
          items={genderItems}
          setOpen={setGenderOpen}
          setValue={setGenderValue}
          setItems={setGenderItems}
          style={styles.dropdown}
          placeholder="Select Gender"
          dropDownContainerStyle={{ borderColor: "#ccc" }}
          listMode="SCROLLVIEW"
          zIndex={2000}
          zIndexInverse={2000}
        />
      </View>

      {/* Business Line */}
      {roleValue === "business_owner" && (
        <View style={styles.inputWrapper}>
          <DropDownPicker
            open={businessLineOpen}
            value={businessLineValue}
            items={businessLineItems}
            setOpen={setBusinessLineOpen}
            setValue={setBusinessLineValue}
            setItems={setBusinessLineItems}
            style={styles.dropdown}
            placeholder="Select Business Line"
            dropDownContainerStyle={{ borderColor: "#ccc" }}
            listMode="SCROLLVIEW"
            zIndex={1000}
            zIndexInverse={3000}
          />
        </View>
      )}

      {/* Birthday */}
      <View style={styles.inputWrapper}>
        <TouchableOpacity
          onPress={() => setShowDatePicker(true)}
          style={[styles.input, { justifyContent: "center" }]}
        >
          <Text style={{ color: birthday ? "#000" : "#888" }}>
            {birthday
              ? `${birthday.toDateString()} (Age: ${age})`
              : "Select Birthday"}
          </Text>
        </TouchableOpacity>

        {showDatePicker && (
          <DateTimePicker
            value={birthday || new Date(2000, 0, 1)}
            mode="date"
            display="default"
            maximumDate={new Date()}
            onChange={onDateChange}
          />
        )}
      </View>

      {/* Address */}
      <View style={styles.inputWrapper}>
        <TextInput
          placeholder="Address"
          placeholderTextColor="#888"
          style={styles.input}
          value={address}
          onChangeText={setAddress}
        />
      </View>

      {/* Email & Username */}
      <View style={styles.inputWrapper}>
        <TextInput
          placeholder="Email"
          placeholderTextColor="#888"
          style={styles.input}
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />
      </View>
      <View style={styles.inputWrapper}>
        <TextInput
          placeholder="Username"
          placeholderTextColor="#888"
          style={styles.input}
          value={username}
          onChangeText={setUsername}
        />
      </View>

      {/* Password */}
      <View style={styles.inputWrapper}>
        <View style={styles.passwordContainer}>
          <TextInput
            placeholder="Password"
            placeholderTextColor="#888"
            style={styles.passwordInput}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
            <Ionicons
              name={showPassword ? "eye-outline" : "eye-off-outline"}
              size={22}
              color="#008000"
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Password Checklist */}
      <View style={[styles.inputWrapper, styles.checklist]}>
        <Text style={passwordChecks.length ? styles.valid : styles.invalid}>
          • At least 8 characters
        </Text>
        <Text style={passwordChecks.uppercase ? styles.valid : styles.invalid}>
          • One uppercase letter
        </Text>
        <Text style={passwordChecks.lowercase ? styles.valid : styles.invalid}>
          • One lowercase letter
        </Text>
        <Text style={passwordChecks.number ? styles.valid : styles.invalid}>
          • One number
        </Text>
        <Text style={passwordChecks.special ? styles.valid : styles.invalid}>
          • One special character
        </Text>
      </View>

      {/* Confirm Password */}
      <View style={styles.inputWrapper}>
        <View style={styles.passwordContainer}>
          <TextInput
            placeholder="Confirm Password"
            placeholderTextColor="#888"
            style={styles.passwordInput}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showConfirm}
          />
          <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)}>
            <Ionicons
              name={showConfirm ? "eye-outline" : "eye-off-outline"}
              size={22}
              color="#008000"
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Business Permit */}
      {roleValue === "business_owner" && (
        <View style={styles.inputWrapper}>
          <TouchableOpacity
            style={styles.textUpload}
            onPress={pickBusinessPermit}
          >
            <Ionicons
              name="document-attach-outline"
              size={18}
              color="#008000"
            />
            <Text style={styles.textUploadLabel}>
              {businessPermit ? businessPermit.name : "Upload Business Permit"}
            </Text>
          </TouchableOpacity>

          <Text style={styles.noteText}>
            {/* * Admin will review your uploaded permit.{"\n"}
            * If the QR code matches required format, it will be auto-verified. */}
          </Text>
        </View>
      )}

      {/* Button */}
      <View style={styles.inputWrapper}>
        <TouchableOpacity
          style={styles.button}
          onPress={handleSignup}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sign Up</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={{ marginBottom: 60, alignItems: "center" }}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.link}>Already have an account? Log in</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#fff",
  },
  inputWrapper: {
    width: "100%",
    marginBottom: 12,
  },
  header: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 25,
    color: "#004225",
  },
  dropdown: {
    width: "100%",
    borderColor: "#ccc",
  },
  input: {
    width: "100%",
    height: 48,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    color: "#000",
  },
  passwordContainer: {
    width: "100%",
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    justifyContent: "space-between",
  },
  passwordInput: {
    flex: 1,
    fontSize: 14,
    color: "#000",
  },
  checklist: {
    width: "100%",
    marginTop: 4,
    marginBottom: 4,
  },
  valid: {
    fontSize: 12,
    color: "#008000",
  },
  invalid: {
    fontSize: 12,
    color: "#a00",
  },
  textUpload: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 8,
  },
  textUploadLabel: {
    color: "#008000",
    marginLeft: 6,
    textDecorationLine: "underline",
    fontWeight: "500",
  },
  noteText: {
    fontSize: 12,
    color: "#555",
    marginTop: 6,
    marginBottom: 10,
  },
  button: {
    backgroundColor: "#008000",
    paddingVertical: 12,
    paddingHorizontal: 40,
    borderRadius: 8,
    width: "100%",
    alignItems: "center",
  },
  buttonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  link: {
    color: "#008000",
    marginTop: 15,
  },
});
