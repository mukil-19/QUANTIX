export type Subject =
  | 'Maths'
  | 'Physics'
  | 'Chemistry'
  | 'AI'
  | 'Biology'
  | 'Coding';

export type AcademicLevel =
  | 'School'
  | 'Higher Secondary'
  | 'Undergraduate / Engineering'
  | 'MBBS'
  | 'Advanced';

export type AnswerMode =
  | 'Quick Answer'
  | 'Explain'
  | 'Step-by-Step Solve';

export interface AttachmentInfo {
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'image' | 'document';
  previewDataUrl?: string;
}

export interface MathCheckDetail {
  label: string;
  expression: string;
  passed: boolean;
  detail: string;
}

export interface MathVerification {
  status: 'verified' | 'failed' | 'inconclusive' | 'not_applicable';
  summary: string;
  checks: MathCheckDetail[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  subject: Subject;
  level: AcademicLevel;
  mode: AnswerMode;
  attachment?: AttachmentInfo;
  verification?: MathVerification;
  medicalNotice?: boolean;
}

export interface ConversationSummary {
  id: string;
  title: string;
  subject: Subject;
  level: AcademicLevel;
  mode: AnswerMode;
  messageCount: number;
  updatedAt: string;
  createdAt: string;
}

export interface Conversation extends ConversationSummary {
  messages: ChatMessage[];
}

export const SUBJECTS: Subject[] = [
  'Maths',
  'Physics',
  'Chemistry',
  'AI',
  'Biology',
  'Coding',
];

export const LEVELS: AcademicLevel[] = [
  'School',
  'Higher Secondary',
  'Undergraduate / Engineering',
  'MBBS',
  'Advanced',
];

export const MODES: AnswerMode[] = [
  'Quick Answer',
  'Explain',
  'Step-by-Step Solve',
];
