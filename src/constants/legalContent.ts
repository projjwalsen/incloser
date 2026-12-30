export const ABOUT_US_POINTS = [
  "Incloser is a safe social connection platform built for meaningful voice and chat interactions.",
  "Our focus is privacy-first communication, respectful conversations, and verified user experiences.",
  "We continuously improve moderation, onboarding, and safety controls to build user trust.",
  "For support, use Contact Us from the sidebar and our team will assist you promptly.",
] as const;

export const TERMS_CONTENT = [
  "By using Incloser, you agree to follow all applicable laws and platform rules.",
  "Users must provide accurate onboarding details and maintain account confidentiality.",
  "Abuse, harassment, impersonation, fraud, or policy violations may lead to account action.",
  "We may update app features and terms from time to time; continued use implies acceptance.",
  "Payments, wallet activity, and service usage are governed by in-app policies and applicable law.",
] as const;

export const PRIVACY_CONTENT = [
  "Incloser collects limited profile and usage information required to provide core services.",
  "Sensitive data is handled with appropriate safeguards and used only for legitimate product operations.",
  "We do not sell personal data. Data sharing is limited to trusted service providers and legal obligations.",
  "You can request updates or deletion of eligible data through support channels.",
  "By using the app, you consent to this privacy policy and its periodic updates.",
] as const;

export const REFUND_CONTENT = [
  "Refund requests are reviewed based on transaction status, policy eligibility, and misuse checks.",
  "Completed consumable services may not be refundable unless required by applicable law.",
  "Duplicate charges or failed transactions are prioritized and resolved after verification.",
  "Approved refunds are processed to the original payment method per banking timelines.",
  "For refund support, please raise a request from the app and include relevant transaction details.",
] as const;

export const FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "How do I update my language?",
    answer: "Open the side menu and use My language (or My Languages for models) to choose your preferred language and save.",
  },
  {
    question: "How do I add money to my wallet?",
    answer: "Tap the wallet balance on the home screen or open Wallet from the side menu and use Add Money.",
  },
  {
    question: "Is my profile data secure?",
    answer: "Yes, Incloser applies privacy-first practices and controlled access to protect user data.",
  },
  {
    question: "How can I contact support?",
    answer:
      "Use Help & Safety in Settings or the side menu to report a concern in the app, or Contact Us for email and phone support.",
  },
];

export type LegalScreen = "terms" | "privacy" | "refund" | "faq";
