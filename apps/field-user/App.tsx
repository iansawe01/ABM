import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Location from "expo-location";
import { StatusBar } from "expo-status-bar";
import {
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";
import {
  AbmApiClient,
  type ApiAssignment,
  type ApiAttendance,
  type ApiCapture,
  type ApiEmployee,
  type ApiMessage,
} from "@abm/api-client";

type Capture = {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  capturedAt: string;
  capturedAtIso?: string;
};

type FieldTarget = {
  id: string | null;
  name: string;
  latitude: number;
  longitude: number;
};

const sampleWorkHistory = [
  {
    id: "ABM-2045",
    title: "Pine Creek marker check",
    area: "North District",
    daysAgo: 3,
    capturedPoints: 2,
    status: "Approved",
  },
  {
    id: "ABM-2038",
    title: "East ridge access audit",
    area: "East District",
    daysAgo: 9,
    capturedPoints: 2,
    status: "Completed",
  },
  {
    id: "ABM-2029",
    title: "Creek crossing visibility check",
    area: "North District",
    daysAgo: 16,
    capturedPoints: 2,
    status: "Approved",
  },
  {
    id: "ABM-2014",
    title: "South boundary sign survey",
    area: "South District",
    daysAgo: 23,
    capturedPoints: 1,
    status: "Awaiting review",
  },
  {
    id: "ABM-2008",
    title: "West trail marker replacement",
    area: "West District",
    daysAgo: 29,
    capturedPoints: 2,
    status: "Completed",
  },
] as const;

const demoAssignment = {
  id: "ABM-2047",
  title: "North Ridge boundary",
  area: "North District",
  due: "Today · 3:30 PM",
};

const demoTargets: FieldTarget[] = [
  {
    id: null,
    name: "North gate",
    latitude: 37.78342,
    longitude: -122.40918,
  },
  {
    id: null,
    name: "Creek crossing",
    latitude: 37.79066,
    longitude: -122.40271,
  },
] as const;

const apiBaseUrl =
  process.env.EXPO_PUBLIC_ABM_API_URL ?? "http://127.0.0.1:3001";

function formatCoordinate(latitude: number, longitude: number) {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

function toCapture(capture: ApiCapture): Capture {
  return {
    latitude: capture.latitude,
    longitude: capture.longitude,
    accuracyMeters: capture.accuracyMeters,
    capturedAt: new Date(capture.capturedAt).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    }),
    capturedAtIso: capture.capturedAt,
  };
}

function toCaptureOrNull(capture: ApiCapture | null): Capture | null {
  return capture ? toCapture(capture) : null;
}

function dateDaysAgo(daysAgo: number, from: Date) {
  const date = new Date(from);
  date.setDate(date.getDate() - daysAgo);
  return date;
}

