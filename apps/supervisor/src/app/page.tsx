"use client";

import {
  useEffect,
  useMemo,
  useId,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import styles from "./page.module.css";
import {
  demoAssignments,
  demoFieldUsers,
  type Assignment,
  type AssignmentStatus,
  type Coordinate,
  type FieldUser,
} from "@/lib/demo-data";
import SupervisorCapture, {
  type SupervisorCapturedPoint,
} from "./components/supervisor-capture";
import {
  AbmApiClient,
  ApiRequestError,
  type ApiAssignment,
  type ApiEmployee,
  type ApiMessage,
} from "@abm/api-client";

type IconName =
  | "dashboard"
  | "assignments"
  | "team"
  | "search"
  | "plus"
  | "pin"
  | "calendar"
  | "chevron"
  | "check"
  | "refresh"
  | "close"
  | "message";

const iconContent: Record<IconName, ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  assignments: (
    <>
      <rect x="4" y="5" width="16" height="16" rx="2.5" />
      <path d="M8 3v4M16 3v4M4 10h16M8 14h3M8 17h7" />
    </>
  ),
  team: (
    <>
      <path d="M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H7.4A3.4 3.4 0 0 0 4 18.4V20" />
      <circle cx="10" cy="8" r="3.5" />
      <path d="M20 20v-1.6a3.4 3.4 0 0 0-2.6-3.3M16.5 4.7a3.5 3.5 0 0 1 0 6.7" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4.2 4.2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  pin: (
    <>
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </>
  ),
  chevron: <path d="m9 18 6-6-6-6" />,
  check: <path d="m5 12 4 4L19 6" />,
  refresh: (
    <>
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  message: (
    <>
      <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-5.5A7.5 7.5 0 1 1 20 11.5Z" />
      <path d="M8 11h8M8 14h5" />
    </>
  ),
};

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconContent[name]}
    </svg>
  );
}

function formatCoordinate(coordinate: Coordinate) {
  return `${coordinate.latitude.toFixed(5)}, ${coordinate.longitude.toFixed(5)}`;
}

function distanceMeters(first: Coordinate, second: Coordinate) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadiusMeters = 6_371_000;
  const latitudeDelta = radians(second.latitude - first.latitude);
  const longitudeDelta = radians(second.longitude - first.longitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(first.latitude)) *
      Math.cos(radians(second.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  const clampedHaversine = Math.min(1, Math.max(0, haversine));

  return Math.round(
    2 *
      earthRadiusMeters *
      Math.atan2(
        Math.sqrt(clampedHaversine),
        Math.sqrt(1 - clampedHaversine),
      ),
  );
}

function statusClass(status: AssignmentStatus) {
  switch (status) {
    case "Awaiting review":
      return styles.statusReview;
    case "In progress":
      return styles.statusActive;
    case "Recapture requested":
      return styles.statusRecapture;
    case "Approved":
      return styles.statusApproved;
  }
}

function MapArtwork({
  className,
  preserveAspectRatio = "xMidYMid slice",
}: {
  className: string;
  preserveAspectRatio?: string;
}) {
  const gridId = `map-grid-${useId().replace(/:/g, "")}`;

  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 760 340"
      preserveAspectRatio={preserveAspectRatio}
    >
      <defs>
        <pattern
          id={gridId}
          width="68"
          height="68"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 68 0 L 0 0 0 68"
            fill="none"
            stroke="#ffffff"
            strokeOpacity=".36"
            strokeWidth="1"
          />
        </pattern>
      </defs>
      <rect width="760" height="340" fill="#e5ecd9" />
      <path
        d="M0 24 120 0l83 42-29 66-110 9L0 89Zm520 0 118-24 122 39v87l-116 21-55-53-91 8Zm-34 210 86-47 75 29 18 79-111 45-95-33ZM77 213l92-28 66 44-14 74-117 22-62-46Z"
        fill="#d4e4c4"
      />
      <path
        d="M-25 279c132-61 197-31 283-92s166-111 270-75 152 33 260-55"
        fill="none"
        stroke="#b8d9d4"
        strokeWidth="27"
      />
      <path
        d="M-20 174c137 28 199-58 318-33s178 72 272 19 138-65 212-45"
        fill="none"
        stroke="#f8f6e9"
        strokeWidth="15"
      />
      <path
        d="M-20 174c137 28 199-58 318-33s178 72 272 19 138-65 212-45"
        fill="none"
        stroke="#d7cfb1"
        strokeWidth="2"
      />
      <path
        d="M256-20c-10 91 46 132 22 205s-37 122-31 180M553-20c-61 86-27 131 15 185s55 91 48 195"
        fill="none"
        stroke="#faf8ef"
        strokeWidth="11"
      />
      <path
        d="M256-20c-10 91 46 132 22 205s-37 122-31 180M553-20c-61 86-27 131 15 185s55 91 48 195"
        fill="none"
        stroke="#d7cfb1"
        strokeWidth="1.5"
      />
      <rect width="760" height="340" fill={`url(#${gridId})`} />
    </svg>
  );
}

function MapPreview({ assignment }: { assignment: Assignment }) {
  return (
    <div className={styles.mapFrame}>
      <div className={styles.mapCanvas}>
        <MapArtwork className={styles.mapArtwork} />
        <div className={`${styles.mapMarker} ${styles.targetMarker}`} style={{ left: "30%", top: "61%" }}>
          <span>A</span>
        </div>
        {assignment.checkpoints[0].capture ? (
          <div className={`${styles.mapMarker} ${styles.captureMarker}`} style={{ left: "33%", top: "57%" }}>
            <span>1</span>
          </div>
        ) : null}

        <div className={`${styles.mapMarker} ${styles.targetMarker}`} style={{ left: "70%", top: "32%" }}>
          <span>B</span>
        </div>
        {assignment.checkpoints[1].capture ? (
          <div className={`${styles.mapMarker} ${styles.captureMarker}`} style={{ left: "73%", top: "35%" }}>
            <span>2</span>
          </div>
        ) : null}
        <span className={styles.mapAreaLabel}>{assignment.area}</span>
      </div>
      <div className={styles.mapFooter}>
        <div className={styles.mapLegend}>
          <span><i className={styles.legendTarget} /> Assigned target</span>
          <span><i className={styles.legendCapture} /> GPS capture</span>
        </div>
        <span className={styles.mapDisclaimer}>Illustrative preview · map imagery not connected</span>
      </div>
    </div>
  );
}

type NewAssignmentForm = {
  name: string;
  area: string;
  assignee: string;
  dueDate: string;
  dueTime: string;
  details: string;
  latitudeA: string;
  longitudeA: string;
  latitudeB: string;
  longitudeB: string;
};

const supervisorEditableStatuses = [
  "In progress",
  "Awaiting review",
  "Approved",
] as const;
type SupervisorEditableStatus = (typeof supervisorEditableStatuses)[number];

function isSupervisorEditableStatus(
  value: string,
): value is SupervisorEditableStatus {
  return supervisorEditableStatuses.some((status) => status === value);
}

type DemoMapSelection = Coordinate & {
  left: number;
  top: number;
};

const demoMapBounds = {
  north: 37.795,
  south: 37.778,
  west: -122.418,
  east: -122.398,
};

type DemoMessage = {
  id: string;
  assignmentId: string | null;
  recipient: string;
  content: string;
  sentAt: string;
  senderAccountId?: string;
  acknowledgedAt?: string | null;
};

type FieldUserForm = Omit<FieldUser, "id" | "accountId">;
type AttendanceStatus = "worked" | "missed";
type AttendanceDay = {
  date: Date;
  key: string;
  weekday: string;
  label: string;
  dateLabel: string;
  isFuture: boolean;
};

function formatLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function subscribeToLocalDateChanges(onStoreChange: () => void) {
  const interval = window.setInterval(onStoreChange, 60_000);
  return () => window.clearInterval(interval);
}

function getLocalDateSnapshot() {
  return formatLocalDateKey(new Date());
}

function getServerDateSnapshot() {
  return "";
}

function getAttendanceDays(today: Date, weekOffset: number): AttendanceDay[] {
  const start = new Date(today);
  start.setDate(
    today.getDate() - ((today.getDay() + 6) % 7) - weekOffset * 7,
  );
  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return {
      date,
      key: formatLocalDateKey(date),
      weekday: date.toLocaleDateString("en-US", { weekday: "short" }),
      label: date.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      }),
      dateLabel: date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      isFuture: date > today,
    };
  });
}

const apiBaseUrl =
  process.env.NEXT_PUBLIC_ABM_API_URL ?? "http://127.0.0.1:3001";

function toFieldUser(employee: ApiEmployee): FieldUser {
  return {
    id: employee.id,
    name: employee.displayName,
    idNumber: employee.employeeNumber,
    phone: employee.phone,
    email: employee.email,
    district: employee.district,
    accountId: employee.accountId ?? null,
  };
}

