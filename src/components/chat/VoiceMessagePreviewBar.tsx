import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import { Audio } from "expo-av";
import { colors } from "../../theme/colors";
import { VoiceWaveformBackdrop } from "./VoiceWaveformBackdrop";
import { Pressable } from '../HapticPressable';

type VoiceMessagePreviewBarProps = {
  uri: string;
  sending: boolean;
  onDiscard: () => void;
  onSend: () => void;
};

export function VoiceMessagePreviewBar({
  uri,
  sending,
  onDiscard,
  onSend,
}: VoiceMessagePreviewBarProps) {
  const [playing, setPlaying] = useState(false);
  const [loadingPlay, setLoadingPlay] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return () => {
      void soundRef.current?.unloadAsync();
      soundRef.current = null;
    };
  }, []);

  const togglePreview = useCallback(async () => {
    if (loadingPlay || sending) return;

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
        { uri },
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
  }, [loadingPlay, playing, sending, uri]);

  const handleDiscard = () => {
    void soundRef.current?.unloadAsync();
    soundRef.current = null;
    setPlaying(false);
    onDiscard();
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Preview your voice message</Text>
      <View style={styles.row}>
        <VoiceWaveformBackdrop />
        <Pressable
          style={styles.playBtn}
          onPress={() => void togglePreview()}
          disabled={sending}
        >
          {loadingPlay ? (
            <ActivityIndicator size="small" color={colors.text.white} />
          ) : (
            <Ionicons
              name={playing ? "pause" : "play"}
              size={22}
              color={colors.text.white}
            />
          )}
        </Pressable>

        <Text style={styles.hint}>
          {playing ? "Playing…" : "Tap play to listen"}
        </Text>

        <Pressable
          style={styles.iconBtn}
          onPress={handleDiscard}
          disabled={sending}
        >
          <Ionicons name="trash-outline" size={22} color={colors.text.white} />
        </Pressable>

        <Pressable
          style={[styles.sendBtn, sending && styles.sendBtnDisabled]}
          onPress={onSend}
          disabled={sending}
        >
          {sending ? (
            <ActivityIndicator size="small" color={colors.text.white} />
          ) : (
            <Ionicons name="send" size={20} color={colors.text.white} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
    marginBottom: 8,
  },
  label: {
    fontFamily: "Poppins_500Medium",
    fontSize: 12,
    color: "rgba(255,255,255,0.65)",
    textAlign: "center",
  },
  row: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: colors.callCommunication.statusCard,
    overflow: "hidden",
    minHeight: 64,
  },
  playBtn: {
    zIndex: 1,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.femaleHome.logoBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  hint: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: colors.text.white,
    zIndex: 1,
  },
  iconBtn: {
    zIndex: 1,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.callCommunication.primary,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
});
