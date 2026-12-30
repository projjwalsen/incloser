import type { ComponentProps } from "react";
import type { Feather } from "@expo/vector-icons";
import type { Ionicons } from "@expo/vector-icons";

export type MaleMenuItemKey =
  | "transactions"
  | "language"
  | "helpSafety"
  | "contact"
  | "terms"
  | "privacy"
  | "refund"
  | "faq"
  | "share"
  | "rate"
  | "about"
  | "logout"
  | "deleteAccount";

type FeatherIconName = ComponentProps<typeof Feather>["name"];
type IonIconName = ComponentProps<typeof Ionicons>["name"];

export type MaleMenuIcon =
  | { set: "feather"; name: FeatherIconName }
  | { set: "ionicons"; name: IonIconName };

export const MALE_SIDE_MENU_ITEMS: Array<{
  key: MaleMenuItemKey;
  label: string;
  icon: MaleMenuIcon;
  destructiveIcon?: boolean;
}> = [
  { key: "transactions", label: "Transactions", icon: { set: "feather", name: "credit-card" } },
  {
    key: "language",
    label: "My language",
    icon: { set: "ionicons", name: "language-outline" },
  },
  { key: "helpSafety", label: "Help & Safety", icon: { set: "feather", name: "shield" } },
  { key: "contact", label: "Contact Us", icon: { set: "feather", name: "mail" } },
  { key: "terms", label: "Terms & Conditions", icon: { set: "feather", name: "clipboard" } },
  { key: "privacy", label: "Privacy Policy", icon: { set: "feather", name: "shield" } },
  { key: "refund", label: "Refund Policy", icon: { set: "feather", name: "dollar-sign" } },
  { key: "faq", label: "FAQs", icon: { set: "feather", name: "help-circle" } },
  { key: "share", label: "Share App", icon: { set: "feather", name: "share-2" } },
  { key: "rate", label: "Love Friends? Rate us", icon: { set: "feather", name: "star" } },
  { key: "about", label: "About Us", icon: { set: "feather", name: "info" } },
  { key: "logout", label: "Logout", icon: { set: "feather", name: "log-out" } },
  {
    key: "deleteAccount",
    label: "Delete Account",
    icon: { set: "feather", name: "trash-2" },
    destructiveIcon: true,
  },
];