function toAssignment(
  assignment: ApiAssignment,
  employees: FieldUser[],
): Assignment {
  const targetA = assignment.targets.find((target) => target.slot === "A");
  const targetB = assignment.targets.find((target) => target.slot === "B");
  if (!targetA || !targetB) {
    throw new Error(`Assignment ${assignment.id} is missing a target.`);
  }

  const employee = employees.find(
    (candidate) => candidate.id === assignment.employeeId,
  );
  const capture = (target: typeof targetA) =>
    target.capture
      ? {
          latitude: target.capture.latitude,
          longitude: target.capture.longitude,
          accuracyMeters: target.capture.accuracyMeters,
        }
      : null;

  return {
    id: assignment.id,
    name: assignment.title,
    area: assignment.area ?? "Unassigned area",
    assignee: employee?.name ?? "Unknown employee",
    due: new Date(assignment.deadlineAt).toLocaleString(),
    details: assignment.instructions,
    status:
      assignment.status === "approved"
        ? "Approved"
        : assignment.status === "awaiting_review"
          ? "Awaiting review"
          : "In progress",
    checkpoints: [
      {
        name: "Target A",
        target: { latitude: targetA.latitude, longitude: targetA.longitude },
        capture: capture(targetA),
      },
      {
        name: "Target B",
        target: { latitude: targetB.latitude, longitude: targetB.longitude },
        capture: capture(targetB),
      },
    ],
  };
}

function toDemoMessage(
  message: ApiMessage,
  employee: FieldUser | undefined,
): DemoMessage {
  return {
    id: message.id,
    assignmentId: message.assignmentId,
    recipient: employee?.name ?? "Field employee",
    content: message.body,
    sentAt: new Date(message.sentAt).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    }),
    senderAccountId: message.senderAccountId,
    acknowledgedAt: message.acknowledgedAt,
  };
}

const messageTemplates = [
  {
    label: "Request a check-in",
    content: "Hi {name}, please share a quick status update when you can.",
  },
  {
    label: "Confirm site access",
    content:
      "Hi {name}, please let me know if you can access both target locations or need help with the route.",
  },
  {
    label: "Assignment reminder",
    content:
      "Hi {name}, a reminder about your assigned field check. Please send an update if your timing changes.",
  },
];

const initialForm: NewAssignmentForm = {
  name: "",
  area: "",
  assignee: demoFieldUsers[0].name,
  dueDate: "",
  dueTime: "",
  details: "",
  latitudeA: "",
  longitudeA: "",
  latitudeB: "",
  longitudeB: "",
};

const emptyUserForm: FieldUserForm = {
  name: "",
  idNumber: "",
  phone: "",
  email: "",
  district: "",
};