function formatWorkDate(date: Date) {
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function App() {
  const [activePage, setActivePage] = useState<"assignment" | "my-work">(
    "assignment",
  );
  const [apiTokenDraft, setApiTokenDraft] = useState("");
  const [apiAccessToken, setApiAccessToken] = useState("");
  const [apiConnected, setApiConnected] = useState(false);
  const [apiConnecting, setApiConnecting] = useState(false);
  const [showApiConnect, setShowApiConnect] = useState(false);
  const [apiError, setApiError] = useState("");
  const [fieldProfile, setFieldProfile] = useState<ApiEmployee | null>(null);
  const [apiAssignments, setApiAssignments] = useState<ApiAssignment[]>([]);
  const [apiAttendance, setApiAttendance] = useState<ApiAttendance[]>([]);
  const [apiMessages, setApiMessages] = useState<ApiMessage[]>([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
  const [captures, setCaptures] = useState<[Capture | null, Capture | null]>([
    null,
    null,
  ]);
  const [isLocating, setIsLocating] = useState(false);
  const [localIsSubmitted, setIsSubmitted] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);
  const [supervisorMessageAcknowledged, setSupervisorMessageAcknowledged] =
    useState(false);
  const [replyDraft, setReplyDraft] = useState("");
  const [conversationReplies, setConversationReplies] = useState<string[]>([]);
  const [messageNotice, setMessageNotice] = useState("");

  const currentApiAssignment =
    apiAssignments.find((assignment) => assignment.id === selectedAssignmentId) ??
    apiAssignments.find((assignment) => assignment.status === "in_progress") ??
    apiAssignments[0] ??
    null;
  const assignment = currentApiAssignment
    ? {
      id: currentApiAssignment.id,
      title: currentApiAssignment.title,
      area: currentApiAssignment.area ?? "Unassigned area",
      due: new Date(currentApiAssignment.deadlineAt).toLocaleString(),
    }
    : demoAssignment;
  const targets: FieldTarget[] = currentApiAssignment
    ? [...currentApiAssignment.targets]
      .sort((first, second) => first.slot.localeCompare(second.slot))
      .map((target) => ({
        id: target.id,
        name: `Target ${target.slot}`,
        latitude: target.latitude,
        longitude: target.longitude,
      }))
    : demoTargets;
  const apiCaptures: [Capture | null, Capture | null] = currentApiAssignment
    ? [
      toCaptureOrNull(
        currentApiAssignment.targets.find((target) => target.slot === "A")
          ?.capture ?? null,
      ),
      toCaptureOrNull(
        currentApiAssignment.targets.find((target) => target.slot === "B")
          ?.capture ?? null,
      ),
    ]
    : [null, null];
  const isSubmitted = apiConnected
    ? currentApiAssignment?.status !== "in_progress" || localIsSubmitted
    : localIsSubmitted;
  const nextIndex = captures.findIndex((capture) => capture === null);
  const completedCount = captures.filter((capture) => capture !== null).length;
  const workStatus = isSubmitted
    ? "Submitted"
    : completedCount === targets.length
      ? "Ready to submit"
      : "In progress";
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  const periodStart = dateDaysAgo(30, today);
  periodStart.setHours(0, 0, 0, 0);
  const workRecords = (apiConnected
    ? apiAssignments.map((record) => {
        const capturesForAssignment = record.targets
          .map((target) => target.capture)
          .filter((capture): capture is ApiCapture => capture !== null);
        const captureDates = capturesForAssignment.map(
          (capture) => new Date(capture.capturedAt),
        );
        const activityDate =
          captureDates.sort((first, second) => second.getTime() - first.getTime())[0] ??
          new Date(record.scheduledAt);
        return {
          id: record.id,
          title: record.title,
          area: record.area ?? "Unassigned area",
          date: activityDate,
          capturedPoints: capturesForAssignment.length,
          status:
            record.status === "approved"
              ? "Approved"
              : record.status === "awaiting_review"
                ? "Awaiting review"
                : "In progress",
        };
      })
    : [
        {
          id: assignment.id,
          title: assignment.title,
          area: assignment.area,
          date: today,
          capturedPoints: completedCount,
          status: workStatus,
        },
        ...sampleWorkHistory.map((record) => ({
          ...record,
          date: dateDaysAgo(record.daysAgo, today),
        })),
      ])
    .filter((record) => record.date >= periodStart && record.date <= today)
    .sort((first, second) => second.date.getTime() - first.date.getTime());
  const workDays = apiConnected
    ? new Set(
        apiAttendance
          .filter(
            (record) =>
              record.status === "worked" &&
              new Date(`${record.workDate}T12:00:00`) >= periodStart &&
              new Date(`${record.workDate}T12:00:00`) <= today,
          )
          .map((record) => record.workDate),
      ).size
    : new Set(
        workRecords
          .filter((record) => record.capturedPoints > 0)
          .map((record) => record.date.toDateString()),
      ).size;
  const capturedPoints = workRecords.reduce(
    (total, record) => total + record.capturedPoints,
    0,
  );
  const unreadMessageCount = apiMessages.filter(
    (message) =>
      message.recipientAccountId === fieldProfile?.accountId &&
      message.acknowledgedAt === null,
  ).length;

  async function connectToApi() {
    const token = apiTokenDraft.trim();
    if (!token) {
      setApiError("Paste a valid access token from the configured identity provider.");
      return;
    }

    setApiConnecting(true);
    setApiError("");
    try {
      const client = new AbmApiClient(apiBaseUrl, token);
      const [profile, assignments, attendance] = await Promise.all([
        client.getMyEmployee(),
        client.getAssignments(),
        client.getMyAttendance(),
      ]);
      const selected =
        assignments.find((record) => record.status === "in_progress") ??
        assignments[0] ??
        null;
      const messages = selected
        ? await client.getMessages(selected.id)
        : [];
      setFieldProfile(profile);
      setApiAssignments(assignments);
      setApiAttendance(attendance);
      setApiMessages(messages);
      setSelectedAssignmentId(selected?.id ?? "");
      setCaptures(
        selected
          ? [
              toCaptureOrNull(
                selected.targets.find((target) => target.slot === "A")
                  ?.capture ?? null,
              ),
              toCaptureOrNull(
                selected.targets.find((target) => target.slot === "B")
                  ?.capture ?? null,
              ),
            ]
          : [null, null],
      );
      setIsSubmitted(
        selected
          ? selected.status === "awaiting_review" ||
              selected.status === "approved"
          : false,
      );
      setApiAccessToken(token);
      setApiConnected(true);
      setApiTokenDraft("");
      setShowApiConnect(false);
      setSupervisorMessageAcknowledged(false);
      setApiError("");
      setNotice(
        selected
          ? "Connected to ABM. Your assigned work and history are synced."
          : "Connected to ABM. No assignments are currently assigned to you.",
      );
      setNoticeIsError(false);
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : "Could not connect to the ABM API.",
      );
    } finally {
      setApiConnecting(false);
    }
  }

  async function refreshFieldData() {
    if (!apiAccessToken) return;
    setApiError("");
    try {
      const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
      const [assignments, attendance] = await Promise.all([
        client.getAssignments(),
        client.getMyAttendance(),
      ]);
      setApiAssignments(assignments);
      setApiAttendance(attendance);
      const selected =
        assignments.find((record) => record.id === selectedAssignmentId) ??
        assignments.find((record) => record.status === "in_progress") ??
        assignments[0] ??
        null;
      setSelectedAssignmentId(selected?.id ?? "");
      if (selected) {
        setCaptures([
          toCaptureOrNull(
            selected.targets.find((target) => target.slot === "A")?.capture ??
              null,
          ),
          toCaptureOrNull(
            selected.targets.find((target) => target.slot === "B")?.capture ??
              null,
          ),
        ]);
        setIsSubmitted(
          selected.status === "awaiting_review" ||
            selected.status === "approved",
        );
        setApiMessages(await client.getMessages(selected.id));
      }
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : "Could not sync field work with the API.",
      );
    }
  }

  function selectApiAssignment(id: string) {
    const selected = apiAssignments.find((record) => record.id === id);
    if (!selected) return;
    setSelectedAssignmentId(selected.id);
    setCaptures([
      toCaptureOrNull(
        selected.targets.find((target) => target.slot === "A")?.capture ?? null,
      ),
      toCaptureOrNull(
        selected.targets.find((target) => target.slot === "B")?.capture ?? null,
      ),
    ]);
    setIsSubmitted(
      selected.status === "awaiting_review" || selected.status === "approved",
    );
    setNotice("");
    setNoticeIsError(false);
  }

  function disconnectApi() {
    setApiConnected(false);
    setApiAccessToken("");
    setApiAssignments([]);
    setApiAttendance([]);
    setApiMessages([]);
    setFieldProfile(null);
    setSelectedAssignmentId("");
    setCaptures([null, null]);
    setIsSubmitted(false);
    setApiError("");
    setNotice("Disconnected. The app is back in local demo mode.");
    setNoticeIsError(false);
  }

  useEffect(() => {
    if (!apiConnected || !apiAccessToken || !currentApiAssignment) return;
    let active = true;
    const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
    client
      .getMessages(currentApiAssignment.id)
      .then((messages) => {
        if (active) setApiMessages(messages);
      })
      .catch((error: unknown) => {
        if (active) {
          setApiError(
            error instanceof Error
              ? error.message
              : "Could not load assignment messages.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [apiConnected, apiAccessToken, currentApiAssignment?.id]);

  function recordCapture(index: number, capture: Capture) {
    setCaptures((current) => {
      const next: [Capture | null, Capture | null] = [...current];
      next[index] = capture;
      return next;
    });
    setIsSubmitted(false);
    setNotice(
      apiConnected
        ? `${targets[index].name} captured and synced with the API.`
        : `${targets[index].name} captured. This position is stored only in this demo session.`,
    );
    setNoticeIsError(false);
  }

  async function captureDeviceLocation(targetIndex = nextIndex) {
    if (targetIndex < 0 || targetIndex >= targets.length || isLocating) return;

    setIsLocating(true);
    setNotice("");
    setNoticeIsError(false);

    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        permission = await Location.requestForegroundPermissionsAsync();
      }

      if (permission.status !== "granted") {
        setNotice(
          "Location permission is needed to capture this assigned point. You can try again or use a sample position for this UI demo.",
        );
        setNoticeIsError(true);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const capturedAtIso = new Date(position.timestamp).toISOString();
      const capture: Capture = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracyMeters: position.coords.accuracy,
        capturedAt: new Date(position.timestamp).toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        }),
        capturedAtIso,
      };
      if (apiConnected) {
        const target = targets[targetIndex];
        if (!apiAccessToken || !currentApiAssignment || !target.id) {
          throw new Error("The selected API target is not available to capture.");
        }
        if (capture.accuracyMeters === null) {
          throw new Error("The device did not report GPS accuracy for this capture.");
        }
        const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
        const saved = await client.submitCapture(
          currentApiAssignment.id,
          target.id,
          {
            latitude: capture.latitude,
            longitude: capture.longitude,
            accuracyMeters: capture.accuracyMeters,
            capturedAt: capturedAtIso,
          },
        );
        recordCapture(targetIndex, toCapture(saved));
        const refreshedAssignments = await client.getAssignments();
        setApiAssignments(refreshedAssignments);
        const refreshed = refreshedAssignments.find(
          (record) => record.id === currentApiAssignment.id,
        );
        if (refreshed) {
          setIsSubmitted(refreshed.status !== "in_progress");
        }
      } else {
        recordCapture(targetIndex, capture);
      }
    } catch (error) {
      setNotice(
        error instanceof Error
          ? `Could not get a GPS position: ${error.message}`
          : "Could not get a GPS position. Check device location services and try again.",
      );
      setNoticeIsError(true);
    } finally {
      setIsLocating(false);
    }
  }

  function captureSampleLocation() {
    if (apiConnected || nextIndex < 0) return;
    const target = targets[nextIndex];
    const offset = nextIndex === 0 ? 0.00006 : -0.00004;
    recordCapture(nextIndex, {
      latitude: target.latitude + offset,
      longitude: target.longitude - offset / 2,
      accuracyMeters: 5.2,
      capturedAt: "Demo capture",
    });
  }

  function clearCapture(index: number) {
    setCaptures((current) => {
      const next: [Capture | null, Capture | null] = [...current];
      next[index] = null;
      return next;
    });
    setIsSubmitted(false);
    setNotice("");
  }

  function resetDemo() {
    setCaptures([null, null]);
    setIsSubmitted(false);
    setNotice("");
    setNoticeIsError(false);
  }

  function submitForReview() {
    if (apiConnected) {
      void refreshFieldData();
      return;
    }
    setIsSubmitted(true);
    setNotice(
      "Submitted in this UI prototype only. No supervisor or server is connected.",
    );
    setNoticeIsError(false);
  }

  async function sendConversationReply(message = replyDraft) {
    const trimmedMessage = message.trim();
    if (!trimmedMessage) return;

    if (apiConnected) {
      if (!apiAccessToken || !currentApiAssignment?.createdByAccountId) {
        setApiError(
          "This assignment has no linked supervisor account for messaging yet.",
        );
        return;
      }
      try {
        const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
        const sent = await client.sendMessage(
          currentApiAssignment.id,
          currentApiAssignment.createdByAccountId,
          trimmedMessage,
        );
        setApiMessages((current) => [...current, sent]);
        setReplyDraft("");
        setMessageNotice("Reply sent and synced with your supervisor.");
      } catch (error) {
        setApiError(
          error instanceof Error
            ? error.message
            : "Could not send the assignment reply.",
        );
      }
      return;
    }

    setConversationReplies((current) => [...current, trimmedMessage]);
    setReplyDraft("");
    setMessageNotice(
      "Reply saved in this field-app demo only; it was not delivered to a supervisor.",
    );
  }

  async function acknowledgeApiMessage(messageId: string) {
    if (!apiAccessToken) return;
    try {
      const acknowledged = await new AbmApiClient(
        apiBaseUrl,
        apiAccessToken,
      ).acknowledgeMessage(messageId);
      setApiMessages((current) =>
        current.map((message) =>
          message.id === messageId ? acknowledged : message,
        ),
      );
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : "Could not acknowledge the supervisor message.",
      );
    }
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <StatusBar style="dark" />
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <Text style={styles.brandLetter}>A</Text>
            </View>
            <View>
              <Text style={styles.brandName}>ABM</Text>
              <Text style={styles.brandCaption}>FIELD WORKSPACE</Text>
            </View>
          </View>
          <View style={styles.profileBadge}>
            <Text style={styles.profileInitials}>
              {fieldProfile
                ? fieldProfile.displayName
                    .split(/\s+/)
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()
                : "JC"}
            </Text>
            <View style={styles.onlineDot} />
          </View>
        </View>

        <View style={styles.apiSyncCard}>
          <View style={styles.apiSyncHeader}>
            <View>
              <Text style={styles.apiSyncTitle}>
                {apiConnected ? "Connected to ABM" : "Demo mode"}
              </Text>
              <Text style={styles.apiSyncDescription}>
                {apiConnected
                  ? "Assignments, captures, and messages sync with the API."
                  : "Connect to sync work with your supervisor."}
              </Text>
            </View>
            <View style={styles.apiSyncButtons}>
              {apiConnected ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void refreshFieldData()}
                    style={styles.apiSyncButton}
                  >
                    <Text style={styles.apiSyncButtonText}>Sync</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={disconnectApi}
                    style={styles.apiSyncTextButton}
                  >
                    <Text style={styles.apiSyncTextButtonText}>Disconnect</Text>
                  </Pressable>
                </>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setApiError("");
                    setShowApiConnect((current) => !current);
                  }}
                  style={styles.apiSyncButton}
                >
                  <Text style={styles.apiSyncButtonText}>
                    {showApiConnect ? "Cancel" : "Connect"}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
          {showApiConnect && !apiConnected ? (
            <View style={styles.apiConnectForm}>
              <TextInput
                accessibilityLabel="OIDC access token"
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={setApiTokenDraft}
                placeholder="Paste identity-provider access token"
                placeholderTextColor="#94a096"
                secureTextEntry
                style={styles.apiTokenInput}
                value={apiTokenDraft}
              />
              <Pressable
                accessibilityRole="button"
                disabled={apiConnecting}
                onPress={() => void connectToApi()}
                style={[
                  styles.apiSyncButton,
                  apiConnecting ? styles.apiSyncButtonDisabled : null,
                ]}
              >
                <Text style={styles.apiSyncButtonText}>
                  {apiConnecting ? "Connecting…" : "Sign in"}
                </Text>
              </Pressable>
              <Text style={styles.apiTokenHint}>
                Token stays in memory until disconnect or app reload. Configure
                the API URL for your device network.
              </Text>
            </View>
          ) : null}
          {apiError ? (
            <Text accessibilityLiveRegion="polite" style={styles.apiError}>
              {apiError}
            </Text>
          ) : null}
        </View>

        <View style={styles.pageTabs}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: activePage === "assignment" }}
            onPress={() => setActivePage("assignment")}
            style={[
              styles.pageTab,
              activePage === "assignment" ? styles.pageTabActive : null,
            ]}
          >
            <Text
              style={[
                styles.pageTabText,
                activePage === "assignment" ? styles.pageTabTextActive : null,
              ]}
            >
              Assignment
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: activePage === "my-work" }}
            onPress={() => setActivePage("my-work")}
            style={[
              styles.pageTab,
              activePage === "my-work" ? styles.pageTabActive : null,
            ]}
          >
            <Text
              style={[
                styles.pageTabText,
                activePage === "my-work" ? styles.pageTabTextActive : null,
              ]}
            >
              My work
            </Text>
          </Pressable>
        </View>

        {apiConnected && apiAssignments.length > 1 ? (
          <ScrollView
            horizontal
            contentContainerStyle={styles.assignmentQueue}
            showsHorizontalScrollIndicator={false}
          >
            {apiAssignments.map((record) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  selected: record.id === currentApiAssignment?.id,
                }}
                key={record.id}
                onPress={() => selectApiAssignment(record.id)}
                style={[
                  styles.assignmentQueueItem,
                  record.id === currentApiAssignment?.id
                    ? styles.assignmentQueueItemActive
                    : null,
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.assignmentQueueTitle,
                    record.id === currentApiAssignment?.id
                      ? styles.assignmentQueueTitleActive
                      : null,
                  ]}
                >
                  {record.title}
                </Text>
                <Text style={styles.assignmentQueueStatus}>
                  {record.status.replace("_", " ")}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {activePage === "assignment" && apiConnected && !currentApiAssignment ? (
          <View style={styles.emptyAssignmentCard}>
            <Text style={styles.emptyAssignmentTitle}>No assigned work yet</Text>
            <Text style={styles.emptyAssignmentText}>
              New assignments from your supervisor will appear here after you sync.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void refreshFieldData()}
              style={styles.apiSyncButton}
            >
              <Text style={styles.apiSyncButtonText}>Refresh assignments</Text>
            </Pressable>
          </View>
        ) : activePage === "assignment" ? (
          <>
        <View style={styles.greeting}>
          <Text style={styles.eyebrow}>TODAY&apos;S ASSIGNMENT</Text>
          <Text style={styles.greetingTitle}>
            Good morning, {fieldProfile?.displayName ?? "Jordan"}
          </Text>
          <Text style={styles.greetingSubtitle}>
            Your assigned field work is ready.
          </Text>
        </View>

        <View style={styles.assignmentCard}>
          <View style={styles.assignmentTopLine}>
            <View style={styles.assignmentLabel}>
              <View style={styles.assignmentLabelDot} />
              <Text style={styles.assignmentLabelText}>ASSIGNED FIELD CHECK</Text>
            </View>
            <Text style={styles.assignmentId}>{assignment.id}</Text>
          </View>
          <Text style={styles.assignmentTitle}>{assignment.title}</Text>
          <View style={styles.assignmentMeta}>
            <Text style={styles.assignmentMetaText}>{assignment.area}</Text>
            <View style={styles.metaDot} />
            <Text style={styles.assignmentMetaText}>{assignment.due}</Text>
          </View>
          <View style={styles.progressSection}>
            <View style={styles.progressLabels}>
              <Text style={styles.progressTitle}>Checkpoint progress</Text>
              <Text style={styles.progressCount}>
                {completedCount} <Text style={styles.progressSlash}>/ 2</Text>
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${(completedCount / 2) * 100}%` },
                ]}
              />
            </View>
          </View>
        </View>

        <View style={styles.supervisorMessages}>
          <View style={styles.messageSectionHeader}>
            <View>
              <Text style={styles.messageSectionTitle}>Supervisor updates</Text>
              <Text style={styles.messageSectionSubtitle}>
                {apiConnected
                  ? "Assignment conversation · synced"
                  : "Assignment conversation · sample interaction"}
              </Text>
            </View>
            <View
              style={[
                styles.messageCountBadge,
                supervisorMessageAcknowledged
                  ? styles.messageCountBadgeSeen
                  : null,
              ]}
            >
              <Text style={styles.messageCountText}>
                {apiConnected
                  ? unreadMessageCount
                    ? `${unreadMessageCount} new`
                    : "Up to date"
                  : supervisorMessageAcknowledged
                    ? "Seen"
                    : "1 new"}
              </Text>
            </View>
          </View>

          {apiConnected ? (
            apiMessages.length ? (
              apiMessages.map((message) => {
                const isIncoming =
                  message.recipientAccountId === fieldProfile?.accountId;
                return (
                  <View
                    key={message.id}
                    style={
                      isIncoming
                        ? styles.incomingMessage
                        : styles.outgoingMessage
                    }
                  >
                    <View style={styles.incomingMessageMeta}>
                      <Text style={styles.messageSender}>
                        {isIncoming ? "Supervisor" : "You"}
                      </Text>
                      <Text style={styles.messageTime}>
                        {new Date(message.sentAt).toLocaleTimeString([], {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </Text>
                    </View>
                    <Text
                      style={
                        isIncoming
                          ? styles.incomingMessageText
                          : styles.outgoingMessageText
                      }
                    >
                      {message.body}
                    </Text>
                    {isIncoming && !message.acknowledgedAt ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void acknowledgeApiMessage(message.id)}
                        style={styles.acknowledgeButton}
                      >
                        <Text style={styles.acknowledgeButtonText}>
                          Acknowledge
                        </Text>
                      </Pressable>
                    ) : message.acknowledgedAt ? (
                      <Text style={styles.messageTime}>Acknowledged</Text>
                    ) : null}
                  </View>
                );
              })
            ) : (
              <View style={styles.incomingMessage}>
                <Text style={styles.incomingMessageText}>
                  No messages in this assignment conversation yet.
                </Text>
              </View>
            )
          ) : (
            <>
              <View style={styles.incomingMessage}>
                <View style={styles.incomingMessageMeta}>
                  <Text style={styles.messageSender}>Alex Morgan · Supervisor</Text>
                  <Text style={styles.messageTime}>9:12 AM</Text>
                </View>
                <Text style={styles.incomingMessageText}>
                  Please capture North gate first, then head to Creek crossing. Let
                  me know if you have trouble accessing either point.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSupervisorMessageAcknowledged(true)}
                  style={[
                    styles.acknowledgeButton,
                    supervisorMessageAcknowledged
                      ? styles.acknowledgeButtonDone
                      : null,
                  ]}
                >
                  <Text style={styles.acknowledgeButtonText}>
                    {supervisorMessageAcknowledged
                      ? "✓ Acknowledged"
                      : "Acknowledge update"}
                  </Text>
                </Pressable>
              </View>

              {conversationReplies.map((reply, index) => (
                <View key={`${index}-${reply}`} style={styles.outgoingMessage}>
                  <Text style={styles.outgoingMessageLabel}>Your reply · just now</Text>
                  <Text style={styles.outgoingMessageText}>{reply}</Text>
                </View>
              ))}
            </>
          )}

          <View style={styles.replyActions}>
            <TextInput
              accessibilityLabel="Write a reply to the supervisor"
              multiline
              onChangeText={setReplyDraft}
              placeholder="Write a quick reply…"
              placeholderTextColor="#9aa49b"
              style={styles.replyInput}
              value={replyDraft}
            />
            <View style={styles.replyButtons}>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  sendConversationReply(
                    "I need help with access to this assignment.",
                  )
                }
                style={styles.helpReplyButton}
              >
                <Text style={styles.helpReplyButtonText}>Need help</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!replyDraft.trim()}
                onPress={() => sendConversationReply()}
                style={[
                  styles.sendReplyButton,
                  !replyDraft.trim() ? styles.sendReplyButtonDisabled : null,
                ]}
              >
                <Text style={styles.sendReplyButtonText}>Send reply</Text>
              </Pressable>
            </View>
          </View>
          {messageNotice ? (
            <Text accessibilityLiveRegion="polite" style={styles.messageNotice}>
              {messageNotice}
            </Text>
          ) : null}
          <Text style={styles.messagePrototypeNote}>
            {apiConnected
              ? "Messages are stored with this assignment and shared with its supervisor."
              : "Sample content only. Supervisor and field-user apps are not synced."}
          </Text>
        </View>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>Your two checkpoints</Text>
            <Text style={styles.sectionDescription}>
              Visit each assigned point and capture your GPS position.
            </Text>
          </View>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>2 POINTS</Text>
          </View>
        </View>

        <View style={styles.checkpointList}>
          {targets.map((target, index) => {
            const capture = captures[index];
            return (
              <View key={target.name} style={styles.checkpointCard}>
                <View style={styles.checkpointMain}>
                  <View
                    style={[
                      styles.checkpointNumber,
                      capture ? styles.checkpointNumberDone : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.checkpointNumberText,
                        capture ? styles.checkpointNumberTextDone : null,
                      ]}
                    >
                      0{index + 1}
                    </Text>
                  </View>
                  <View style={styles.checkpointContent}>
                    <View style={styles.checkpointTitleRow}>
                      <Text style={styles.checkpointTitle}>{target.name}</Text>
                      <View
                        style={[
                          styles.checkpointStatus,
                          capture ? styles.checkpointStatusDone : null,
                        ]}
                      >
                        <View
                          style={[
                            styles.checkpointStatusDot,
                            capture ? styles.checkpointStatusDotDone : null,
                          ]}
                        />
                        <Text
                          style={[
                            styles.checkpointStatusText,
                            capture ? styles.checkpointStatusTextDone : null,
                          ]}
                        >
                          {capture ? "Captured" : "To do"}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.targetCoordinate}>
                      Target · {formatCoordinate(target.latitude, target.longitude)}
                    </Text>
                    {capture ? (
                      <View style={styles.captureDetails}>
                        <Text style={styles.captureCoordinate}>
                          GPS · {formatCoordinate(capture.latitude, capture.longitude)}
                        </Text>
                        <Text style={styles.captureAccuracy}>
                          ±{capture.accuracyMeters?.toFixed(1) ?? "—"} m
                          {"  ·  "}
                          {capture.capturedAt}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
                {capture && !isSubmitted ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      apiConnected
                        ? void captureDeviceLocation(index)
                        : clearCapture(index)
                    }
                    style={styles.recaptureButton}
                  >
                    <Text style={styles.recaptureButtonText}>
                      {apiConnected ? "Recapture GPS" : "Recapture"}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>

        {notice ? (
          <View
            accessibilityLiveRegion="polite"
            style={[
              styles.notice,
              noticeIsError ? styles.noticeError : styles.noticeSuccess,
            ]}
          >
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}

        {isSubmitted ? (
          <View style={styles.submittedCard}>
            <View style={styles.submittedIcon}>
              <Text style={styles.submittedCheck}>✓</Text>
            </View>
            <View style={styles.submittedCopy}>
              <Text style={styles.submittedTitle}>Check submitted</Text>
              <Text style={styles.submittedSubtitle}>
                {apiConnected
                  ? currentApiAssignment?.status === "approved"
                    ? "Your assignment has been approved by your supervisor."
                    : "Your captures are synced and ready for supervisor review."
                  : "Your two captures are ready for supervisor review in this demo."}
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.captureActions}>
          {nextIndex >= 0 ? (
            <>
              <Pressable
                accessibilityRole="button"
                disabled={isLocating}
                onPress={() => void captureDeviceLocation()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && !isLocating ? styles.primaryButtonPressed : null,
                  isLocating ? styles.primaryButtonDisabled : null,
                ]}
              >
                {isLocating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <View style={styles.gpsGlyph}>
                    <View style={styles.gpsGlyphDot} />
                  </View>
                )}
                <Text style={styles.primaryButtonText}>
                  {isLocating
                    ? "Getting GPS position…"
                    : `Capture GPS · Point ${nextIndex + 1}`}
                </Text>
                {!isLocating ? <Text style={styles.buttonArrow}>→</Text> : null}
              </Pressable>
              {!apiConnected ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={isLocating}
                  onPress={captureSampleLocation}
                  style={styles.sampleButton}
                >
                  <Text style={styles.sampleButtonText}>Use sample GPS point</Text>
                </Pressable>
              ) : null}
            </>
          ) : isSubmitted ? (
            apiConnected ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void refreshFieldData()}
                style={styles.secondaryAction}
              >
                <Text style={styles.secondaryActionText}>Refresh assignment status</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={resetDemo}
                style={styles.secondaryAction}
              >
                <Text style={styles.secondaryActionText}>Start another demo check</Text>
              </Pressable>
            )
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={submitForReview}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed ? styles.primaryButtonPressed : null,
              ]}
            >
              <Text style={styles.primaryButtonText}>Submit for supervisor review</Text>
              <Text style={styles.buttonArrow}>→</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.mapSection}>
          <View style={styles.mapHeading}>
            <View>
              <Text style={styles.sectionTitle}>Assigned area</Text>
              <Text style={styles.sectionDescription}>
                {assignment.area} · Map preview
              </Text>
            </View>
            <View style={styles.mapStatusPill}>
              <View style={styles.mapStatusDot} />
              <Text style={styles.mapStatusText}>2 targets</Text>
            </View>
          </View>
          <View style={styles.mapPreview}>
            <View style={styles.mapFieldOne} />
            <View style={styles.mapFieldTwo} />
            <View style={styles.mapFieldThree} />
            <View style={styles.mapStream} />
            <View style={styles.mapRoad} />
            <View style={styles.mapRoadSecondary} />
            <View style={[styles.mapPoint, styles.mapPointOne]}>
              <Text style={styles.mapPointText}>1</Text>
            </View>
            <View style={[styles.mapPoint, styles.mapPointTwo]}>
              <Text style={styles.mapPointText}>2</Text>
            </View>
            <View style={styles.mapCompass}><Text style={styles.mapCompassText}>N ↑</Text></View>
            <Text style={styles.mapLabel}>ILLUSTRATIVE PREVIEW</Text>
          </View>
          <Text style={styles.mapFootnote}>
            Map imagery will be connected after a provider is selected.
          </Text>
        </View>

        <View style={styles.privacyNote}>
          <View style={styles.privacyIcon}><Text style={styles.privacyIconText}>i</Text></View>
          <Text style={styles.privacyText}>
            {apiConnected
              ? "Your GPS is requested only when you capture a point. Captured coordinates and accuracy are sent to the ABM API for this assignment."
              : "Your GPS is requested only when you capture a point. This prototype keeps demo captures on this screen and does not send them to a server."}
          </Text>
        </View>

        <Text style={styles.footer}>
          {apiConnected
            ? "ABM FIELD WORKSPACE · API SYNC"
            : "ABM FIELD WORKSPACE · UI PROTOTYPE"}
        </Text>
          </>
        ) : (
          <View style={styles.myWorkPage}>
            <View style={styles.myWorkHeading}>
              <Text style={styles.eyebrow}>
                {apiConnected
                  ? "SYNCED ACTIVITY · LAST 31 DAYS"
                  : "MY ACTIVITY · LAST 31 DAYS"}
              </Text>
              <Text style={styles.greetingTitle}>My work data</Text>
              <Text style={styles.greetingSubtitle}>
                {formatWorkDate(periodStart)} – {formatWorkDate(today)}
              </Text>
            </View>

            <View style={styles.workPeriodCard}>
              <View style={styles.workMetricRow}>
                <View style={styles.workMetric}>
                  <Text style={styles.workMetricValue}>{workDays}</Text>
                  <Text style={styles.workMetricLabel}>Days worked</Text>
                </View>
                <View style={styles.workMetricDivider} />
                <View style={styles.workMetric}>
                  <Text style={styles.workMetricValue}>{workRecords.length}</Text>
                  <Text style={styles.workMetricLabel}>Assignments</Text>
                </View>
                <View style={styles.workMetricDivider} />
                <View style={styles.workMetric}>
                  <Text style={styles.workMetricValue}>{capturedPoints}</Text>
                  <Text style={styles.workMetricLabel}>GPS points</Text>
                </View>
              </View>
            </View>

            <View style={styles.activityHistoryCard}>
              <View style={styles.activityHistoryHeader}>
                <Text style={styles.activityHistoryTitle}>Recent activity</Text>
                <View style={styles.sampleHistoryBadge}>
                  <Text style={styles.sampleHistoryBadgeText}>
                    {apiConnected ? "LIVE API DATA" : "SAMPLE HISTORY"}
                  </Text>
                </View>
              </View>
              {workRecords.map((record) => (
                <View key={record.id} style={styles.activityRecord}>
                  <View style={styles.activityRecordDate}>
                    <Text style={styles.activityDateDay}>
                      {record.date.toLocaleDateString(undefined, { day: "2-digit" })}
                    </Text>
                    <Text style={styles.activityDateMonth}>
                      {record.date.toLocaleDateString(undefined, { month: "short" })}
                    </Text>
                  </View>
                  <View style={styles.activityRecordCopy}>
                    <View style={styles.activityRecordTitleRow}>
                      <Text style={styles.activityRecordTitle}>{record.title}</Text>
                      <Text style={styles.activityRecordStatus}>{record.status}</Text>
                    </View>
                    <Text style={styles.activityRecordMeta}>
                      {record.id} · {record.area}
                    </Text>
                    <Text style={styles.activityRecordMeta}>
                      {record.capturedPoints} GPS{" "}
                      {record.capturedPoints === 1 ? "point" : "points"} captured
                    </Text>
                  </View>
                </View>
              ))}
              {!workRecords.length ? (
                <Text style={styles.workRecordNote}>
                  No assignment activity is recorded in this 31-day period.
                </Text>
              ) : null}
            </View>

            {!apiConnected || currentApiAssignment ? (
              <View style={styles.workRecordCard}>
              <View style={styles.workRecordHeader}>
                <View style={styles.workRecordCopy}>
                  <Text style={styles.workRecordId}>{assignment.id}</Text>
                  <Text style={styles.workRecordTitle}>{assignment.title}</Text>
                  <Text style={styles.workRecordMeta}>
                    {assignment.area} · {assignment.due}
                  </Text>
                </View>
                <View style={styles.workStatusPill}>
                  <Text style={styles.workStatusText}>{workStatus}</Text>
                </View>
              </View>

              <View style={styles.workRecordSummary}>
                <Text style={styles.workRecordSummaryLabel}>GPS points captured</Text>
                <Text style={styles.workRecordSummaryCount}>
                  {completedCount} / {targets.length}
                </Text>
              </View>

              <View style={styles.workPointList}>
                {targets.map((target, index) => {
                  const capture = captures[index];
                  return (
                    <View key={target.name} style={styles.workPointCard}>
                      <View style={styles.workPointHeader}>
                        <Text style={styles.workPointTitle}>{target.name}</Text>
                        <Text style={styles.workPointState}>
                          {capture ? "Captured" : "Not captured"}
                        </Text>
                      </View>
                      <Text style={styles.workTargetCoordinate}>
                        Target · {formatCoordinate(target.latitude, target.longitude)}
                      </Text>
                      {capture ? (
                        <View style={styles.workCapturedData}>
                          <Text style={styles.workCapturedCoordinate}>
                            GPS · {formatCoordinate(capture.latitude, capture.longitude)}
                          </Text>
                          <Text style={styles.workCapturedMeta}>
                            Accuracy ±{capture.accuracyMeters?.toFixed(1) ?? "—"} m
                            {" · "}
                            {capture.capturedAt}
                          </Text>
                        </View>
                      ) : (
                        <Text style={styles.workMissingData}>
                          No GPS capture is recorded for this point.
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>

              <Text style={styles.workRecordNote}>
                {apiConnected
                  ? "Assignment and GPS details are loaded from the ABM API."
                  : "Historical entries are illustrative sample data. Today’s assignment shows captures from this session only; records are not synced or saved to an account."}
              </Text>
            </View>
            ) : null}
          </View>
        )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f5f7f3",
  },
  scrollContent: {
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    paddingBottom: 23,
  },
  apiSyncCard: {
    gap: 9,
    marginBottom: 13,
    padding: 11,
    borderWidth: 1,
    borderColor: "#e3eae1",
    borderRadius: 11,
    backgroundColor: "#fff",
  },
  apiSyncHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  apiSyncTitle: {
    color: "#34493a",
    fontSize: 10,
    fontWeight: "700",
  },
  apiSyncDescription: {
    marginTop: 3,
    color: "#859087",
    fontSize: 8,
  },
  apiSyncButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  apiSyncButton: {
    minHeight: 29,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 7,
    backgroundColor: "#285b43",
  },
  apiSyncButtonText: {
    color: "#fff",
    fontSize: 8,
    fontWeight: "700",
  },
  apiSyncButtonDisabled: {
    opacity: 0.6,
  },
  apiSyncTextButton: {
    minHeight: 29,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  apiSyncTextButtonText: {
    color: "#718074",
    fontSize: 7,
    fontWeight: "600",
  },
  apiConnectForm: {
    alignItems: "stretch",
    gap: 7,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#edf0eb",
  },
  apiTokenInput: {
    minHeight: 34,
    flex: 1,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderColor: "#dfe6dd",
    borderRadius: 7,
    color: "#34463a",
    fontSize: 9,
  },
  apiTokenHint: {
    color: "#89948b",
    fontSize: 7,
  },
  apiError: {
    color: "#a3443a",
    fontSize: 8,
    lineHeight: 12,
  },
  pageTabs: {
    flexDirection: "row",
    gap: 7,
    marginBottom: 18,
    padding: 4,
    borderRadius: 10,
    backgroundColor: "#e9eee7",
  },
  pageTab: {
    minHeight: 34,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
  },
  pageTabActive: {
    backgroundColor: "#fff",
    shadowColor: "#314635",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  pageTabText: {
    color: "#718074",
    fontSize: 9,
    fontWeight: "600",
  },
  pageTabTextActive: {
    color: "#2c6045",
    fontWeight: "700",
  },
  assignmentQueue: {
    gap: 8,
    paddingBottom: 13,
  },
  assignmentQueueItem: {
    width: 138,
    gap: 4,
    padding: 9,
    borderWidth: 1,
    borderColor: "#e3eae1",
    borderRadius: 9,
    backgroundColor: "#fff",
  },
  assignmentQueueItemActive: {
    borderColor: "#6f9777",
    backgroundColor: "#f1f5ed",
  },
  assignmentQueueTitle: {
    color: "#546456",
    fontSize: 8,
    fontWeight: "600",
  },
  assignmentQueueTitleActive: {
    color: "#315f45",
  },
  assignmentQueueStatus: {
    color: "#8a958d",
    fontSize: 7,
  },
  emptyAssignmentCard: {
    alignItems: "flex-start",
    gap: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e3eae1",
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  emptyAssignmentTitle: {
    color: "#34493a",
    fontSize: 13,
    fontWeight: "700",
  },
  emptyAssignmentText: {
    marginBottom: 3,
    color: "#808c83",
    fontSize: 9,
    lineHeight: 14,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  brandMark: {
    width: 35,
    height: 35,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "#d8eba9",
  },
  brandLetter: {
    color: "#28513a",
    fontSize: 18,
    fontWeight: "800",
  },
  brandName: {
    color: "#233b2e",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  brandCaption: {
    marginTop: 2,
    color: "#879189",
    fontSize: 7,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  profileBadge: {
    width: 35,
    height: 35,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "#e5ece4",
  },
  profileInitials: {
    color: "#526c57",
    fontSize: 10,
    fontWeight: "700",
  },
  onlineDot: {
    position: "absolute",
    right: 0,
    bottom: 1,
    width: 9,
    height: 9,
    borderWidth: 2,
    borderColor: "#f5f7f3",
    borderRadius: 5,
    backgroundColor: "#70a77a",
  },
  greeting: {
    marginBottom: 17,
  },
  eyebrow: {
    color: "#829087",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  greetingTitle: {
    marginTop: 7,
    color: "#26392e",
    fontSize: 25,
    fontWeight: "700",
    letterSpacing: -0.7,
  },
  greetingSubtitle: {
    marginTop: 5,
    color: "#869188",
    fontSize: 12,
  },
  assignmentCard: {
    overflow: "hidden",
    padding: 17,
    borderRadius: 14,
    backgroundColor: "#244d39",
  },
  assignmentTopLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  assignmentLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  assignmentLabelDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#c5e87d",
  },
  assignmentLabelText: {
    color: "#c7d7c8",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  assignmentId: {
    color: "#c2d2c4",
    fontSize: 9,
    fontWeight: "600",
  },
  assignmentTitle: {
    marginTop: 13,
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.35,
  },
  assignmentMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  assignmentMetaText: {
    color: "#d1dfd2",
    fontSize: 10,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#a9c2ad",
  },
  progressSection: {
    marginTop: 19,
    paddingTop: 13,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.17)",
  },
  progressLabels: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  progressTitle: {
    color: "#d3dfd3",
    fontSize: 9,
    fontWeight: "600",
  },
  progressCount: {
    color: "#d9f19f",
    fontSize: 10,
    fontWeight: "700",
  },
  progressSlash: {
    color: "#adc2af",
    fontWeight: "500",
  },
  progressTrack: {
    height: 5,
    overflow: "hidden",
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.17)",
  },
  progressFill: {
    height: "100%",
    borderRadius: 5,
    backgroundColor: "#d5ed92",
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 25,
    marginBottom: 12,
  },
  sectionTitle: {
    color: "#2b3c31",
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  sectionDescription: {
    marginTop: 4,
    color: "#89938b",
    fontSize: 10,
    lineHeight: 15,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "#e9eee6",
  },
  countPillText: {
    color: "#718073",
    fontSize: 7,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  checkpointList: {
    gap: 9,
  },
  checkpointCard: {
    padding: 12,
    borderWidth: 1,
    borderColor: "#e7ebe5",
    borderRadius: 11,
    backgroundColor: "#fff",
  },
  myWorkPage: {
    gap: 12,
    paddingBottom: 8,
  },
  myWorkHeading: {
    marginBottom: 3,
  },
  workPeriodCard: {
    padding: 13,
    borderWidth: 1,
    borderColor: "#e3eae1",
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  workMetricRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  workMetric: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  workMetricValue: {
    color: "#315f45",
    fontSize: 18,
    fontWeight: "700",
  },
  workMetricLabel: {
    color: "#7b887e",
    fontSize: 7,
    fontWeight: "600",
    textAlign: "center",
  },
  workMetricDivider: {
    width: 1,
    height: 28,
    backgroundColor: "#e8ede6",
  },
  activityHistoryCard: {
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: "#e3eae1",
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  activityHistoryHeader: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  activityHistoryTitle: {
    color: "#34493a",
    fontSize: 11,
    fontWeight: "700",
  },
  sampleHistoryBadge: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: "#f1f3eb",
  },
  sampleHistoryBadgeText: {
    color: "#778272",
    fontSize: 7,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  activityRecord: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#edf0eb",
  },
  activityRecordDate: {
    width: 36,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: "#f1f5ed",
  },
  activityDateDay: {
    color: "#345d42",
    fontSize: 12,
    fontWeight: "700",
  },
  activityDateMonth: {
    marginTop: 1,
    color: "#829082",
    fontSize: 7,
    fontWeight: "600",
  },
  activityRecordCopy: {
    minWidth: 0,
    flex: 1,
    gap: 3,
  },
  activityRecordTitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 6,
  },
  activityRecordTitle: {
    minWidth: 0,
    flex: 1,
    color: "#3c5041",
    fontSize: 9,
    fontWeight: "700",
  },
  activityRecordStatus: {
    color: "#64806a",
    fontSize: 7,
    fontWeight: "600",
  },
  activityRecordMeta: {
    color: "#869187",
    fontSize: 7,
  },
  workRecordCard: {
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e3eae1",
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  workRecordHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  workRecordCopy: {
    minWidth: 0,
    flex: 1,
  },
  workRecordId: {
    color: "#7c897f",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  workRecordTitle: {
    marginTop: 5,
    color: "#304336",
    fontSize: 14,
    fontWeight: "700",
  },
  workRecordMeta: {
    marginTop: 4,
    color: "#879188",
    fontSize: 8,
  },
  workStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "#eef4e9",
  },
  workStatusText: {
    color: "#5c7b5d",
    fontSize: 8,
    fontWeight: "700",
  },
  workRecordSummary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 9,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#edf0eb",
  },
  workRecordSummaryLabel: {
    color: "#6d7b70",
    fontSize: 9,
    fontWeight: "600",
  },
  workRecordSummaryCount: {
    color: "#315f45",
    fontSize: 10,
    fontWeight: "700",
  },
  workPointList: {
    gap: 8,
  },
  workPointCard: {
    gap: 6,
    padding: 10,
    borderWidth: 1,
    borderColor: "#edf0ec",
    borderRadius: 9,
    backgroundColor: "#fbfcfa",
  },
  workPointHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  workPointTitle: {
    color: "#3d5042",
    fontSize: 9,
    fontWeight: "700",
  },
  workPointState: {
    color: "#748473",
    fontSize: 8,
    fontWeight: "600",
  },
  workTargetCoordinate: {
    color: "#89938b",
    fontSize: 8,
  },
  workCapturedData: {
    gap: 3,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#e9eee8",
  },
  workCapturedCoordinate: {
    color: "#4e7157",
    fontSize: 8,
    fontWeight: "600",
  },
  workCapturedMeta: {
    color: "#8b958d",
    fontSize: 7,
  },
  workMissingData: {
    color: "#a18a69",
    fontSize: 8,
  },
  workRecordNote: {
    color: "#8b978d",
    fontSize: 8,
    lineHeight: 12,
  },
  checkpointMain: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  checkpointNumber: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: "#f1f3eb",
  },
  checkpointNumberDone: {
    backgroundColor: "#e8f3e7",
  },
  checkpointNumberText: {
    color: "#75846f",
    fontSize: 9,
    fontWeight: "700",
  },
  checkpointNumberTextDone: {
    color: "#56835d",
  },
  checkpointContent: {
    minWidth: 0,
    flex: 1,
  },
  checkpointTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 5,
  },
  checkpointTitle: {
    color: "#394a3e",
    fontSize: 11,
    fontWeight: "700",
  },
  checkpointStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: "#f3f4f0",
  },
  checkpointStatusDone: {
    backgroundColor: "#edf5eb",
  },
  checkpointStatusDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#b1b8ae",
  },
  checkpointStatusDotDone: {
    backgroundColor: "#6d9d70",
  },
  checkpointStatusText: {
    color: "#8d978e",
    fontSize: 8,
    fontWeight: "600",
  },
  checkpointStatusTextDone: {
    color: "#628465",
  },
  targetCoordinate: {
    marginTop: 6,
    color: "#89938b",
    fontSize: 9,
  },
  captureDetails: {
    marginTop: 7,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: "#eff1ed",
  },
  captureCoordinate: {
    color: "#4e7157",
    fontSize: 9,
    fontWeight: "600",
  },
  captureAccuracy: {
    marginTop: 4,
    color: "#8b958d",
    fontSize: 8,
  },
  recaptureButton: {
    alignSelf: "flex-end",
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  recaptureButtonText: {
    color: "#5c8060",
    fontSize: 9,
    fontWeight: "700",
  },
  notice: {
    marginTop: 11,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 8,
  },
  noticeError: {
    backgroundColor: "#fff0eb",
  },
  noticeSuccess: {
    backgroundColor: "#edf5e9",
  },
  noticeText: {
    color: "#5e735f",
    fontSize: 9,
    lineHeight: 14,
  },
  submittedCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#dce9d9",
    borderRadius: 10,
    backgroundColor: "#f2f8ee",
  },
  submittedIcon: {
    width: 29,
    height: 29,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: "#dcefd6",
  },
  submittedCheck: {
    color: "#4f8158",
    fontSize: 15,
    fontWeight: "800",
  },
  submittedCopy: {
    flex: 1,
  },
  submittedTitle: {
    color: "#3d6046",
    fontSize: 10,
    fontWeight: "700",
  },
  submittedSubtitle: {
    marginTop: 3,
    color: "#758b77",
    fontSize: 8,
    lineHeight: 12,
  },
  captureActions: {
    gap: 8,
    marginTop: 15,
  },
  primaryButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: "#2c6548",
  },
  primaryButtonPressed: {
    backgroundColor: "#214e38",
    transform: [{ scale: 0.99 }],
  },
  primaryButtonDisabled: {
    opacity: 0.76,
  },
  primaryButtonText: {
    flex: 1,
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },
  buttonArrow: {
    color: "#e1f1d0",
    fontSize: 18,
    fontWeight: "500",
  },
  gpsGlyph: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.4,
    borderColor: "#d9edc9",
    borderRadius: 10,
  },
  gpsGlyphDot: {
    width: 6,
    height: 6,
    borderRadius: 4,
    backgroundColor: "#d9edc9",
  },
  sampleButton: {
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  sampleButtonText: {
    color: "#708273",
    fontSize: 9,
    fontWeight: "600",
  },
  secondaryAction: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#dce5dc",
    borderRadius: 9,
    backgroundColor: "#fff",
  },
  secondaryActionText: {
    color: "#56705a",
    fontSize: 10,
    fontWeight: "700",
  },
  mapSection: {
    marginTop: 23,
  },
  mapHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  mapStatusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "#e2e8de",
    borderRadius: 20,
    backgroundColor: "#fbfcfa",
  },
  mapStatusDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#668e64",
  },
  mapStatusText: {
    color: "#748174",
    fontSize: 8,
    fontWeight: "600",
  },
  mapPreview: {
    height: 165,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e1e9dd",
    borderRadius: 11,
    backgroundColor: "#e4ecd9",
  },
  mapFieldOne: {
    position: "absolute",
    top: -25,
    left: -20,
    width: "48%",
    height: "70%",
    borderRadius: 65,
    backgroundColor: "#d2e2c4",
    transform: [{ rotate: "-12deg" }],
  },
  mapFieldTwo: {
    position: "absolute",
    right: -25,
    bottom: -31,
    width: "51%",
    height: "78%",
    borderRadius: 80,
    backgroundColor: "#cfe0c0",
    transform: [{ rotate: "12deg" }],
  },
  mapFieldThree: {
    position: "absolute",
    top: 23,
    right: "28%",
    width: 54,
    height: 78,
    borderRadius: 28,
    backgroundColor: "#d8e6cc",
    transform: [{ rotate: "24deg" }],
  },
  mapStream: {
    position: "absolute",
    top: -20,
    left: "44%",
    width: 30,
    height: 225,
    borderRadius: 25,
    backgroundColor: "#b7d8d1",
    transform: [{ rotate: "35deg" }],
  },
  mapRoad: {
    position: "absolute",
    top: "48%",
    left: -20,
    width: "120%",
    height: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#d6cdb1",
    backgroundColor: "#faf7e9",
    transform: [{ rotate: "-13deg" }],
  },
  mapRoadSecondary: {
    position: "absolute",
    top: -20,
    left: "72%",
    width: 8,
    height: 220,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#d6cdb1",
    backgroundColor: "#faf7e9",
    transform: [{ rotate: "22deg" }],
  },
  mapPoint: {
    position: "absolute",
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
    borderRadius: 14,
    backgroundColor: "#d39843",
    shadowColor: "#374a3b",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  mapPointOne: {
    top: "55%",
    left: "27%",
  },
  mapPointTwo: {
    top: "25%",
    left: "68%",
    backgroundColor: "#397b5e",
  },
  mapPointText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "800",
  },
  mapCompass: {
    position: "absolute",
    top: 9,
    right: 10,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.82)",
  },
  mapCompassText: {
    color: "#687a6a",
    fontSize: 8,
    fontWeight: "700",
  },
  mapLabel: {
    position: "absolute",
    bottom: 8,
    left: 9,
    color: "#788675",
    fontSize: 7,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  mapFootnote: {
    marginTop: 6,
    color: "#9aa39c",
    fontSize: 8,
  },
  supervisorMessages: {
    gap: 9,
    marginTop: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: "#e5ebe3",
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  messageSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  messageSectionTitle: {
    color: "#2b3c31",
    fontSize: 13,
    fontWeight: "700",
  },
  messageSectionSubtitle: {
    marginTop: 3,
    color: "#89938b",
    fontSize: 8,
  },
  messageCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "#fff2dd",
  },
  messageCountBadgeSeen: {
    backgroundColor: "#eaf3e8",
  },
  messageCountText: {
    color: "#967039",
    fontSize: 8,
    fontWeight: "700",
  },
  incomingMessage: {
    padding: 10,
    borderWidth: 1,
    borderColor: "#e8ede7",
    borderRadius: 9,
    backgroundColor: "#f8faf7",
  },
  incomingMessageMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  messageSender: {
    color: "#607263",
    fontSize: 8,
    fontWeight: "700",
  },
  messageTime: {
    color: "#9aa39c",
    fontSize: 8,
  },
  incomingMessageText: {
    marginTop: 7,
    color: "#536158",
    fontSize: 9,
    lineHeight: 14,
  },
  acknowledgeButton: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#dce6d9",
    borderRadius: 6,
    backgroundColor: "#fff",
  },
  acknowledgeButtonDone: {
    borderColor: "#d8e6d4",
    backgroundColor: "#edf5ea",
  },
  acknowledgeButtonText: {
    color: "#5b795e",
    fontSize: 8,
    fontWeight: "700",
  },
  outgoingMessage: {
    alignSelf: "flex-end",
    maxWidth: "90%",
    padding: 9,
    borderRadius: 9,
    backgroundColor: "#eef5e9",
  },
  outgoingMessageLabel: {
    color: "#82917f",
    fontSize: 7,
    fontWeight: "700",
  },
  outgoingMessageText: {
    marginTop: 4,
    color: "#4e6252",
    fontSize: 9,
    lineHeight: 14,
  },
  replyActions: {
    gap: 7,
  },
  replyInput: {
    minHeight: 46,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#e1e8e0",
    borderRadius: 8,
    backgroundColor: "#fff",
    color: "#35473b",
    fontSize: 9,
    textAlignVertical: "top",
  },
  replyButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 7,
  },
  helpReplyButton: {
    minHeight: 31,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "#e3e9e2",
    borderRadius: 7,
    backgroundColor: "#fff",
  },
  helpReplyButtonText: {
    color: "#718074",
    fontSize: 8,
    fontWeight: "600",
  },
  sendReplyButton: {
    minHeight: 31,
    justifyContent: "center",
    paddingHorizontal: 11,
    borderRadius: 7,
    backgroundColor: "#285b43",
  },
  sendReplyButtonDisabled: {
    opacity: 0.45,
  },
  sendReplyButtonText: {
    color: "#fff",
    fontSize: 8,
    fontWeight: "700",
  },
  messageNotice: {
    color: "#798979",
    fontSize: 8,
    lineHeight: 12,
  },
  messagePrototypeNote: {
    color: "#a0a9a1",
    fontSize: 7,
    lineHeight: 11,
  },
  privacyNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 19,
    padding: 11,
    borderRadius: 9,
    backgroundColor: "#eef2eb",
  },
  privacyIcon: {
    width: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#879b82",
    borderRadius: 9,
  },
  privacyIconText: {
    color: "#73866f",
    fontSize: 9,
    fontWeight: "700",
  },
  privacyText: {
    flex: 1,
    color: "#778477",
    fontSize: 8,
    lineHeight: 13,
  },
  footer: {
    marginTop: 20,
    color: "#a4ada5",
    fontSize: 7,
    fontWeight: "600",
    letterSpacing: 1,
    textAlign: "center",
  },
});
