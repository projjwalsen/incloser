import React from "react";
import {
  TouchableOpacity as RNTouchableOpacity,
  type TouchableOpacityProps,
  type GestureResponderEvent,
} from "react-native";
import { hapticButtonPress } from "../utils/haptics";

export function TouchableOpacity({
  onPressIn,
  disabled,
  ...rest
}: TouchableOpacityProps) {
  return (
    <RNTouchableOpacity
      {...rest}
      disabled={disabled}
      onPressIn={(event: GestureResponderEvent) => {
        if (!disabled) hapticButtonPress();
        onPressIn?.(event);
      }}
    />
  );
}
