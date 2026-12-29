export type ApiAssignmentStatus =
  | 'in_progress'
  | 'awaiting_review'
  | 'approved';

export type ApiEmployee = {
  id: string;
  displayName: string;
  employeeNumber: string;
  phone: string;
  email: string;
  district: string;
  invitationState: 'not_invited' | 'pending' | 'accepted';
  accountId?: string | null;
};

export type ApiCapture = {
  id: string;
  targetId: string;
  employeeId: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  capturedAt: string;
  submittedAt: string;
};

export type ApiTarget = {
  id: string;
  assignmentId: string;
  slot: 'A' | 'B';
  latitude: number;
  longitude: number;
  capture: ApiCapture | null;
};

export type ApiAssignment = {
  id: string;
  employeeId: string;
  createdByAccountId: string | null;
  title: string;
  area: string | null;
  instructions: string;
  scheduledAt: string;
  deadlineAt: string;
  status: ApiAssignmentStatus;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  targets: ApiTarget[];
};

export type ApiAttendanceStatus = 'unmarked' | 'worked' | 'missed';

export type ApiAttendance = {
  id: string;
  employeeId: string;
  workDate: string;
  status: ApiAttendanceStatus;
  markedByAccountId: string | null;
  markedAt: string | null;
  updatedAt: string;
};

export type ApiMessage = {
  id: string;
  assignmentId: string;
  senderAccountId: string;
  recipientAccountId: string;
  body: string;
  sentAt: string;
  acknowledgedAt: string | null;
};

export type CreateEmployeeInput = {
  displayName: string;
  employeeNumber: string;
  phone: string;
  email: string;
  district?: string;
};

export type CreateAssignmentInput = {
  employeeId: string;
  title: string;
  area?: string;
  instructions: string;
  scheduledAt: string;
  deadlineAt: string;
  targets: Array<{
    slot: 'A' | 'B';
    latitude: number;
    longitude: number;
  }>;
};

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export class AbmApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string, private readonly accessToken: string) {
    this.baseUrl = baseUrl.trim().replace(/\/+$/, '');
    if (!this.baseUrl) {
      throw new Error('Set the ABM API URL before connecting.');
    }
    if (!accessToken.trim()) {
      throw new Error('A valid identity-provider access token is required.');
    }
  }

  getEmployees(): Promise<ApiEmployee[]> {
    return this.request('/employees');
  }

  getMyEmployee(): Promise<ApiEmployee> {
    return this.request('/employees/me');
  }

  createEmployee(input: CreateEmployeeInput): Promise<ApiEmployee> {
    return this.request('/employees', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateEmployee(
    id: string,
    input: Partial<CreateEmployeeInput>,
  ): Promise<ApiEmployee> {
    return this.request(`/employees/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  async deleteEmployee(id: string): Promise<void> {
    await this.request<undefined>(
      `/employees/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      false,
    );
  }

  getAssignments(): Promise<ApiAssignment[]> {
    return this.request('/assignments');
  }

  getAssignment(id: string): Promise<ApiAssignment> {
    return this.request(`/assignments/${encodeURIComponent(id)}`);
  }

  createAssignment(input: CreateAssignmentInput): Promise<ApiAssignment> {
    return this.request('/assignments', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateAssignmentStatus(
    id: string,
    status: ApiAssignmentStatus,
  ): Promise<ApiAssignment> {
    return this.request(`/assignments/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  submitCapture(
    assignmentId: string,
    targetId: string,
    input: {
      latitude: number;
      longitude: number;
      accuracyMeters: number;
      capturedAt: string;
    },
  ): Promise<ApiCapture> {
    return this.request(
      `/assignments/${encodeURIComponent(assignmentId)}/targets/${encodeURIComponent(targetId)}/capture`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  }

  getAttendance(date: string): Promise<ApiAttendance[]> {
    return this.request(`/attendance?date=${encodeURIComponent(date)}`);
  }

  getMyAttendance(): Promise<ApiAttendance[]> {
    return this.request('/attendance/me');
  }

  markAttendance(
    employeeId: string,
    date: string,
    status: ApiAttendanceStatus,
  ): Promise<ApiAttendance> {
    return this.request(
      `/attendance/${encodeURIComponent(employeeId)}/${encodeURIComponent(date)}`,
      { method: 'PUT', body: JSON.stringify({ status }) },
    );
  }

  getMessages(assignmentId: string): Promise<ApiMessage[]> {
    return this.request(
      `/assignments/${encodeURIComponent(assignmentId)}/messages`,
    );
  }

  sendMessage(
    assignmentId: string,
    recipientAccountId: string,
    body: string,
  ): Promise<ApiMessage> {
    return this.request(
      `/assignments/${encodeURIComponent(assignmentId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ recipientAccountId, body }),
      },
    );
  }

  createReview(
    assignmentId: string,
    targetId: string,
    outcome: 'accepted' | 'recapture_requested',
    note?: string,
  ): Promise<{ id: string; eventType: string; note: string | null }> {
    return this.request(
      `/assignments/${encodeURIComponent(assignmentId)}/targets/${encodeURIComponent(targetId)}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify({ outcome, ...(note ? { note } : {}) }),
      },
    );
  }

  acknowledgeMessage(messageId: string): Promise<ApiMessage> {
    return this.request(
      `/messages/${encodeURIComponent(messageId)}/acknowledge`,
      { method: 'PATCH' },
    );
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    hasJsonResponse = true,
  ): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${this.accessToken}`);
    headers.set('Accept', 'application/json');
    if (init.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api${path}`, {
        ...init,
        headers,
      });
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? `Could not reach the ABM API: ${error.message}`
          : 'Could not reach the ABM API. Check the API URL and network.',
      );
    }

    const responseText = await response.text();
    if (!response.ok) {
      throw new ApiRequestError(
        this.getErrorMessage(responseText, response.status),
        response.status,
      );
    }
    if (!hasJsonResponse || response.status === 204 || !responseText) {
      return undefined as T;
    }

    try {
      return JSON.parse(responseText) as T;
    } catch {
      throw new Error('The ABM API returned an invalid JSON response.');
    }
  }

  private getErrorMessage(responseText: string, status: number): string {
    if (!responseText) {
      return `ABM API request failed with HTTP ${status}.`;
    }
    try {
      const body: unknown = JSON.parse(responseText);
      if (
        typeof body === 'object' &&
        body !== null &&
        'message' in body
      ) {
        const message = body.message;
        if (typeof message === 'string') return message;
        if (Array.isArray(message)) return message.join(' ');
      }
    } catch {
      return responseText;
    }
    return `ABM API request failed with HTTP ${status}.`;
  }
}