export default function Home() {
  const [assignments, setAssignments] = useState(demoAssignments);
  const [fieldUsers, setFieldUsers] = useState(demoFieldUsers);
  const [apiTokenDraft, setApiTokenDraft] = useState("");
  const [apiAccessToken, setApiAccessToken] = useState("");
  const [apiConnected, setApiConnected] = useState(false);
  const [apiConnecting, setApiConnecting] = useState(false);
  const [showApiConnect, setShowApiConnect] = useState(false);
  const [apiError, setApiError] = useState("");
  const [selectedId, setSelectedId] = useState(demoAssignments[0].id);
  const [filter, setFilter] = useState<"All" | "Needs review" | "Active">("All");
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [formError, setFormError] = useState("");
  const [mapPickerTarget, setMapPickerTarget] = useState<"A" | "B" | null>(
    null,
  );
  const [mapSelection, setMapSelection] = useState<DemoMapSelection | null>(
    null,
  );
  const [toast, setToast] = useState("");
  const [nextNumber, setNextNumber] = useState(2060);
  const [nextDemoEmployeeId, setNextDemoEmployeeId] = useState(1005);
  const [showSupervisorCapture, setShowSupervisorCapture] = useState(false);
  const [returnToCreateAfterCapture, setReturnToCreateAfterCapture] =
    useState(false);
  const [supervisorCaptures, setSupervisorCaptures] = useState<
    [SupervisorCapturedPoint | null, SupervisorCapturedPoint | null]
  >([null, null]);
  const [messages, setMessages] = useState<DemoMessage[]>([]);
  const [showMessageComposer, setShowMessageComposer] = useState(false);
  const [messageRecipient, setMessageRecipient] = useState(demoFieldUsers[0].name);
  const [messageAssignmentId, setMessageAssignmentId] = useState<string | null>(
    null,
  );
  const [messageDraft, setMessageDraft] = useState("");
  const [showUserForm, setShowUserForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userForm, setUserForm] = useState<FieldUserForm>(emptyUserForm);
  const [userFormError, setUserFormError] = useState("");
  const [userToDelete, setUserToDelete] = useState<FieldUser | null>(null);
  const [deleteReplacementId, setDeleteReplacementId] = useState("");
  const [attendanceRecords, setAttendanceRecords] = useState<
    Record<string, AttendanceStatus | "pending">
  >({});
  const [attendanceWeekOffset, setAttendanceWeekOffset] = useState(0);
  const todayKey = useSyncExternalStore(
    subscribeToLocalDateChanges,
    getLocalDateSnapshot,
    getServerDateSnapshot,
  );
  const today = todayKey ? new Date(`${todayKey}T00:00:00`) : null;
  const attendanceDays = today
    ? getAttendanceDays(today, attendanceWeekOffset)
    : [];

  const attendanceWeekRange =
    attendanceDays.length === 5
      ? `${attendanceDays[0].dateLabel} – ${attendanceDays[4].dateLabel}`
      : "Loading weekdays";

  const selected = assignments.find((assignment) => assignment.id === selectedId);
  const selectedAssigneeIsActive = selected
    ? fieldUsers.some((user) => user.name === selected.assignee)
    : false;
  const messageTarget = selectedAssigneeIsActive
    ? selected?.assignee
    : fieldUsers[0]?.name;
  const selectedMessages = selected
    ? messages.filter(
        (message) => message.assignmentId === selected.id,
      )
    : [];
  const userAssignmentsToReassign = userToDelete
    ? assignments.filter(
        (assignment) =>
          assignment.assignee === userToDelete.name &&
          (assignment.status === "In progress" ||
            assignment.status === "Recapture requested"),
      )
    : [];
  const hasBothCaptures =
    selected?.checkpoints.every((checkpoint) => checkpoint.capture !== null) ??
    false;
  const visibleAssignments = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return assignments.filter((assignment) => {
      const matchesFilter =
        filter === "All" ||
        (filter === "Needs review" &&
          (assignment.status === "Awaiting review" ||
            assignment.status === "Recapture requested")) ||
        (filter === "Active" && assignment.status === "In progress");
      const matchesQuery =
        normalizedQuery.length === 0 ||
        `${assignment.id} ${assignment.name} ${assignment.assignee} ${assignment.area}`
          .toLowerCase()
          .includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [assignments, filter, query]);

  const awaitingReview = assignments.filter(
    (assignment) => assignment.status === "Awaiting review",
  ).length;
  const activeAssignments = assignments.filter(
    (assignment) =>
      assignment.status === "In progress" ||
      assignment.status === "Recapture requested",
  ).length;
  const completedAssignments = assignments.filter(
    (assignment) => assignment.status === "Approved",
  ).length;

  async function loadApiWorkspace(token: string) {
    const client = new AbmApiClient(apiBaseUrl, token);
    const [apiEmployees, apiAssignments] = await Promise.all([
      client.getEmployees(),
      client.getAssignments(),
    ]);
    const employees = apiEmployees.map(toFieldUser);
    const mappedAssignments = apiAssignments.map((assignment) =>
      toAssignment(assignment, employees),
    );
    return { client, employees, assignments: mappedAssignments };
  }

  function applyApiWorkspace(data: {
    employees: FieldUser[];
    assignments: Assignment[];
  }) {
    setFieldUsers(data.employees);
    setAssignments(data.assignments);
    setSelectedId((current) =>
      data.assignments.some((assignment) => assignment.id === current)
        ? current
        : (data.assignments[0]?.id ?? ""),
    );
    setForm((current) => ({
      ...current,
      assignee: data.employees.some((employee) => employee.name === current.assignee)
        ? current.assignee
        : (data.employees[0]?.name ?? ""),
    }));
    setMessageRecipient((current) =>
      data.employees.some((employee) => employee.name === current)
        ? current
        : (data.employees[0]?.name ?? ""),
    );
  }

  async function connectApi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = apiTokenDraft.trim();
    setApiConnecting(true);
    setApiError("");
    try {
      const data = await loadApiWorkspace(token);
      applyApiWorkspace(data);
      setApiAccessToken(token);
      setApiConnected(true);
      setShowApiConnect(false);
      setApiTokenDraft("");
      showMessage("Connected to ABM. Changes now sync with the API.");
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

  async function refreshApiWorkspace() {
    if (!apiAccessToken) return;
    setApiError("");
    try {
      const data = await loadApiWorkspace(apiAccessToken);
      applyApiWorkspace(data);
      showMessage("Workspace refreshed from the API.");
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : "Could not refresh data from the ABM API.",
      );
      if (error instanceof ApiRequestError && error.status === 401) {
        setApiConnected(false);
        setApiAccessToken("");
      }
    }
  }

  function disconnectApi() {
    setApiConnected(false);
    setApiAccessToken("");
    setApiError("");
    setAssignments(demoAssignments);
    setFieldUsers(demoFieldUsers);
    setSelectedId(demoAssignments[0]?.id ?? "");
    setAttendanceRecords({});
    setMessages([]);
    showMessage("Disconnected. The screen is back in demo mode.");
  }

  useEffect(() => {
    if (!apiConnected || !apiAccessToken || attendanceDays.length !== 5) return;
    let active = true;
    const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
    Promise.all(attendanceDays.map((day) => client.getAttendance(day.key)))
      .then((groups) => {
        if (!active) return;
        const next: Record<string, AttendanceStatus | "pending"> = {};
        groups.flat().forEach((record) => {
          next[`${record.employeeId}:${record.workDate}`] =
            record.status === "unmarked" ? "pending" : record.status;
        });
        setAttendanceRecords(next);
      })
      .catch((error: unknown) => {
        if (active) {
          setApiError(
            error instanceof Error
              ? error.message
              : "Could not load attendance from the API.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [apiConnected, apiAccessToken, attendanceWeekOffset, todayKey]);

  useEffect(() => {
    if (!apiConnected || !apiAccessToken || !selected) return;
    let active = true;
    const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
    const employee = fieldUsers.find((user) => user.name === selected.assignee);
    client
      .getMessages(selected.id)
      .then((apiMessages) => {
        if (active) {
          setMessages(apiMessages.map((message) => toDemoMessage(message, employee)));
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setApiError(
            error instanceof Error
              ? error.message
              : "Could not load the assignment conversation.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [apiConnected, apiAccessToken, selectedId, fieldUsers]);

  function openAddUserForm() {
    setEditingUserId(null);
    setUserForm(emptyUserForm);
    setUserFormError("");
    setShowUserForm(true);
  }

  function openEditUserForm(user: FieldUser) {
    setEditingUserId(user.id);
    setUserForm({
      name: user.name,
      idNumber: user.idNumber,
      phone: user.phone,
      email: user.email,
      district: user.district,
    });
    setUserFormError("");
    setShowUserForm(true);
  }

  function updateUserForm(field: keyof FieldUserForm, value: string) {
    setUserForm((current) => ({ ...current, [field]: value }));
    setUserFormError("");
  }

  async function saveFieldUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = userForm.name.trim();
    const idNumber = userForm.idNumber.trim();
    const phone = userForm.phone.trim();
    const email = userForm.email.trim().toLowerCase();
    const district = userForm.district.trim() || "Unassigned area";

    if (!name || !idNumber || !phone || !email) {
      setUserFormError("Name, ID number, phone number, and email are required.");
      return;
    }

    const duplicate = fieldUsers.find(
      (user) =>
        user.id !== editingUserId &&
        (user.idNumber.toLowerCase() === idNumber.toLowerCase() ||
          user.email.toLowerCase() === email ||
          user.name.toLowerCase() === name.toLowerCase()),
    );
    if (duplicate) {
      setUserFormError(
        "A field employee with this name, ID number, or email is already on the roster.",
      );
      return;
    }

    const existing = fieldUsers.find((user) => user.id === editingUserId);
    if (apiConnected && apiAccessToken) {
      const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
      try {
        const input = {
          displayName: name,
          employeeNumber: idNumber,
          phone,
          email,
          district,
        };
        if (existing) {
          await client.updateEmployee(existing.id, input);
        } else {
          await client.createEmployee(input);
        }
        const data = await loadApiWorkspace(apiAccessToken);
        applyApiWorkspace(data);
        setShowUserForm(false);
        setEditingUserId(null);
        setUserForm(emptyUserForm);
        showMessage(
          existing
            ? `${name}'s profile was updated and synced.`
            : `${name} was added to the field team.`,
        );
      } catch (error) {
        setUserFormError(
          error instanceof Error
            ? error.message
            : "Could not save the employee profile.",
        );
      }
      return;
    }

    const updatedUser: FieldUser = {
      id: existing?.id ?? `field-user-${nextDemoEmployeeId}`,
      name,
      idNumber,
      phone,
      email,
      district,
    };

    if (existing) {
      setFieldUsers((current) =>
        current.map((user) =>
          user.id === existing.id ? updatedUser : user,
        ),
      );
      if (existing.name !== name) {
        setAssignments((current) =>
          current.map((assignment) =>
            assignment.assignee === existing.name
              ? { ...assignment, assignee: name }
              : assignment,
          ),
        );
        setMessages((current) =>
          current.map((message) =>
            message.recipient === existing.name
              ? { ...message, recipient: name }
              : message,
          ),
        );
        setMessageRecipient((current) =>
          current === existing.name ? name : current,
        );
        setForm((current) =>
          current.assignee === existing.name
            ? { ...current, assignee: name }
            : current,
        );
      }
    } else {
      setNextDemoEmployeeId((current) => current + 1);
      setFieldUsers((current) => [...current, updatedUser]);
      setForm((current) =>
        current.assignee ? current : { ...current, assignee: name },
      );
      setMessageRecipient((current) => current || name);
    }

    setShowUserForm(false);
    setEditingUserId(null);
    setUserForm(emptyUserForm);
    showMessage(
      existing
        ? `${name}'s field employee details were updated in this demo.`
        : `${name} was added to the local field team demo.`,
    );
  }

  function requestDeleteUser(user: FieldUser) {
    const replacement = fieldUsers.find((candidate) => candidate.id !== user.id);
    setUserToDelete(user);
    setDeleteReplacementId(replacement?.id ?? "");
  }

  async function updateAttendanceStatus(
    userId: string,
    date: string,
    status: AttendanceStatus | "pending",
  ) {
    if (apiConnected && apiAccessToken) {
      try {
        const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
        await client.markAttendance(
          userId,
          date,
          status === "pending" ? "unmarked" : status,
        );
        setAttendanceRecords((current) => ({
          ...current,
          [`${userId}:${date}`]: status,
        }));
      } catch (error) {
        setApiError(
          error instanceof Error
            ? error.message
            : "Could not save the attendance mark.",
        );
      }
      return;
    }

    const recordKey = `${userId}:${date}`;
    setAttendanceRecords((current) => {
      const next = { ...current };
      if (status === "pending") {
        delete next[recordKey];
      } else {
        next[recordKey] = status;
      }
      return next;
    });
  }

  async function confirmDeleteUser() {
    if (!userToDelete) return;

    if (apiConnected && apiAccessToken) {
      try {
        const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
        await client.deleteEmployee(userToDelete.id);
        const data = await loadApiWorkspace(apiAccessToken);
        applyApiWorkspace(data);
        setUserToDelete(null);
        showMessage(
          `${userToDelete.name} was removed. The API applied its linked-data deletion rules.`,
        );
      } catch (error) {
        setApiError(
          error instanceof Error
            ? error.message
            : "Could not remove the employee.",
        );
      }
      return;
    }

    const remainingUsers = fieldUsers.filter(
      (user) => user.id !== userToDelete.id,
    );
    const replacement =
      remainingUsers.find((user) => user.id === deleteReplacementId) ??
      remainingUsers[0];
    setFieldUsers(remainingUsers);
    setAssignments((current) =>
      current.map((assignment) =>
        assignment.assignee === userToDelete.name &&
        (assignment.status === "In progress" ||
          assignment.status === "Recapture requested")
          ? { ...assignment, assignee: replacement?.name ?? "Unassigned" }
          : assignment,
      ),
    );
    setForm((current) =>
      current.assignee === userToDelete.name
        ? { ...current, assignee: replacement?.name ?? "" }
        : current,
    );
    setMessageRecipient((current) =>
      current === userToDelete.name ? replacement?.name ?? "" : current,
    );
    const removalMessage = userAssignmentsToReassign.length
      ? replacement
        ? `${userToDelete.name} was removed; ${userAssignmentsToReassign.length} active assignment(s) were reassigned to ${replacement.name}.`
        : `${userToDelete.name} was removed; ${userAssignmentsToReassign.length} active assignment(s) are now unassigned.`
      : `${userToDelete.name} was removed; completed and review history remains.`;
    setUserToDelete(null);
    showMessage(removalMessage);
  }

  function showMessage(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }

  async function setStatus(
    id: string,
    status: AssignmentStatus,
    message: string,
  ) {
    const assignment = assignments.find((item) => item.id === id);
    if (apiConnected && apiAccessToken) {
      try {
        const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
        if (status === "Recapture requested") {
          const remoteAssignment = await client.getAssignment(id);
          const target = remoteAssignment.targets.find(
            (candidate) => candidate.capture !== null,
          );
          if (!target) {
            throw new Error("Capture a target before requesting a recapture.");
          }
          await client.createReview(
            id,
            target.id,
            "recapture_requested",
            "Please recapture this target.",
          );
          await client.updateAssignmentStatus(id, "in_progress");
          const employee = fieldUsers.find(
            (candidate) => candidate.id === remoteAssignment.employeeId,
          );
          if (employee?.accountId) {
            await client.sendMessage(
              id,
              employee.accountId,
              "Please revisit the assigned point and capture it again. Contact your supervisor if you need help.",
            );
            setMessages(
              (await client.getMessages(id)).map((item) =>
                toDemoMessage(item, employee),
              ),
            );
          }
          showMessage(
            employee?.accountId
              ? "Recapture request saved and sent to the field employee."
              : "Recapture request saved. The employee does not have an active account to receive a message.",
          );
        } else {
          await client.updateAssignmentStatus(
            id,
            status === "Approved"
              ? "approved"
              : status === "Awaiting review"
                ? "awaiting_review"
                : "in_progress",
          );
          showMessage(`Assignment status changed to ${status} and synced.`);
        }
        const data = await loadApiWorkspace(apiAccessToken);
        applyApiWorkspace(data);
      } catch (error) {
        setApiError(
          error instanceof Error
            ? error.message
            : "Could not update the assignment.",
        );
      }
      return;
    }

    setAssignments((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status } : item,
      ),
    );
    if (
      assignment &&
      fieldUsers.some((user) => user.name === assignment.assignee) &&
      (status === "Recapture requested" || status === "Approved")
    ) {
      setMessages((current) => [
        ...current,
        {
          id: `${Date.now()}-${current.length}`,
          assignmentId: assignment.id,
          recipient: assignment.assignee,
          content:
            status === "Recapture requested"
              ? "Please revisit the assigned point and capture it again. Contact me if you need help with the location."
              : "Your field check has been approved. Thank you for completing the assignment.",
          sentAt: new Date().toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          }),
        },
      ]);
      showMessage(
        `${message} A notice was added to the local thread; it was not delivered.`,
      );
      return;
    }
    showMessage(message);
  }

  function updateAssignmentStatus(id: string, status: SupervisorEditableStatus) {
    void setStatus(id, status, `Assignment status changed to ${status}.`);
  }

  function selectAssignment(id: string) {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 1020px)").matches) {
      window.requestAnimationFrame(() => {
        document.getElementById("assignment-details")?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
          block: "start",
        });
      });
    }
  }

  function openMessageComposer(recipient: string, assignmentId?: string) {
    if (!fieldUsers.some((user) => user.name === recipient)) return;
    const recipientAssignment = assignments.find(
      (assignment) => assignment.assignee === recipient,
    );
    setMessageRecipient(recipient);
    setMessageAssignmentId(assignmentId ?? recipientAssignment?.id ?? null);
    setMessageDraft("");
    setShowMessageComposer(true);
  }

  function applyMessageTemplate(content: string) {
    setMessageDraft(content.replaceAll("{name}", messageRecipient.split(" ")[0]));
  }

  async function sendDemoMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = messageDraft.trim();
    if (!content) return;

    if (apiConnected && apiAccessToken) {
      const employee = fieldUsers.find(
        (user) => user.name === messageRecipient,
      );
      if (!messageAssignmentId || !employee?.accountId) {
        setApiError(
          "This employee needs an active account and assignment before messaging is available.",
        );
        return;
      }
      try {
        const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
        await client.sendMessage(
          messageAssignmentId,
          employee.accountId,
          content,
        );
        setMessages(
          (await client.getMessages(messageAssignmentId)).map((item) =>
            toDemoMessage(item, employee),
          ),
        );
        setShowMessageComposer(false);
        setMessageDraft("");
        setApiError("");
        showMessage(`Message sent to ${messageRecipient}.`);
      } catch (error) {
        setApiError(
          error instanceof Error
            ? error.message
            : "Could not send the assignment message.",
        );
      }
      return;
    }

    setMessages((current) => [
      ...current,
      {
        id: `${Date.now()}-${messages.length}`,
        assignmentId: messageAssignmentId,
        recipient: messageRecipient,
        content,
        sentAt: new Date().toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        }),
      },
    ]);
    setShowMessageComposer(false);
    setMessageDraft("");
    showMessage(
      `Message saved locally for ${messageRecipient}; delivery is not connected.`,
    );
  }

  function openSupervisorCapture() {
    setReturnToCreateAfterCapture(false);
    setShowCreate(false);
    setShowSupervisorCapture(true);
  }

  function openCaptureFromCreate() {
    setReturnToCreateAfterCapture(true);
    setShowCreate(false);
    setShowSupervisorCapture(true);
  }

  function leaveSupervisorCapture() {
    setShowSupervisorCapture(false);
    if (returnToCreateAfterCapture) {
      setShowCreate(true);
      setReturnToCreateAfterCapture(false);
    }
  }

  function useSupervisorCoordinates(
    captures: [SupervisorCapturedPoint, SupervisorCapturedPoint],
  ) {
    const [targetA, targetB] = captures;
    setForm((current) => ({
      ...current,
      latitudeA: String(targetA.latitude),
      longitudeA: String(targetA.longitude),
      latitudeB: String(targetB.latitude),
      longitudeB: String(targetB.longitude),
    }));
    setSupervisorCaptures([null, null]);
    setFormError("");
    setReturnToCreateAfterCapture(false);
    setShowSupervisorCapture(false);
    setShowCreate(true);
  }

  async function createAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const latitudeA = Number(form.latitudeA);
    const longitudeA = Number(form.longitudeA);
    const latitudeB = Number(form.latitudeB);
    const longitudeB = Number(form.longitudeB);
    const coordinates = [latitudeA, longitudeA, latitudeB, longitudeB];

    if (
      coordinates.some((coordinate) => !Number.isFinite(coordinate)) ||
      Math.abs(latitudeA) > 90 ||
      Math.abs(latitudeB) > 90 ||
      Math.abs(longitudeA) > 180 ||
      Math.abs(longitudeB) > 180
    ) {
      setFormError("Enter valid latitude and longitude values for both targets.");
      return;
    }
    if (!fieldUsers.some((user) => user.name === form.assignee)) {
      setFormError("Add a field employee before creating an assignment.");
      return;
    }

    const dueDateTime = new Date(`${form.dueDate}T${form.dueTime}`);
    if (Number.isNaN(dueDateTime.getTime())) {
      setFormError("Choose a valid assignment date and time.");
      return;
    }

    if (apiConnected && apiAccessToken) {
      const employee = fieldUsers.find((user) => user.name === form.assignee);
      if (!employee) {
        setFormError("Choose an employee from the connected API roster.");
        return;
      }
      try {
        const client = new AbmApiClient(apiBaseUrl, apiAccessToken);
        const created = await client.createAssignment({
          employeeId: employee.id,
          title: form.name.trim(),
          area: form.area.trim() || undefined,
          instructions:
            form.details.trim() || "Complete both assigned target captures.",
          scheduledAt: dueDateTime.toISOString(),
          deadlineAt: dueDateTime.toISOString(),
          targets: [
            { slot: "A", latitude: latitudeA, longitude: longitudeA },
            { slot: "B", latitude: latitudeB, longitude: longitudeB },
          ],
        });
        const data = await loadApiWorkspace(apiAccessToken);
        applyApiWorkspace(data);
        setSelectedId(created.id);
        setShowCreate(false);
        setForm({
          ...initialForm,
          assignee: employee.name,
        });
        setFormError("");
        showMessage("Assignment created and synced with the field app.");
      } catch (error) {
        setFormError(
          error instanceof Error
            ? error.message
            : "Could not create the assignment.",
        );
      }
      return;
    }

    const id = `ABM-${nextNumber}`;
    const newAssignment: Assignment = {
      id,
      name: form.name.trim(),
      area: form.area.trim(),
      assignee: form.assignee,
      due: dueDateTime.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
      details: form.details.trim(),
      status: "In progress",
      checkpoints: [
        {
          name: "Target A",
          target: { latitude: latitudeA, longitude: longitudeA },
          capture: null,
        },
        {
          name: "Target B",
          target: { latitude: latitudeB, longitude: longitudeB },
          capture: null,
        },
      ],
    };

    setAssignments((current) => [newAssignment, ...current]);
    setSelectedId(id);
    setNextNumber((current) => current + 1);
    setFilter("All");
    setQuery("");
    setForm({
      ...initialForm,
      assignee: fieldUsers[0]?.name ?? "",
    });
    setFormError("");
    setShowCreate(false);
    showMessage("Assignment added to this demo session.");
  }

  function updateForm(field: keyof NewAssignmentForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setFormError("");
  }

  function openMapPicker(target: "A" | "B") {
    setMapPickerTarget(target);
    setMapSelection(null);
  }

  function openCreateDialog() {
    setMapPickerTarget(null);
    setMapSelection(null);
    setShowCreate(true);
  }

  function closeCreateDialog() {
    setMapPickerTarget(null);
    setMapSelection(null);
    setShowCreate(false);
  }

  function placeDemoMapPin(event: MouseEvent<HTMLButtonElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const left =
      event.detail === 0
        ? 50
        : Math.min(
            100,
            Math.max(0, ((event.clientX - bounds.left) / bounds.width) * 100),
          );
    const top =
      event.detail === 0
        ? 50
        : Math.min(
            100,
            Math.max(0, ((event.clientY - bounds.top) / bounds.height) * 100),
          );

    setMapSelection({
      latitude: Number(
        (
          demoMapBounds.north -
          (top / 100) * (demoMapBounds.north - demoMapBounds.south)
        ).toFixed(5),
      ),
      longitude: Number(
        (
          demoMapBounds.west +
          (left / 100) * (demoMapBounds.east - demoMapBounds.west)
        ).toFixed(5),
      ),
      left,
      top,
    });
  }

  function useDemoMapSelection() {
    if (!mapPickerTarget || !mapSelection) return;

    const latitude = mapSelection.latitude.toFixed(5);
    const longitude = mapSelection.longitude.toFixed(5);
    setForm((current) =>
      mapPickerTarget === "A"
        ? { ...current, latitudeA: latitude, longitudeA: longitude }
        : { ...current, latitudeB: latitude, longitudeB: longitude },
    );
    setFormError("");
    setMapPickerTarget(null);
    setMapSelection(null);
  }

  return (
    <div className={styles.appShell} id="overview">
      <aside className={styles.sidebar}>
        <a className={styles.brand} href="#overview" aria-label="ABM home">
          <span className={styles.brandMark}>A</span>
          <span>
            <strong>abm</strong>
            <small>FIELD OPERATIONS</small>
          </span>
        </a>

        <div className={styles.workspaceLabel}>WORKSPACE</div>
        <nav className={styles.nav} aria-label="Main navigation">
          <a
            className={`${styles.navLink} ${!showSupervisorCapture ? styles.navLinkActive : ""}`}
            href="#overview"
            aria-current={!showSupervisorCapture ? "page" : undefined}
            onClick={() => setShowSupervisorCapture(false)}
          >
            <Icon name="dashboard" />
            <span>Overview</span>
          </a>
          <a className={styles.navLink} href="#review-queue" onClick={() => setShowSupervisorCapture(false)}>
            <Icon name="assignments" />
            <span>Assignments</span>
            <span className={styles.navCount}>{awaitingReview}</span>
          </a>
          <button
            className={`${styles.navLink} ${styles.navButton} ${showSupervisorCapture ? styles.navLinkActive : ""}`}
            type="button"
            aria-current={showSupervisorCapture ? "page" : undefined}
            onClick={openSupervisorCapture}
          >
            <Icon name="pin" />
            <span>Supervisor GPS</span>
          </button>
          <a className={styles.navLink} href="#field-team" onClick={() => setShowSupervisorCapture(false)}>
            <Icon name="team" />
            <span>Field team</span>
          </a>
        </nav>

        <div className={styles.sidebarBottom}>
          <div className={styles.helpCard}>
            <span className={styles.helpIcon}>?</span>
            <div>
              <strong>Need a hand?</strong>
              <span>Help center</span>
            </div>
            <Icon name="chevron" size={15} />
          </div>
          <div className={styles.profile}>
            <div className={styles.avatar}>AM</div>
            <div className={styles.profileText}>
              <strong>Alex Morgan</strong>
              <span>Supervisor</span>
            </div>
            <button
              className={styles.moreButton}
              onClick={() => showMessage("Profile options are not connected in this demo.")}
              type="button"
              aria-label="Profile options"
            >
              ···
            </button>
          </div>
        </div>
      </aside>

      <main className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.breadcrumb}>
            <span>Workspace</span>
            <Icon name="chevron" size={14} />
            <strong>{showSupervisorCapture ? "Supervisor GPS" : "Overview"}</strong>
          </div>
          <div className={styles.topbarActions}>
            {!showSupervisorCapture ? (
              <label className={styles.topSearch}>
                <Icon name="search" size={17} />
                <input
                  aria-label="Search assignments"
                  placeholder="Search assignments"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            ) : null}
            <button
              className={styles.notificationButton}
              onClick={() =>
                messageTarget &&
                openMessageComposer(
                  messageTarget,
                  selected?.assignee === messageTarget ? selected?.id : undefined,
                )
              }
              disabled={!messageTarget}
              type="button"
              aria-label={messageTarget ? `Message ${messageTarget}` : "No field users to message"}
              title={messageTarget ? `Message ${messageTarget}` : "Add a field employee to send a message"}
            >
              <Icon name="message" />
            </button>
          </div>
        </header>

        {showSupervisorCapture ? (
          <SupervisorCapture
            captures={supervisorCaptures}
            onChange={setSupervisorCaptures}
            onBack={leaveSupervisorCapture}
            onUseCoordinates={useSupervisorCoordinates}
          />
        ) : (
        <div className={styles.content}>
          <section className={styles.apiSyncCard} aria-label="API synchronization">
            <div className={styles.apiSyncCopy}>
              <div className={styles.apiSyncHeading}>
                <span
                  className={`${styles.apiSyncDot} ${apiConnected ? styles.apiSyncDotConnected : ""}`}
                />
                <strong>{apiConnected ? "API connected" : "Demo mode"}</strong>
                <span className={styles.apiSyncUrl}>{apiBaseUrl}</span>
              </div>
              <p>
                {apiConnected
                  ? "Employee, assignment, attendance, and message changes sync to the API."
                  : "Demo data stays in this browser. Connect with an identity-provider access token to sync."}
              </p>
            </div>
            <div className={styles.apiSyncActions}>
              {apiConnected ? (
                <>
                  <button
                    className={styles.apiSyncButton}
                    onClick={() => void refreshApiWorkspace()}
                    type="button"
                  >
                    Sync now
                  </button>
                  <button
                    className={styles.apiSyncLink}
                    onClick={disconnectApi}
                    type="button"
                  >
                    Disconnect
                  </button>
                </>
              ) : (
                <button
                  className={styles.apiSyncButton}
                  onClick={() => {
                    setApiError("");
                    setShowApiConnect((current) => !current);
                  }}
                  type="button"
                >
                  {showApiConnect ? "Cancel" : "Connect API"}
                </button>
              )}
            </div>
            {showApiConnect && !apiConnected ? (
              <form className={styles.apiConnectForm} onSubmit={connectApi}>
                <label>
                  OIDC access token
                  <input
                    autoComplete="off"
                    onChange={(event) => setApiTokenDraft(event.target.value)}
                    placeholder="Paste a valid bearer access token"
                    required
                    type="password"
                    value={apiTokenDraft}
                  />
                </label>
                <button
                  className={styles.apiSyncButton}
                  disabled={apiConnecting}
                  type="submit"
                >
                  {apiConnecting ? "Connecting…" : "Connect"}
                </button>
                <small>
                  The token stays in page memory and is cleared when you
                  disconnect or reload. Sign-in remains provider-neutral.
                </small>
              </form>
            ) : null}
            {apiError ? (
              <p className={styles.apiSyncError} role="alert">
                {apiError}
              </p>
            ) : null}
          </section>

          <section className={styles.pageHeading}>
            <div>
              <div className={styles.dateLabel}>FIELD OPERATIONS · DAILY VIEW</div>
              <h1>Field operations</h1>
              <p>Assignments, GPS captures, and supervisor reviews in one place.</p>
            </div>
            <button
              className={styles.primaryButton}
              type="button"
              aria-haspopup="dialog"
              aria-controls="new-assignment-dialog"
              onClick={openCreateDialog}
            >
              <Icon name="plus" size={17} />
              New assignment
            </button>
          </section>

          <section className={styles.statGrid} aria-label="Assignment summary">
            <article className={styles.statCard}>
              <div className={styles.statTop}>
                <span>Awaiting review</span>
                <span className={`${styles.statIcon} ${styles.statIconAmber}`}>
                  <Icon name="assignments" size={17} />
                </span>
              </div>
              <div className={styles.statValue}>{awaitingReview}</div>
              <div className={styles.statFoot}><span className={styles.dotAmber} /> Needs your attention</div>
            </article>
            <article className={styles.statCard}>
              <div className={styles.statTop}>
                <span>Active in field</span>
                <span className={`${styles.statIcon} ${styles.statIconBlue}`}>
                  <Icon name="pin" size={17} />
                </span>
              </div>
              <div className={styles.statValue}>{activeAssignments}</div>
              <div className={styles.statFoot}><span className={styles.dotBlue} /> Currently assigned</div>
            </article>
            <article className={styles.statCard}>
              <div className={styles.statTop}>
                <span>Approved</span>
                <span className={`${styles.statIcon} ${styles.statIconGreen}`}>
                  <Icon name="check" size={17} />
                </span>
              </div>
              <div className={styles.statValue}>{completedAssignments}</div>
              <div className={styles.statFoot}><span className={styles.dotGreen} /> Approved in demo data</div>
            </article>
            <article className={`${styles.statCard} ${styles.statCardAccent}`}>
              <div className={styles.statTop}>
                <span>Field users</span>
                <span className={styles.statIcon}><Icon name="team" size={17} /></span>
              </div>
              <div className={styles.statValue}>{fieldUsers.length}</div>
              <div className={styles.statFoot}>Active field employees</div>
            </article>
          </section>

          <div className={styles.sectionHeading} id="review-queue">
            <div>
              <h2>Assignment queue</h2>
              <p>Select an assignment to review its target and captured coordinates.</p>
            </div>
          </div>

          <div className={styles.dashboardGrid}>
            <section className={styles.queueCard} aria-label="Assignment list">
              <div className={styles.queueHeader}>
                <div className={styles.segmentedControl} role="group" aria-label="Filter assignments">
                  {(["All", "Needs review", "Active"] as const).map((value) => (
                    <button
                      className={filter === value ? styles.segmentActive : styles.segmentButton}
                      key={value}
                      onClick={() => setFilter(value)}
                      type="button"
                    >
                      {value}
                    </button>
                  ))}
                </div>
                <span className={styles.resultCount}>{visibleAssignments.length} assignments</span>
              </div>
              <div className={styles.assignmentList}>
                {visibleAssignments.length === 0 ? (
                  <div className={styles.emptyState}>
                    <span className={styles.emptyIcon}><Icon name="search" size={20} /></span>
                    <strong>No assignments found</strong>
                    <span>Try another search or filter.</span>
                  </div>
                ) : (
                  visibleAssignments.map((assignment) => (
                    <button
                      aria-label={`View ${assignment.name}, ${assignment.status}, assigned to ${assignment.assignee}`}
                      aria-pressed={selectedId === assignment.id}
                      className={`${styles.assignmentRow} ${selectedId === assignment.id ? styles.assignmentSelected : ""}`}
                      key={assignment.id}
                      onClick={() => selectAssignment(assignment.id)}
                      type="button"
                    >
                      <span className={styles.assignmentPin}><Icon name="pin" size={18} /></span>
                      <span className={styles.assignmentInfo}>
                        <span className={styles.assignmentRowTop}>
                          <strong>{assignment.name}</strong>
                          <span className={`${styles.statusBadge} ${statusClass(assignment.status)}`}>
                            <i />{assignment.status}
                          </span>
                        </span>
                        <span className={styles.assignmentMeta}>
                          <span>{assignment.id}</span><b>·</b><span>{assignment.assignee}</span>
                        </span>
                      </span>
                      <Icon name="chevron" size={16} />
                    </button>
                  ))
                )}
              </div>
              <div className={styles.queueFooter}>
                <span>
                  {apiConnected
                    ? "Assignment data is synced with the ABM API."
                    : "Demo assignments are stored only in this browser session."}
                </span>
              </div>
            </section>

            {selected ? (
              <section
                className={styles.detailCard}
                id="assignment-details"
                aria-label={`Details for ${selected.name}`}
              >
                <div className={styles.detailHeader}>
                  <div>
                    <div className={styles.detailId}>{selected.id}<span>·</span>{selected.area}</div>
                    <h2>{selected.name}</h2>
                    <div className={styles.detailAssignee}>
                      <span className={styles.miniAvatar}>{selected.assignee.split(" ").map((part) => part[0]).join("")}</span>
                      <span>
                        Assigned to{" "}
                        <strong>
                          {selected.assignee === "Unassigned"
                            ? "No field employee"
                            : selected.assignee}
                        </strong>
                      </span>
                      <span className={styles.metaDivider}>·</span>
                      <Icon name="calendar" size={14} />
                      <span>{selected.due}</span>
                    </div>
                    {selected.details ? (
                      <p className={styles.assignmentDetails}>{selected.details}</p>
                    ) : null}
                  </div>
                  <label
                    className={`${styles.assignmentStatusControl} ${statusClass(selected.status)}`}
                  >
                    <span>Status</span>
                    <select
                      aria-label={`Assignment status for ${selected.name}`}
                      className={styles.assignmentStatusSelect}
                      onChange={(event) => {
                        const status = event.target.value;
                        if (isSupervisorEditableStatus(status)) {
                          updateAssignmentStatus(selected.id, status);
                        }
                      }}
                      value={selected.status}
                    >
                      {supervisorEditableStatuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                      {selected.status === "Recapture requested" ? (
                        <option disabled value="Recapture requested">
                          Recapture requested
                        </option>
                      ) : null}
                    </select>
                  </label>
                </div>

                <MapPreview assignment={selected} />

                <div className={styles.checkpointHeading}>
                  <div>
                    <h3>Coordinate review</h3>
                    <p>Compare assigned targets with the field-user GPS captures.</p>
                  </div>
                  <span className={styles.checkpointCount}>2 checkpoints</span>
                </div>

                <div className={styles.checkpointGrid}>
                  {selected.checkpoints.map((checkpoint, index) => {
                    const distance = checkpoint.capture
                      ? distanceMeters(checkpoint.target, checkpoint.capture)
                      : null;
                    return (
                      <article className={styles.checkpointCard} key={checkpoint.name}>
                        <div className={styles.checkpointTop}>
                          <span className={styles.checkpointNumber}>{String(index + 1).padStart(2, "0")}</span>
                          <div>
                            <strong>{checkpoint.name}</strong>
                            <span>{checkpoint.capture ? "GPS captured" : "Waiting for capture"}</span>
                          </div>
                          {checkpoint.capture ? <span className={styles.captureCheck}><Icon name="check" size={14} /></span> : null}
                        </div>
                        <div className={styles.coordinatePair}>
                          <div><span>ASSIGNED TARGET</span><code>{formatCoordinate(checkpoint.target)}</code></div>
                          <div><span>FIELD CAPTURE</span><code>{checkpoint.capture ? formatCoordinate(checkpoint.capture) : "Not captured yet"}</code></div>
                        </div>
                        {checkpoint.capture ? (
                          <div className={styles.accuracyLine}>
                            <span>⌖ {checkpoint.capture.accuracyMeters?.toFixed(1) ?? "—"} m accuracy</span>
                            <strong>{distance} m from target</strong>
                          </div>
                        ) : null}
                      </article>
                    );
                  })}
                </div>

                <div className={styles.reviewActions}>
                  {selected.status === "Approved" ? (
                    <span>
                      {apiConnected
                        ? "This assignment has been approved in the ABM API."
                        : "This assignment has been approved in this demo session."}
                    </span>
                  ) : hasBothCaptures ? (
                    <>
                      <span>Distance and accuracy are review aids; supervisor decides the outcome.</span>
                      <div>
                        <button
                          className={styles.secondaryButton}
                          onClick={() => setStatus(selected.id, "Recapture requested", "Recapture requested in this demo session.")}
                          type="button"
                        >
                          <Icon name="refresh" size={16} />
                          Request recapture
                        </button>
                        <button
                          className={styles.approveButton}
                          onClick={() => setStatus(selected.id, "Approved", "Assignment approved in this demo session.")}
                          type="button"
                        >
                          <Icon name="check" size={16} />
                          Approve
                        </button>
                      </div>
                    </>
                  ) : (
                    <span className={styles.reviewPending}>
                      Waiting for both GPS captures before review actions are available.
                    </span>
                  )}
                </div>

                <section className={styles.communicationCard} aria-label={`Messages with ${selected.assignee}`}>
                  <div className={styles.communicationHeader}>
                    <div>
                      <h3>Field-user messages</h3>
                      <p>
                        {apiConnected
                          ? "Assignment conversation · synced with the ABM API"
                          : "Assignment conversation · local demo only"}
                      </p>
                    </div>
                    {selectedAssigneeIsActive ? (
                      <button
                        className={styles.contactButton}
                        onClick={() => openMessageComposer(selected.assignee, selected.id)}
                        type="button"
                      >
                        <Icon name="message" size={14} />
                        Message {selected.assignee.split(" ")[0]}
                      </button>
                    ) : (
                      <span className={styles.formerEmployeeNote}>
                        {selected.assignee === "Unassigned"
                          ? "Unassigned · assign an active employee"
                          : "Former employee · history retained"}
                      </span>
                    )}
                  </div>
                  {selectedMessages.length ? (
                    <div className={styles.messageHistory}>
                      {selectedMessages.slice(-3).reverse().map((message) => (
                        <article className={styles.messageBubble} key={message.id}>
                          <div className={styles.messageMeta}>
                            <strong>
                              {apiConnected
                                ? "Supervisor"
                                : "Alex Morgan · Supervisor"}
                            </strong>
                            <span>{message.sentAt}</span>
                          </div>
                          <p>{message.content}</p>
                          <span className={styles.localDelivery}>
                            {apiConnected
                              ? message.acknowledgedAt
                                ? "Acknowledged by field user"
                                : "Sent through the ABM API"
                              : "Saved locally · not delivered"}
                          </span>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className={styles.messageEmpty}>
                      {apiConnected
                        ? "No messages in this assignment thread yet. Send an instruction or ask for a check-in."
                        : "No messages in this demo thread yet. Send an instruction or ask for a check-in."}
                    </div>
                  )}
                </section>
              </section>
            ) : (
              <section className={styles.detailCard}>
                <div className={styles.emptyDetail}>Choose an assignment to view its coordinate review.</div>
              </section>
            )}
          </div>

          <section className={styles.teamSection} id="field-team">
            <div className={styles.sectionHeading}>
              <div>
                <h2>Field team</h2>
                <p>Recruit and manage field employees for assignments.</p>
              </div>
              <div className={styles.teamHeaderActions}>
                <span className={styles.teamStatus}><i /> {fieldUsers.length} active employees</span>
                <button className={styles.addEmployeeButton} onClick={openAddUserForm} type="button">
                  <Icon name="plus" size={15} />
                  Recruit field employee
                </button>
              </div>
            </div>
            <div className={styles.teamList}>
              {fieldUsers.map((user, index) => {
                const hasActiveAssignment = assignments.some(
                  (assignment) =>
                    assignment.assignee === user.name &&
                    (assignment.status === "In progress" ||
                      assignment.status === "Recapture requested"),
                );
                return (
                  <div className={styles.teamMember} key={user.id}>
                    <span className={`${styles.teamAvatar} ${styles[`teamAvatar${(index % 4) + 1}`]}`}>
                      {user.name.split(" ").map((part) => part[0]).join("")}
                    </span>
                    <span className={styles.teamName}>
                      <strong>{user.name}</strong>
                      <small>{user.district}</small>
                      <small>{user.idNumber} · {user.phone}</small>
                      <small>{user.email}</small>
                    </span>
                    <span className={`${styles.presence} ${hasActiveAssignment ? styles.presenceAway : ""}`}>
                      <i />{hasActiveAssignment ? "On assignment" : "Available"}
                    </span>
                    <div className={styles.teamActions}>
                      <button
                        className={styles.teamMessageButton}
                        onClick={() => openMessageComposer(user.name)}
                        type="button"
                        aria-label={`Message ${user.name}`}
                      >
                        Message
                      </button>
                      <button
                        className={styles.editEmployeeButton}
                        onClick={() => openEditUserForm(user)}
                        type="button"
                        aria-label={`Edit ${user.name}`}
                      >
                        Edit
                      </button>
                      <button
                        className={styles.deleteEmployeeButton}
                        onClick={() => requestDeleteUser(user)}
                        type="button"
                        aria-label={`Remove ${user.name} from the team`}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {fieldUsers.length === 0 ? (
              <div className={styles.emptyTeam}>
                No active field employees. Recruit an employee before assigning work.
              </div>
            ) : null}
            <section className={styles.attendanceSection} aria-labelledby="attendance-title">
              <div className={styles.attendanceHeader}>
                <div>
                  <h3 id="attendance-title">Weekly workdays</h3>
                  <p>
                    Track each employee&apos;s five Monday–Friday workdays. Mark
                    past days or today as worked or missed.
                  </p>
                </div>
                <div className={styles.attendanceWeekControls}>
                  <span>
                    {attendanceWeekOffset === 0
                      ? "This week"
                      : `Week of ${attendanceDays[0]?.dateLabel ?? "previous week"}`}
                    {" · "}
                    {attendanceWeekRange}
                  </span>
                  <button
                    className={styles.attendanceWeekButton}
                    onClick={() =>
                      setAttendanceWeekOffset((current) => current + 1)
                    }
                    type="button"
                  >
                    Previous week
                  </button>
                  {attendanceWeekOffset > 0 ? (
                    <button
                      className={styles.attendanceWeekButton}
                      onClick={() => setAttendanceWeekOffset(0)}
                      type="button"
                    >
                      This week
                    </button>
                  ) : null}
                </div>
              </div>
              {attendanceDays.length === 5 ? (
                fieldUsers.length > 0 ? (
                <div className={styles.attendanceList}>
                  {fieldUsers.map((user) => {
                    const workedCount = attendanceDays.filter(
                      (day) =>
                        attendanceRecords[`${user.id}:${day.key}`] === "worked",
                    ).length;
                    const missedCount = attendanceDays.filter(
                      (day) =>
                        attendanceRecords[`${user.id}:${day.key}`] === "missed",
                    ).length;

                    return (
                      <div className={styles.attendanceEmployee} key={user.id}>
                        <div className={styles.attendanceEmployeeHeader}>
                          <strong>{user.name}</strong>
                          <span>
                            {workedCount}/5 worked · {missedCount} missed
                          </span>
                        </div>
                        <div className={styles.attendanceDayGrid}>
                          {attendanceDays.map((day) => {
                            const recordKey = `${user.id}:${day.key}`;
                            const status =
                              attendanceRecords[recordKey] ?? "pending";

                            return (
                              <label className={styles.attendanceDay} key={day.key}>
                                <span>
                                  <strong>{day.weekday}</strong>
                                  <small>{day.dateLabel}</small>
                                </span>
                                <select
                                  aria-label={`${user.name}, ${day.label} attendance`}
                                  disabled={day.isFuture}
                                  onChange={(event) => {
                                    const value = event.target.value;
                                    if (
                                      value === "pending" ||
                                      value === "worked" ||
                                      value === "missed"
                                    ) {
                                      updateAttendanceStatus(
                                        user.id,
                                        day.key,
                                        value,
                                      );
                                    }
                                  }}
                                  value={status}
                                >
                                  <option value="pending">Pending</option>
                                  <option value="worked">Worked</option>
                                  <option value="missed">Missed</option>
                                </select>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className={styles.emptyTeam}>
                  Recruit a field employee to start tracking workdays.
                </div>
                )
              ) : (
                <div className={styles.emptyTeam}>Loading weekday dates…</div>
              )}
              <p className={styles.attendanceDemoNote}>
                Attendance marks are local demo data and reset when this page is
                reloaded.
              </p>
            </section>
          </section>
          <footer className={styles.demoFooter}>ABM UI prototype · No account, server, or persistent storage is connected.</footer>
        </div>
        )}
      </main>

      {toast ? <div className={styles.toast} role="status"><Icon name="check" size={16} />{toast}</div> : null}

      {showCreate ? (
        <div className={styles.modalBackdrop} onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeCreateDialog();
        }}>
          <section
            className={styles.modal}
            id="new-assignment-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-title"
          >
            <div className={styles.modalHeader}>
              <div>
                <div className={styles.detailId}>SUPERVISOR WORKSPACE</div>
                <h2 id="create-title">
                  {mapPickerTarget
                    ? `Choose Target ${mapPickerTarget} on map`
                    : "New assignment"}
                </h2>
                <p>
                  {mapPickerTarget
                    ? "Click or tap the illustrative map to place a pin."
                    : "Create a two-point coordinate task and assign it to a field user."}
                </p>
              </div>
              <button className={styles.closeButton} type="button" aria-label="Close dialog" onClick={closeCreateDialog}>
                <Icon name="close" />
              </button>
            </div>
            {mapPickerTarget ? (
              <div className={styles.targetMapPicker}>
                <div className={styles.targetMapCanvas}>
                  <MapArtwork
                    className={styles.targetMapArtwork}
                    preserveAspectRatio="none"
                  />
                  <button
                    className={styles.targetMapHitArea}
                    onClick={placeDemoMapPin}
                    type="button"
                    aria-label={`Place a pin for Target ${mapPickerTarget} on the illustrative demo map`}
                  />
                  {mapSelection ? (
                    <div
                      className={`${styles.mapMarker} ${styles.targetMarker} ${styles.pickedMapMarker}`}
                      style={{
                        left: `${mapSelection.left}%`,
                        top: `${mapSelection.top}%`,
                      }}
                      aria-hidden="true"
                    >
                      <span>{mapPickerTarget}</span>
                    </div>
                  ) : null}
                  <span className={styles.demoMapLabel}>NON-GEOGRAPHIC DEMO MAP</span>
                </div>
                <output className={styles.mapSelectionOutput} aria-live="polite">
                  {mapSelection
                    ? `Target ${mapPickerTarget}: ${formatCoordinate(mapSelection)}`
                    : "No pin selected. Click or tap the map to place one."}
                </output>
                <p className={styles.demoMapNotice}>
                  This local illustration is not a real map. Pin positions produce
                  approximate demo coordinates and must not be used as real field
                  locations. No map service is contacted.
                </p>
                <div className={styles.mapPickerActions}>
                  <button
                    className={styles.secondaryButton}
                    onClick={() => {
                      setMapPickerTarget(null);
                      setMapSelection(null);
                    }}
                    type="button"
                  >
                    Back to assignment
                  </button>
                  <button
                    className={styles.primaryButton}
                    disabled={!mapSelection}
                    onClick={useDemoMapSelection}
                    type="button"
                  >
                    Use this location
                  </button>
                </div>
              </div>
            ) : (
            <form className={styles.assignmentForm} onSubmit={createAssignment}>
              <label>
                Assignment name
                <input required value={form.name} onChange={(event) => updateForm("name", event.target.value)} placeholder="e.g. North Ridge boundary" />
              </label>
              <label>
                Assignment details and field instructions
                <textarea
                  value={form.details}
                  onChange={(event) => updateForm("details", event.target.value)}
                  placeholder="Add access notes, work instructions, or other useful context."
                  rows={3}
                />
              </label>
              <div className={styles.formTwoColumns}>
                <label>
                  Area
                  <input required value={form.area} onChange={(event) => updateForm("area", event.target.value)} placeholder="District or site" />
                </label>
                <label>
                  Assign to
                  <select required value={form.assignee} onChange={(event) => updateForm("assignee", event.target.value)}>
                    <option value="">Select a field employee</option>
                    {fieldUsers.map((user) => <option key={user.id}>{user.name}</option>)}
                  </select>
                </label>
              </div>
              <div className={styles.formTwoColumns}>
                <label>
                  Assignment date
                  <input
                    required
                    type="date"
                    value={form.dueDate}
                    onChange={(event) => updateForm("dueDate", event.target.value)}
                  />
                </label>
                <label>
                  Assignment time
                  <input
                    required
                    type="time"
                    value={form.dueTime}
                    onChange={(event) => updateForm("dueTime", event.target.value)}
                  />
                </label>
              </div>
              <div className={styles.coordinateFormGroup}>
                <div className={styles.coordinateGroupHeading}>
                  <strong>Target A</strong>
                  <button
                    className={styles.pickOnMapButton}
                    onClick={() => openMapPicker("A")}
                    type="button"
                  >
                    <Icon name="pin" size={13} />
                    Choose on map
                  </button>
                </div>
                <div className={styles.formTwoColumns}>
                  <label>Latitude<input required type="number" step="any" min="-90" max="90" value={form.latitudeA} onChange={(event) => updateForm("latitudeA", event.target.value)} placeholder="37.78342" /></label>
                  <label>Longitude<input required type="number" step="any" min="-180" max="180" value={form.longitudeA} onChange={(event) => updateForm("longitudeA", event.target.value)} placeholder="-122.40918" /></label>
                </div>
              </div>
              <div className={styles.coordinateFormGroup}>
                <div className={styles.coordinateGroupHeading}>
                  <strong>Target B</strong>
                  <button
                    className={styles.pickOnMapButton}
                    onClick={() => openMapPicker("B")}
                    type="button"
                  >
                    <Icon name="pin" size={13} />
                    Choose on map
                  </button>
                </div>
                <div className={styles.formTwoColumns}>
                  <label>Latitude<input required type="number" step="any" min="-90" max="90" value={form.latitudeB} onChange={(event) => updateForm("latitudeB", event.target.value)} placeholder="37.79066" /></label>
                  <label>Longitude<input required type="number" step="any" min="-180" max="180" value={form.longitudeB} onChange={(event) => updateForm("longitudeB", event.target.value)} placeholder="-122.40271" /></label>
                </div>
              </div>
              <button
                className={styles.captureTargetsButton}
                onClick={openCaptureFromCreate}
                type="button"
              >
                <Icon name="pin" size={14} />
                Capture both targets with supervisor GPS
              </button>
              {formError ? <p className={styles.formError} role="alert">{formError}</p> : null}
              <div className={styles.modalFooter}>
                <span>
                  {apiConnected
                    ? "Assignment syncs to the ABM API."
                    : "Saved to local demo state only."}
                </span>
                <button className={styles.primaryButton} type="submit"><Icon name="plus" size={16} />Create assignment</button>
              </div>
            </form>
            )}
          </section>
        </div>
      ) : null}

      {showMessageComposer ? (
        <div
          className={styles.modalBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowMessageComposer(false);
            }
          }}
        >
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="message-title"
          >
            <div className={styles.modalHeader}>
              <div>
                <div className={styles.detailId}>SUPERVISOR WORKSPACE</div>
                <h2 id="message-title">Message field user</h2>
                <p>Share an instruction, request a check-in, or clarify site access.</p>
              </div>
              <button
                className={styles.closeButton}
                type="button"
                aria-label="Close dialog"
                onClick={() => setShowMessageComposer(false)}
              >
                <Icon name="close" />
              </button>
            </div>
            <form className={styles.messageComposer} onSubmit={sendDemoMessage}>
              <label>
                Field user
                <select
                  value={messageRecipient}
                  onChange={(event) => {
                    const recipient = event.target.value;
                    const recipientAssignment = assignments.find(
                      (assignment) => assignment.assignee === recipient,
                    );
                    setMessageRecipient(recipient);
                    setMessageAssignmentId(recipientAssignment?.id ?? null);
                  }}
                >
                  {fieldUsers.map((user) => <option key={user.id}>{user.name}</option>)}
                </select>
              </label>
              <div className={styles.templateSection}>
                <span>Quick message</span>
                <div className={styles.messageTemplates}>
                  {messageTemplates.map((template) => (
                    <button
                      className={styles.templateButton}
                      key={template.label}
                      onClick={() => applyMessageTemplate(template.content)}
                      type="button"
                    >
                      {template.label}
                    </button>
                  ))}
                </div>
              </div>
              <label>
                Message
                <textarea
                  required
                  maxLength={500}
                  rows={4}
                  value={messageDraft}
                  onChange={(event) => setMessageDraft(event.target.value)}
                  placeholder="Write an assignment note or check-in request…"
                />
              </label>
              <div className={styles.messageComposerFoot}>
                <span>{messageDraft.length} / 500 characters</span>
                <span>
                  {apiConnected
                    ? "Message will sync to the assignment thread"
                    : "Local demo only · no message is delivered"}
                </span>
              </div>
              <div className={styles.modalFooter}>
                <span>Added to the selected assignment thread.</span>
                <button className={styles.primaryButton} type="submit">
                  <Icon name="message" size={15} />
                  Save message
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {showUserForm ? (
        <div
          className={styles.modalBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowUserForm(false);
            }
          }}
        >
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-title"
          >
            <div className={styles.modalHeader}>
              <div>
                <div className={styles.detailId}>
                  FIELD TEAM · {apiConnected ? "API SYNC" : "LOCAL DEMO"}
                </div>
                <h2 id="employee-title">
                  {editingUserId ? "Update employee details" : "Recruit field employee"}
                </h2>
                <p>
                  {editingUserId
                    ? "Edit the employee profile used by the supervisor dashboard."
                    : apiConnected
                      ? "Create a field employee profile in the connected ABM API."
                      : "Add a field employee profile to the local assignment roster."}
                </p>
              </div>
              <button
                className={styles.closeButton}
                type="button"
                aria-label="Close dialog"
                onClick={() => setShowUserForm(false)}
              >
                <Icon name="close" />
              </button>
            </div>
            <form className={styles.assignmentForm} onSubmit={saveFieldUser}>
              <label>
                Employee name
                <input
                  autoComplete="name"
                  required
                  value={userForm.name}
                  onChange={(event) => updateUserForm("name", event.target.value)}
                  placeholder="e.g. Jordan Lee"
                />
              </label>
              <div className={styles.formTwoColumns}>
                <label>
                  ID number
                  <input
                    required
                    value={userForm.idNumber}
                    onChange={(event) => updateUserForm("idNumber", event.target.value)}
                    placeholder="Employee ID"
                  />
                </label>
                <label>
                  Phone number
                  <input
                    autoComplete="tel"
                    required
                    type="tel"
                    value={userForm.phone}
                    onChange={(event) => updateUserForm("phone", event.target.value)}
                    placeholder="+1 555-010-1005"
                  />
                </label>
              </div>
              <label>
                Email address
                <input
                  autoComplete="email"
                  required
                  type="email"
                  value={userForm.email}
                  onChange={(event) => updateUserForm("email", event.target.value)}
                  placeholder="employee@example.com"
                />
              </label>
              <label>
                District or work area
                <input
                  value={userForm.district}
                  onChange={(event) => updateUserForm("district", event.target.value)}
                  placeholder="Optional"
                />
              </label>
              {userFormError ? (
                <p className={styles.formError} role="alert">{userFormError}</p>
              ) : null}
              <div className={styles.modalFooter}>
                <span>
                  {apiConnected
                    ? "Profile syncs to the API · login and invitation are managed separately."
                    : "Demo profile only · no login or invitation is created."}
                </span>
                <button className={styles.primaryButton} type="submit">
                  <Icon name={editingUserId ? "check" : "plus"} size={15} />
                  {editingUserId ? "Save changes" : "Add employee"}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {userToDelete ? (
        <div
          className={styles.modalBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setUserToDelete(null);
            }
          }}
        >
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-employee-title"
          >
            <div className={styles.modalHeader}>
              <div>
                <div className={styles.detailId}>
                  FIELD TEAM · {apiConnected ? "API SYNC" : "LOCAL DEMO"}
                </div>
                <h2 id="remove-employee-title">Remove {userToDelete.name}?</h2>
                <p>
                  {apiConnected
                    ? "The employee profile will be removed from the connected API."
                    : "The profile will leave the active roster. Completed and review history will remain in the demo."}
                </p>
              </div>
              <button
                className={styles.closeButton}
                type="button"
                aria-label="Cancel removal"
                onClick={() => setUserToDelete(null)}
              >
                <Icon name="close" />
              </button>
            </div>
            {userAssignmentsToReassign.length > 0 ? (
              <div className={styles.deleteAssignmentNotice}>
                <p>
                  {userAssignmentsToReassign.length} active assignment(s) will be
                  updated before removal.
                </p>
                {fieldUsers.length > 1 ? (
                  <label>
                    Reassign active work to
                    <select
                      value={deleteReplacementId}
                      onChange={(event) => setDeleteReplacementId(event.target.value)}
                    >
                      {fieldUsers
                        .filter((user) => user.id !== userToDelete.id)
                        .map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                    </select>
                  </label>
                ) : (
                  <p>
                    {userAssignmentsToReassign.length > 0
                      ? "No other active employees remain; active work will be left unassigned."
                      : "No active assignments will be affected."}
                  </p>
                )}
              </div>
            ) : null}
            <div className={styles.modalFooter}>
              <span>
                {apiConnected
                  ? "This removes the employee from the connected API."
                  : "This action only affects the local demo roster."}
              </span>
              <div className={styles.deleteModalActions}>
                <button
                  className={styles.secondaryButton}
                  onClick={() => setUserToDelete(null)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className={styles.deleteConfirmButton}
                  onClick={confirmDeleteUser}
                  type="button"
                >
                  Remove employee
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
