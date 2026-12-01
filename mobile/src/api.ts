import { TIMETABLES_URL } from './config';
import type {
  AiTimetableResponse,
  ExtractionJobResponse,
  ExtractionJobStatusResponse,
} from './types';

export class ApiError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${TIMETABLES_URL}${path}`, init);
  } catch {
    throw new ApiError(
      `Can't reach the server at ${TIMETABLES_URL}. Is the backend running and on the same Wi-Fi?`
    );
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body?.message) message = body.message;
    } catch {
      // non-JSON error body
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export function extractTimetable(
  image: { uri: string; name: string; mimeType: string },
  semesterStart: string,
  semesterEnd: string
): Promise<ExtractionJobResponse> {
  const form = new FormData();
  // React Native's FormData accepts { uri, name, type } for files.
  form.append('image', {
    uri: image.uri,
    name: image.name,
    type: image.mimeType,
  } as unknown as Blob);
  form.append('semesterStart', semesterStart);
  form.append('semesterEnd', semesterEnd);

  return request<ExtractionJobResponse>('/extract', {
    method: 'POST',
    body: form,
  });
}

export function getJobStatus(jobId: string): Promise<ExtractionJobStatusResponse> {
  return request<ExtractionJobStatusResponse>(`/jobs/${jobId}`);
}

export function confirmTimetable(
  jobId: string,
  timetable: AiTimetableResponse
): Promise<ExtractionJobStatusResponse> {
  return request<ExtractionJobStatusResponse>(`/jobs/${jobId}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(timetable),
  });
}

export function calendarUrl(jobId: string): string {
  return `${TIMETABLES_URL}/jobs/${jobId}/calendar`;
}
