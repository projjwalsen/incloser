import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator, Image, type ImageSourcePropType } from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import { Audio } from "expo-av";
import { colors } from "../../theme/colors";
import type { ChatMessageRow } from "../../services/supabase/chatMessages.service";
import { VoiceWaveformBackdrop } from "./VoiceWaveformBackdrop";
import { Pressable } from '../HapticPressable';

export type ChatViewerRole = "male" | "female";

type ChatMessageBubbleProps = {
  message: ChatMessageRow;
  isMine: boolean;
  viewerRole: ChatViewerRole;
  remoteAvatar?: ImageSourcePropType;
};

const BUBBLE_PINK = colors.callCommunication.primary;
const BUBBLE_BLUE = colors.femaleHome.logoBlue;
const BUBBLE_MINE_MALE = "#E8EAEF";
export function ChatMessageBubble({
  message,
  isMine,
  viewerRole,
  remoteAvatar,
}: ChatMessageBubbleProps) {
  const [playing, setPlaying] = useState(false);
  const [loadingPlay, setLoadingPlay] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);

  const palette = useMemo(() => {
    if (isMine) {
      if (viewerRole === "female") {
        return {
          bg: BUBBLE_PINK,
          text: colors.text.white,
          voiceIcon: colors.text.white,
          tail: "right" as const,
        };
      }
      return {
        bg: BUBBLE_MINE_MALE,
        text: colors.text.primary,
        voiceIcon: colors.text.primary,
        tail: "right" as const,
      };
    }

    if (viewerRole === "male") {
      return {
        bg: BUBBLE_PINK,
        text: colors.text.white,
        voiceIcon: colors.text.white,
        tail: "left" as const,
      };
    }

    return {
      bg: BUBBLE_BLUE,
      text: colors.text.white,
      voiceIcon: colors.text.white,
      tail: "left" as const,
    };
  }, [isMine, viewerRole]);

  useEffect(() => {
    return () => {
      void soundRef.current?.unloadAsync();
      soundRef.current = null;
    };
  }, []);

  const playVoice = useCallback(async () => {
    const url = message.audio_url;
    if (!url) return;

    if (playing && soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch {
        // ignore
      }
      soundRef.current = null;
      setPlaying(false);
      return;
    }

    setLoadingPlay(true);
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });

      if (soundRef.current) {
        await soundRef.current.unloadAsync();
      }

      const { sound } = await Audio.Sound.createAsync(
        { uri: url },
        { shouldPlay: true },
        (status) => {
          if (!status.isLoaded) return;
          if (status.didJustFinish) {
            setPlaying(false);
            void sound.unloadAsync();
            soundRef.current = null;
          }
        }
      );
      soundRef.current = sound;
      setPlaying(true);
    } catch {
      // ignore
    } finally {
      setLoadingPlay(false);
    }
  }, [message.audio_url, playing]);

  const tailStyle =
    palette.tail === "left" ? styles.bubbleTailLeft : styles.bubbleTailRight;

  const bubble = (
    <View style={[styles.bubble, tailStyle, { backgroundColor: palette.bg }]}>
      {message.message_type === "text" ? (
        <Text style={[styles.text, { color: palette.text }]}>{message.body}</Text>
      ) : (
        <Pressable
          style={styles.voiceRow}
          onPress={() => void playVoice()}
          disabled={!message.audio_url || loadingPlay}
        >
          <VoiceWaveformBackdrop />
          <View style={styles.voiceControls}>
            {loadingPlay ? (
              <ActivityIndicator size="small" color={palette.voiceIcon} />
            ) : (
              <Ionicons
                name={playing ? "pause-circle" : "play-circle"}
                size={28}
                color={palette.voiceIcon}
              />
            )}
            <Text style={[styles.voiceLabel, { color: palette.text }]}>
              {playing ? "Playing…" : "Voice message"}
            </Text>
          </View>
        </Pressable>
      )}
    </View>
  );

  if (isMine) {
    return <View style={[styles.row, styles.rowMine]}>{bubble}</View>;
  }

  return (
    <View style={styles.row}>
      {remoteAvatar ? (
        <Image source={remoteAvatar} style={styles.avatar} resizeMode="cover" />
      ) : (
        <View style={styles.avatarPlaceholder} />
      )}
      {bubble}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 12,
    maxWidth: "92%",
  },
  rowMine: {
    alignSelf: "flex-end",
    maxWidth: "85%",
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
    backgroundColor: BUBBLE_BLUE,
  },
  avatarPlaceholder: {
    width: 32,
    height: 32,
    marginRight: 8,
  },
  bubble: {
    maxWidth: "100%",
    flexShrink: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  bubbleTailLeft: {
    borderBottomLeftRadius: 4,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
  },
  bubbleTailRight: {
    borderBottomRightRadius: 4,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomLeftRadius: 18,
  },
  text: {
    fontFamily: "Poppins_400Regular",
    fontSize: 15,
    lineHeight: 21,
  },
  voiceRow: {
    position: "relative",
    minWidth: 200,
    minHeight: 44,
    borderRadius: 12,
    overflow: "hidden",
    justifyContent: "center",
  },
  voiceControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    zIndex: 1,
  },
  voiceLabel: {
    flex: 1,
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
  },
});
