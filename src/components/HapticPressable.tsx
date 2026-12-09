import React from "react";
import {
  Pressable as RNPressable,
  type PressableProps,
  type GestureResponderEvent,
} from "react-native";
import { hapticButtonPress } from "../utils/haptics";

export function Pressable({ onPressIn, disabled, ...rest }: PressableProps) {
  return (
    <RNPressable
      {...rest}
      disabled={disabled}
      onPressIn={(event: GestureResponderEvent) => {
        if (!disabled) hapticButtonPress();
        onPressIn?.(event);
      }}
    />
  );
}
