"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useChat,
} from "@livekit/components-react";
import { RoomEvent } from "livekit-client";
import { toast } from "react-hot-toast";

import { StudioHeader } from "./StudioHeader";
import { StudioStage } from "./StudioStage";
import { StudioControlBar } from "./StudioControlBar";
import { ChatChannel } from "./ChatChannel";
import { LiveMessagePopup, LivePopupItem } from "./LiveMessagePopup";
import {
  DEFAULT_LIVE_PREFS,
  encodeLiveChatMessage,
  isParticipantHost,
  LiveChatAttachment,
  LiveChatPreferences,
  LiveChatReplyRef,
  messageMentionsUser,
  parseLiveChatMessage,
  playMentionChime,
  readCachedLivePreferences,
  summarizeForReply,
  writeCachedLivePreferences,
} from "./live-chat-codec";
import { ParticipantsPanel } from "./ParticipantsPanel";
import { ConfirmModal } from "./ConfirmModal";
import { LiveAttendanceTracker } from "@/components/attendance/LiveAttendanceTracker";
import { STUDIO_DOCK_SPACER_CLASS } from "@/components/live/studio-dock-layout";
import { getAuthMe, uploadLiveChatAttachment } from "@/services/api";

interface ZoomStudioProps {
  courseId: string;
  scheduleId: string;
  scheduleTitle?: string;
  isHost?: boolean;
}

