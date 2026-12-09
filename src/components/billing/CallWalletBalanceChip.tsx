import React from "react";
import { View, Text, StyleSheet } from 'react-native';
import { Pressable } from '../HapticPressable';

const WALLET_BLUE = "#3B82F6";

type CallWalletBalanceChipProps = {
  balanceInr: number;
  onPressAddMoney?: () => void;
};

export function CallWalletBalanceChip({
  balanceInr,
  onPressAddMoney,
}: CallWalletBalanceChipProps) {
  const content = (
    <>
      <Text style={styles.walletText}>₹ {balanceInr.toFixed(2)}</Text>
      {onPressAddMoney ? (
        <View style={styles.addButton}>
          <Text style={styles.addIcon}>+</Text>
        </View>
      ) : null}
    </>
  );

  if (onPressAddMoney) {
    return (
      <Pressable
        onPress={onPressAddMoney}
        style={styles.walletChip}
        accessibilityRole="button"
        accessibilityLabel="Wallet balance, add money"
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.walletChip}>{content}</View>;
}

const styles = StyleSheet.create({
  walletChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: WALLET_BLUE,
    borderRadius: 20,
    paddingVertical: 6,
    paddingLeft: 12,
    paddingRight: 4,
    gap: 6,
  },
  walletText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    color: "#FFFFFF",
  },
  addButton: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  addIcon: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    lineHeight: 17,
    color: WALLET_BLUE,
  },
});
