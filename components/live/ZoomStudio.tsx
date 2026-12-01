"use client";
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useChat,
} from "@livekit/components-react";
import { RoomEvent } from "livekit-client";
import { Hand } from "lucide-react";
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
  initialCommentsDisabled?: boolean;
}

export const ZoomStudio: React.FC<ZoomStudioProps> = ({
  courseId,
  scheduleId,
  scheduleTitle = "Live Lecture",
  isHost = false,
  initialCommentsDisabled = false,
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
  const [commentsDisabled, setCommentsDisabled] = useState(initialCommentsDisabled);
  const isHandRaisedRef = useRef(isHandRaised);
  useEffect(() => {
    isHandRaisedRef.current = isHandRaised;
  }, [isHandRaised]);

  const broadcastData = useCallback(
    async (payload: object) => {
      try {
        if (!room?.localParticipant || room.state !== "connected") return;
        const encoder = new TextEncoder();
        const data = encoder.encode(JSON.stringify(payload));
        await room.localParticipant.publishData(data, { reliable: true });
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
    void broadcastData({
      type: "HAND_RAISE",
      identity: localParticipant.identity,
      name: localParticipant.name || "Participant",
      isRaised: nextState,
    });
    toast(nextState ? "Hand raised ✋" : "Hand lowered", {
      icon: nextState ? "✋" : "👌",
    });
  }, [isHandRaised, localParticipant.identity, localParticipant.name, broadcastData]);

  // Listen to Room Events & Data Messages
  useEffect(() => {
    const handleDataReceived = (
      payload: Uint8Array,
      participant?: { identity?: string; name?: string },
    ) => {
      try {
        const decoder = new TextDecoder();
        const str = decoder.decode(payload);
        const data = JSON.parse(str);

        if (data.type === "HAND_RAISE") {
          const targetId = String(data.identity || participant?.identity || "");
          if (!targetId) return;
          const isRaised = Boolean(data.isRaised);
          setRaisedHands((prev) => ({
            ...prev,
            [targetId]: isRaised,
          }));
          if (targetId !== localParticipant.identity && isRaised) {
            const senderName = data.name || participant?.name || "Participant";
            playMentionChime();
            toast(`✋ ${senderName} raised their hand`, {
              duration: 5000,
              style: {
                background: "#18181b",
                color: "#fbbf24",
                border: "1px solid rgba(251, 191, 36, 0.45)",
                borderRadius: "12px",
                fontWeight: 600,
              },
            });
          }
        } else if (data.type === "HAND_LOWER") {
          const targetId = String(data.targetIdentity || "");
          if (!targetId) return;
          setRaisedHands((prev) => ({ ...prev, [targetId]: false }));
          if (targetId === localParticipant.identity) {
            setIsHandRaised(false);
            toast("Host lowered your hand");
          }
        } else if (data.type === "COMMENTS_TOGGLE") {
          const disabled = Boolean(data.disabled);
          setCommentsDisabled(disabled);
          toast(
            disabled
              ? "Comments have been disabled by the presenter"
              : "Comments have been enabled by the presenter",
          );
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
      } catch {
        // Ignore non-json data
      }
    };

    const handleParticipantConnected = () => {
      if (isHandRaisedRef.current && localParticipant.identity) {
        window.setTimeout(() => {
          void broadcastData({
            type: "HAND_RAISE",
            identity: localParticipant.identity,
            name: localParticipant.name || "Participant",
            isRaised: true,
          });
        }, 600);
      }
    };

    const handleParticipantDisconnected = (participant?: { identity?: string }) => {
      if (!participant?.identity) return;
      setRaisedHands((prev) => {
        if (!prev[participant.identity!]) return prev;
        const copy = { ...prev };
        delete copy[participant.identity!];
        return copy;
      });
    };

    room.on(RoomEvent.DataReceived, handleDataReceived);
    room.on(RoomEvent.ParticipantConnected, handleParticipantConnected);
    room.on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected);

    return () => {
      room.off(RoomEvent.DataReceived, handleDataReceived);
      room.off(RoomEvent.ParticipantConnected, handleParticipantConnected);
      room.off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected);
    };
  }, [room, localParticipant.identity, localParticipant.name, router, courseId, broadcastData]);

  const raisedHandList = useMemo(() => {
    return Object.entries(raisedHands)
      .filter(([, raised]) => Boolean(raised))
      .map(([identity]) => {
        if (identity === localParticipant.identity) {
          return { identity, name: `${localParticipant.name || "You"} (You)` };
        }
        const found = participants.find((p) => p.identity === identity);
        return { identity, name: found?.name || "Participant" };
      });
  }, [raisedHands, participants, localParticipant.identity, localParticipant.name]);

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
        {/* Raised Hands Live Indicator Pill */}
        {raisedHandList.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setIsChatOpen(false);
              setIsParticipantsOpen(true);
            }}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-[35] flex items-center gap-2 rounded-full border border-amber-400/60 bg-zinc-900/95 px-3.5 py-1.5 text-xs font-semibold text-amber-300 shadow-xl backdrop-blur-md hover:bg-zinc-800 transition"
          >
            <Hand size={14} className="animate-bounce text-amber-400 shrink-0" />
            <span className="truncate max-w-[240px] sm:max-w-[380px]">
              {raisedHandList.map((h) => h.name).join(", ")}{" "}
              {raisedHandList.length === 1 ? "has hand raised" : "have hands raised"}
            </span>
          </button>
        )}

        {/* Stage (Presentation or Gallery Grid) */}
        <StudioStage
          isHost={false}
          pinnedTrackId={pinnedTrackId}
          raisedHands={raisedHands}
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
          isHost={false}
          commentsDisabled={commentsDisabled}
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
        canReply={!commentsDisabled}
      />

      <div aria-hidden className={STUDIO_DOCK_SPACER_CLASS} />

      {/* Bottom Zoom Control Dock */}
      <StudioControlBar
        isCamEnabled={isCameraEnabled}
        isChatOpen={isChatOpen}
        isFullscreen={isFullscreen}
        isHandRaised={isHandRaised}
        raisedHandCount={raisedHandList.length}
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