export const ZoomStudio: React.FC<ZoomStudioProps> = ({
  courseId,
  scheduleId,
  scheduleTitle = "Live Lecture",
  isHost = false,
}) => {
  const router = useRouter();
  const room = useRoomContext();
  const {
    isMicrophoneEnabled,
    isCameraEnabled,
    isScreenShareEnabled,
    localParticipant,
  } = useLocalParticipant();

  const participants = useParticipants();
  const { chatMessages, send } = useChat();

  // Studio UI state
  const [viewMode, setViewMode] = useState<"presentation" | "gallery">(
    "presentation",
  );
  const [pinnedTrackId, setPinnedTrackId] = useState<string | null>(null);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isChatFullscreen, setIsChatFullscreen] = useState(false);
  const [isParticipantsOpen, setIsParticipantsOpen] = useState(false);

  const [unreadCount, setUnreadCount] = useState(0);
  const prevMessagesLength = useRef(chatMessages.length);
  const [popups, setPopups] = useState<LivePopupItem[]>([]);
  const [chatReplyTarget, setChatReplyTarget] = useState<LiveChatReplyRef | null>(null);
  const [livePrefs, setLivePrefs] = useState<LiveChatPreferences>(DEFAULT_LIVE_PREFS);

  const [isHandRaised, setIsHandRaised] = useState(false);
  const [raisedHands, setRaisedHands] = useState<Record<string, boolean>>({});

  const [isFullscreen, setIsFullscreen] = useState(false);

  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // Modal state
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText: string;
    isDangerous: boolean;
    action: () => void;
  }>({
    isOpen: false,
    title: "",
    description: "",
    confirmText: "",
    isDangerous: false,
    action: () => {},
  });

  // Load user presentation popup preferences and keep synced across tabs
  useEffect(() => {
    setLivePrefs(readCachedLivePreferences());
    let mounted = true;
    const syncPrefs = async () => {
      try {
        const res = await getAuthMe();
        const serverPrefs = res?.user?.preferences as Partial<LiveChatPreferences> | undefined;
        if (mounted && serverPrefs) {
          const next: LiveChatPreferences = {
            disableLiveChatPopupsInPresentation: Boolean(
              serverPrefs.disableLiveChatPopupsInPresentation,
            ),
            notifyOnLiveMentionDuringPresentation:
              serverPrefs.notifyOnLiveMentionDuringPresentation !== false,
          };
          setLivePrefs(next);
          writeCachedLivePreferences(next);
        }
      } catch {
        // rely on cached prefs
      }
    };
    void syncPrefs();
    const onStorageOrFocus = () => setLivePrefs(readCachedLivePreferences());
    window.addEventListener("storage", onStorageOrFocus);
    window.addEventListener("focus", onStorageOrFocus);
    return () => {
      mounted = false;
      window.removeEventListener("storage", onStorageOrFocus);
      window.removeEventListener("focus", onStorageOrFocus);
    };
  }, []);

  // Handle Unread Chat Messages & Rich Live Popups
  useEffect(() => {
    if (chatMessages.length > prevMessagesLength.current) {
      const newMessages = chatMessages.slice(prevMessagesLength.current);
      const fromOthers = newMessages.filter(
        (msg) => msg.from?.identity !== localParticipant.identity,
      );

      if (!isChatOpen && fromOthers.length > 0) {
        setUnreadCount((prev) => prev + fromOthers.length);
      }

      const incomingPopups: LivePopupItem[] = [];
      fromOthers.forEach((msg, idx) => {
        const fallbackId = msg.id || `${msg.timestamp}_${idx}`;
        const parsed = parseLiveChatMessage(msg.message, fallbackId);
        const senderName = msg.from?.name || "Participant";
        const isMentioned = messageMentionsUser(
          parsed,
          localParticipant.identity,
          localParticipant.name,
        );

        if (isMentioned) {
          playMentionChime();
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted" &&
            document.hidden
          ) {
            try {
              new Notification(`${senderName} tagged you in live lecture`, {
                body: summarizeForReply(parsed),
              });
            } catch {
              // ignore browser notification error
            }
          }
        }

        if (isChatOpen) return;

        const suppressPopup =
          viewMode === "presentation" &&
          livePrefs.disableLiveChatPopupsInPresentation &&
          !(isMentioned && livePrefs.notifyOnLiveMentionDuringPresentation);

        if (!suppressPopup) {
          incomingPopups.push({
            popupId: `pop_${parsed.id}_${Date.now()}_${idx}`,
            messageId: parsed.id,
            senderIdentity: msg.from?.identity || "",
            senderName,
            fromHost: isParticipantHost(msg.from),
            timestamp: msg.timestamp || Date.now(),
            parsed,
            isMentioned,
          });
        }
      });

      if (incomingPopups.length > 0) {
        setPopups((prev) => [...prev, ...incomingPopups].slice(-3));
      }
    }
    prevMessagesLength.current = chatMessages.length;
  }, [
    chatMessages,
    isChatOpen,
    localParticipant.identity,
    localParticipant.name,
    viewMode,
    livePrefs,
  ]);

  const handleDismissPopup = useCallback((popupId: string) => {
    setPopups((prev) => prev.filter((p) => p.popupId !== popupId));
  }, []);

  const handlePopupUpload = useCallback(
    async (file: File) => {
      if (!scheduleId) return null;
      try {
        const res = await uploadLiveChatAttachment(scheduleId, file);
        return res.attachment;
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          "Failed to upload attachment";
        toast.error(msg);
        return null;
      }
    },
    [scheduleId],
  );

  const handlePopupQuickReply = useCallback(
    async (
      item: LivePopupItem,
      replyText: string,
      attachment?: LiveChatAttachment,
    ) => {
      try {
        const payload = encodeLiveChatMessage({
          text: replyText,
          replyTo: {
            id: item.parsed.id,
            senderName: item.senderName,
            excerpt: summarizeForReply(item.parsed),
          },
          mentions: item.senderIdentity
            ? [{ identity: item.senderIdentity, name: item.senderName }]
            : undefined,
          attachment,
        });
        await send(payload);
        toast.success(`Reply sent to ${item.senderName}`);
      } catch {
        toast.error("Failed to send reply");
      }
    },
    [send],
  );

  const handleOpenChatFromPopup = useCallback((replyToItem?: LivePopupItem) => {
    if (replyToItem) {
      setChatReplyTarget({
        id: replyToItem.parsed.id,
        senderName: replyToItem.senderName,
        excerpt: summarizeForReply(replyToItem.parsed),
      });
    }
    setIsParticipantsOpen(false);
    setUnreadCount(0);
    setPopups([]);
    setIsChatOpen(true);
  }, []);

  const handleToggleChat = useCallback(() => {
    setIsChatOpen((prev) => {
      if (!prev) {
        setUnreadCount(0);
        setPopups([]);
      }

      return !prev;
    });
    if (window.innerWidth < 768) {
      setIsParticipantsOpen(false);
    }
  }, []);

  const handleToggleParticipants = useCallback(() => {
    setIsParticipantsOpen((prev) => !prev);
    if (window.innerWidth < 768) {
      setIsChatOpen(false);
    }
  }, []);

  // Fullscreen handler
  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.error("Failed to enter fullscreen:", err);
      });
    } else {
      document.exitFullscreen().catch((err) => {
        console.error("Failed to exit fullscreen:", err);
      });
    }
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);

    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  // Recording Logic
  const handleToggleRecording = useCallback(async () => {
    if (isRecording) {
      // Stop Recording
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current.stream
          .getTracks()
          .forEach((track) => track.stop());
        toast.success("Recording stopped and downloading...");
      }

      return;
    }

    // Start Recording
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      recordedChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: "video/webm",
      });

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: "video/webm",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");

        a.style.display = "none";
        a.href = url;
        a.download = `recording-${scheduleId}.webm`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        setIsRecording(false);
      };

      stream.getVideoTracks()[0].onended = () => {
        if (mediaRecorder.state !== "inactive") {
          mediaRecorder.stop();
        }
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(1000);
      setIsRecording(true);
      toast.success("Recording started");
    } catch (err: any) {
      console.error("Recording error:", err);
      toast.error(
        "Failed to start recording. Permission may have been denied.",
      );
      setIsRecording(false);
    }
  }, [isRecording, scheduleId]);

  // Audio & Video Toggles
  const handleToggleMic = useCallback(async () => {
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    } catch (err: any) {
      toast.error(err?.message || "Could not toggle microphone");
    }
  }, [localParticipant, isMicrophoneEnabled]);

  const handleToggleCam = useCallback(async () => {
    try {
      await localParticipant.setCameraEnabled(!isCameraEnabled);
    } catch (err: any) {
      toast.error(err?.message || "Could not toggle camera");
    }
  }, [localParticipant, isCameraEnabled]);

  const handleToggleScreenShare = useCallback(async () => {
    try {
      await localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
      if (!isScreenShareEnabled) {
        setViewMode("presentation");
      }
    } catch (err: any) {
      toast.error(err?.message || "Could not toggle screen share");
    }
  }, [localParticipant, isScreenShareEnabled]);

  // Data messaging for hand raises & kick notices
  const broadcastData = useCallback(
    (payload: object) => {
      try {
        const encoder = new TextEncoder();
        const data = encoder.encode(JSON.stringify(payload));

        room.localParticipant.publishData(data, { reliable: true });
      } catch (err) {
        console.error("Failed to broadcast data message:", err);
      }
    },
    [room],
  );

  // Handle Hand Raise
  const handleToggleHand = useCallback(() => {
    const nextState = !isHandRaised;

    setIsHandRaised(nextState);
    setRaisedHands((prev) => ({
      ...prev,
      [localParticipant.identity]: nextState,
    }));
    broadcastData({
      type: "HAND_RAISE",
      identity: localParticipant.identity,
      isRaised: nextState,
    });
    toast(nextState ? "Hand raised ✋" : "Hand lowered", {
      icon: nextState ? "✋" : "👌",
    });
  }, [isHandRaised, localParticipant.identity, broadcastData]);

  // Listen to Room Events & Data Messages
  useEffect(() => {
    const handleDataReceived = (payload: Uint8Array, participant?: any) => {
      try {
        const decoder = new TextDecoder();
        const str = decoder.decode(payload);
        const data = JSON.parse(str);

        if (data.type === "HAND_RAISE") {
          setRaisedHands((prev) => ({
            ...prev,
            [data.identity]: data.isRaised,
          }));
        } else if (data.type === "KICK_NOTICE") {
          if (data.identity === localParticipant.identity) {
            toast.error(
              "You have been removed from this live lecture by the host.",
              {
                duration: 7000,
              },
            );
            room.disconnect();
            router.push(`/courses/${courseId}`);
          }
        }
      } catch (e) {
        // Ignore non-json data
      }
    };

    const handleDisconnected = () => {
      // Room disconnected
    };

    room.on(RoomEvent.DataReceived, handleDataReceived);
    room.on(RoomEvent.Disconnected, handleDisconnected);

    return () => {
      room.off(RoomEvent.DataReceived, handleDataReceived);
      room.off(RoomEvent.Disconnected, handleDisconnected);
    };
  }, [room, localParticipant.identity, router, courseId]);

  // Leave Meeting (Student)
  const handleLeave = useCallback(() => {
    setModalConfig({
      isOpen: true,
      title: "Leave Live Lecture?",
      description:
        "Are you sure you want to leave this session? You can rejoin at any time while the lecture is live.",
      confirmText: "Leave Lecture",
      isDangerous: false,
      action: () => {
        room.disconnect();
        router.push(`/courses/${courseId}`);
      },
    });
  }, [room, router, courseId]);

  return (
    <div className="flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-zinc-950 text-white select-none">
      {/* Top Zoom Header */}
      <StudioHeader
        courseId={courseId}
        isFullscreen={isFullscreen}
        isHost={false}
        isRecording={isRecording}
        title={scheduleTitle}
        viewMode={viewMode}
        onEndOrLeave={handleLeave}
        onToggleFullscreen={handleToggleFullscreen}
        onViewModeChange={setViewMode}
      />

      {/* Middle Main Content Area (Stage + Sidebars) */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Stage (Presentation or Gallery Grid) */}
        <StudioStage
          isHost={false}
          pinnedTrackId={pinnedTrackId}
          viewMode={viewMode}
          onPinTrack={setPinnedTrackId}
          onViewModeChange={setViewMode}
        />

        {/* Participants Sidebar */}
        <ParticipantsPanel
          isOpen={isParticipantsOpen}
          raisedHands={raisedHands}
          onClose={() => setIsParticipantsOpen(false)}
        />

        {/* Message Channel (Chat) Sidebar / Fullscreen */}
        <ChatChannel
          scheduleId={scheduleId}
          currentUserName={localParticipant.name}
          isFullscreen={isChatFullscreen}
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          onToggleFullscreen={() => setIsChatFullscreen((prev) => !prev)}
          replyTarget={chatReplyTarget}
          onClearReplyTarget={() => setChatReplyTarget(null)}
          popupsMutedInPresentation={
            viewMode === "presentation" && livePrefs.disableLiveChatPopupsInPresentation
          }
        />
      </div>

      {/* Modern Live Message Popup Notifications */}
      <LiveMessagePopup
        popups={popups}
        localUserName={localParticipant.name}
        onDismiss={handleDismissPopup}
        onQuickReply={handlePopupQuickReply}
        onOpenChat={handleOpenChatFromPopup}
        onUploadAttachment={handlePopupUpload}
      />

      <div aria-hidden className={STUDIO_DOCK_SPACER_CLASS} />

      {/* Bottom Zoom Control Dock */}
      <StudioControlBar
        isCamEnabled={isCameraEnabled}
        isChatOpen={isChatOpen}
        isFullscreen={isFullscreen}
        isHandRaised={isHandRaised}
        isHost={false}
        isMicEnabled={isMicrophoneEnabled}
        isParticipantsOpen={isParticipantsOpen}
        isRecording={isRecording}
        isScreenShareEnabled={isScreenShareEnabled}
        participantCount={participants.length}
        unreadCount={unreadCount}
        viewMode={viewMode}
        onEndOrLeave={handleLeave}
        onToggleCam={handleToggleCam}
        onToggleChat={handleToggleChat}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleHand={handleToggleHand}
        onToggleMic={handleToggleMic}
        onToggleParticipants={handleToggleParticipants}
        onToggleRecording={handleToggleRecording}
        onToggleScreenShare={handleToggleScreenShare}
        onToggleViewMode={() =>
          setViewMode(viewMode === "presentation" ? "gallery" : "presentation")
        }
      />

      {/* Confirmation Modal */}
      <ConfirmModal
        confirmText={modalConfig.confirmText}
        description={modalConfig.description}
        isDangerous={modalConfig.isDangerous}
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        onCancel={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={() => modalConfig.action()}
      />

      {!isHost && scheduleId ? (
        <LiveAttendanceTracker enabled scheduleId={scheduleId} />
      ) : null}
    </div>
  );
};
