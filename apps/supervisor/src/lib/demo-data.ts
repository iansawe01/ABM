export type Coordinate = {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
};

export type Checkpoint = {
  name: string;
  target: Coordinate;
  capture: Coordinate | null;
};

export type AssignmentStatus =
  | "Awaiting review"
  | "In progress"
  | "Recapture requested"
  | "Approved";

export type Assignment = {
  id: string;
  name: string;
  area: string;
  assignee: string;
  due: string;
  details?: string;
  status: AssignmentStatus;
  checkpoints: [Checkpoint, Checkpoint];
};

export type FieldUser = {
  id: string;
  name: string;
  idNumber: string;
  phone: string;
  email: string;
  district: string;
  accountId?: string | null;
};

export const demoAssignments: Assignment[] = [
  {
    id: "ABM-2047",
    name: "North Ridge boundary",
    area: "North District",
    assignee: "Maya Chen",
    due: "Today, 3:30 PM",
    status: "Awaiting review",
    checkpoints: [
      {
        name: "North gate",
        target: { latitude: 37.78342, longitude: -122.40918 },
        capture: {
          latitude: 37.78347,
          longitude: -122.40913,
          accuracyMeters: 4.8,
        },
      },
      {
        name: "Creek crossing",
        target: { latitude: 37.79066, longitude: -122.40271 },
        capture: {
          latitude: 37.79071,
          longitude: -122.40269,
          accuracyMeters: 6.2,
        },
      },
    ],
  },
  {
    id: "ABM-2043",
    name: "Cedar Grove access",
    area: "West District",
    assignee: "Noah Williams",
    due: "Today, 5:00 PM",
    status: "In progress",
    checkpoints: [
      {
        name: "Service entrance",
        target: { latitude: 37.76821, longitude: -122.43281 },
        capture: {
          latitude: 37.76824,
          longitude: -122.43277,
          accuracyMeters: 8.1,
        },
      },
      {
        name: "Lower trail marker",
        target: { latitude: 37.77108, longitude: -122.42634 },
        capture: null,
      },
    ],
  },
  {
    id: "ABM-2039",
    name: "East Meadow survey",
    area: "East District",
    assignee: "Ava Patel",
    due: "Tomorrow, 11:00 AM",
    status: "Awaiting review",
    checkpoints: [
      {
        name: "Meadow entrance",
        target: { latitude: 37.75914, longitude: -122.39853 },
        capture: {
          latitude: 37.75921,
          longitude: -122.39849,
          accuracyMeters: 5.4,
        },
      },
      {
        name: "South marker",
        target: { latitude: 37.75587, longitude: -122.39222 },
        capture: {
          latitude: 37.75591,
          longitude: -122.39228,
          accuracyMeters: 7.3,
        },
      },
    ],
  },
  {
    id: "ABM-2032",
    name: "Lakeview trail markers",
    area: "South District",
    assignee: "Eli Brooks",
    due: "Completed yesterday",
    status: "Approved",
    checkpoints: [
      {
        name: "Trailhead",
        target: { latitude: 37.74273, longitude: -122.41492 },
        capture: {
          latitude: 37.74275,
          longitude: -122.4149,
          accuracyMeters: 5.1,
        },
      },
      {
        name: "Lookout point",
        target: { latitude: 37.74623, longitude: -122.40871 },
        capture: {
          latitude: 37.74625,
          longitude: -122.40874,
          accuracyMeters: 4.2,
        },
      },
    ],
  },
];

export const demoFieldUsers: FieldUser[] = [
  {
    id: "field-user-1001",
    name: "Maya Chen",
    idNumber: "DEMO-1001",
    phone: "+1 555-010-1001",
    email: "maya.chen@example.com",
    district: "North District",
  },
  {
    id: "field-user-1002",
    name: "Noah Williams",
    idNumber: "DEMO-1002",
    phone: "+1 555-010-1002",
    email: "noah.williams@example.com",
    district: "West District",
  },
  {
    id: "field-user-1003",
    name: "Ava Patel",
    idNumber: "DEMO-1003",
    phone: "+1 555-010-1003",
    email: "ava.patel@example.com",
    district: "East District",
  },
  {
    id: "field-user-1004",
    name: "Eli Brooks",
    idNumber: "DEMO-1004",
    phone: "+1 555-010-1004",
    email: "eli.brooks@example.com",
    district: "South District",
  },
];
