import React, { useRef, useState, useEffect } from "react";
import { View, Text, TextInput, StyleSheet, Keyboard } from 'react-native';
import { colors } from "../theme/colors";
import { typography } from "../theme/typography";
import { Pressable } from "./HapticPressable";

interface OtpInputProps {
  length?: number;
  onComplete: (otp: string) => void;
  onChange?: (otp: string) => void;
}

/**
 * Single hidden input receives SMS autofill / paste; boxes are display-only.
 * Split TextInputs break iOS/Android oneTimeCode autofill (often only last box fills).
 */
export default function OtpInput({
  length = 6,
  onComplete,
  onChange,
}: OtpInputProps) {
  const [otp, setOtp] = useState("");
  const [focused, setFocused] = useState(false);
  const hiddenRef = useRef<TextInput>(null);

  useEffect(() => {
    const t = setTimeout(() => hiddenRef.current?.focus(), 100);
    return () => clearTimeout(t);
  }, []);

  const applyOtp = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, length);
    setOtp(digits);
    onChange?.(digits);
    if (digits.length === length) {
      Keyboard.dismiss();
      onComplete(digits);
    }
  };

  const digits = Array.from({ length }, (_, i) => otp[i] ?? "");

  return (
    <Pressable
      style={styles.container}
      onPress={() => hiddenRef.current?.focus()}
      accessibilityRole="none"
    >
      <TextInput
        ref={hiddenRef}
        value={otp}
        onChangeText={applyOtp}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        importantForAutofill="yes"
        maxLength={length}
        caretHidden
        selectTextOnFocus={false}
        style={styles.hiddenInput}
        accessibilityLabel="One-time code"
      />
      {digits.map((digit, index) => (
        <View
          key={index}
          style={[
            styles.box,
            focused && index === Math.min(otp.length, length - 1) && styles.boxFocused,
            digit !== "" && styles.boxFilled,
          ]}
        >
          <Text style={styles.digit}>{digit}</Text>
        </View>
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "center",
    position: "relative",
  },
  hiddenInput: {
    position: "absolute",
    opacity: 0.02,
    width: "100%",
    height: "100%",
    zIndex: 1,
  },
  box: {
    width: 48,
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.input.border,
    backgroundColor: colors.input.background,
    alignItems: "center",
    justifyContent: "center",
  },
  boxFocused: {
    borderColor: colors.button.primary,
  },
  boxFilled: {
    borderColor: colors.button.primary,
  },
  digit: {
    ...typography.display.small,
    fontSize: 24,
    color: colors.text.primary,
  },
});
