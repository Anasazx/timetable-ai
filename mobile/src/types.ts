// Mirrors backend DTOs (tn.rnu.isetmd.timetable.*)

export interface AiTimetableEntry {
  day: string;
  start_time: string;
  end_time: string;
  subject: string;
  teacher: string;
  room: string;
  group: string | null;
  type: string | null;
  uncertainties: string[];
}

export interface AiTimetableResponse {
  entries: AiTimetableEntry[];
  questions_for_user: string[];
}

export type Severity = 'ERROR' | 'WARNING';

export interface TimetableValidationIssue {
  entryIndex: number;
  type: string;
  severity: Severity;
  message: string;
}

export type ExtractionJobStatus =
  | 'PROCESSING'
  | 'COMPLETED'
  | 'NEEDS_CONFIRMATION'
  | 'FAILED';

export interface ExtractionJobResponse {
  jobId: string;
  status: ExtractionJobStatus;
}

export interface ExtractionJobStatusResponse {
  jobId: string;
  status: ExtractionJobStatus;
  semesterStart: string;
  semesterEnd: string;
  result: AiTimetableResponse | null;
  validationIssues: TimetableValidationIssue[];
  error: string | null;
}

/** Entry with a stable client-side key so issues survive add/remove. */
export interface EditableEntry extends AiTimetableEntry {
  key: string;
  issues: TimetableValidationIssue[];
}
