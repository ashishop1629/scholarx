import type {
  ChapterStatus,
  ClassLevel,
  EducationBoard,
  ExamGoal,
  PriorityLevel,
  TaskStatus,
  TaskType,
} from './types';

export const APP_NAME = 'ScholarX';
export const APP_TAGLINE = 'Study smarter. Stay consistent. Move forward.';
export const ADMIN_EMAIL = 'ashishbackupps@gmail.com';

export const EDUCATION_BOARDS: EducationBoard[] = ['CBSE', 'ICSE', 'State Board', 'IB', 'Other'];
export const CLASS_LEVELS: ClassLevel[] = ['Class 11', 'Class 12', 'Dropper', 'Other'];
export const EXAM_GOALS: ExamGoal[] = [
  'Boards Only',
  'JEE Main & Advanced',
  'NEET UG',
  'CUET',
  'Boards + JEE',
  'Boards + NEET',
  'Other',
];

export const SUBJECT_COLORS = [
  '#4f46e5', // Vibrant indigo
  '#0d9488', // Fresh teal
  '#ea580c', // Warm coral orange
  '#e11d48', // Bright berry rose
  '#0284c7', // Clear sky blue
  '#7c3aed', // Friendly violet
  '#059669', // Fresh emerald
  '#d97706', // Sunny amber
];

export const CHAPTER_STATUS_LABELS: Record<ChapterStatus, string> = {
  not_started: 'Not Started',
  learning: 'Learning',
  practice_pending: 'Practice Pending',
  revision_due: 'Revision Due',
  completed: 'Completed',
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  lecture: 'Lecture',
  notes: 'Notes',
  practice: 'Practice',
  revision: 'Revision',
  study: 'Study',
  mock_test: 'Mock Test',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  missed: 'Missed',
  rescheduled: 'Rescheduled',
};

export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const REVISION_INTERVAL_PRESETS = [1, 3, 7, 14, 21, 30];

// Optional starter subject templates — ONLY inserted when a student explicitly clicks a button.
export interface StarterTemplate {
  id: string;
  label: string;
  description: string;
  subjects: Array<{
    name: string;
    code: string;
    color: string;
    chapters: Array<{ title: string; priority: PriorityLevel; estimatedHours: number }>;
  }>;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'cbse-pcm-12',
    label: 'PCM (Class 12 / JEE)',
    description: 'Physics, Chemistry, Mathematics with foundational chapters',
    subjects: [
      {
        name: 'Physics',
        code: 'PHY',
        color: '#4a7be0',
        chapters: [
          { title: 'Electric Charges and Fields', priority: 'high', estimatedHours: 6 },
          { title: 'Electrostatic Potential and Capacitance', priority: 'high', estimatedHours: 6 },
          { title: 'Current Electricity', priority: 'high', estimatedHours: 7 },
        ],
      },
      {
        name: 'Chemistry',
        code: 'CHE',
        color: '#2c8a68',
        chapters: [
          { title: 'Solutions', priority: 'high', estimatedHours: 5 },
          { title: 'Electrochemistry', priority: 'high', estimatedHours: 6 },
          { title: 'Chemical Kinetics', priority: 'medium', estimatedHours: 5 },
        ],
      },
      {
        name: 'Mathematics',
        code: 'MAT',
        color: '#6366c4',
        chapters: [
          { title: 'Relations and Functions', priority: 'medium', estimatedHours: 5 },
          { title: 'Matrices and Determinants', priority: 'high', estimatedHours: 6 },
          { title: 'Continuity and Differentiability', priority: 'high', estimatedHours: 8 },
        ],
      },
    ],
  },
  {
    id: 'cbse-pcb-12',
    label: 'PCB (Class 12 / NEET)',
    description: 'Physics, Chemistry, Biology with high-weightage starter chapters',
    subjects: [
      {
        name: 'Biology',
        code: 'BIO',
        color: '#2c8a68',
        chapters: [
          { title: 'Sexual Reproduction in Flowering Plants', priority: 'high', estimatedHours: 5 },
          { title: 'Human Reproduction', priority: 'high', estimatedHours: 6 },
          { title: 'Principles of Inheritance and Variation', priority: 'high', estimatedHours: 7 },
        ],
      },
      {
        name: 'Physics',
        code: 'PHY',
        color: '#4a7be0',
        chapters: [
          { title: 'Electric Charges and Fields', priority: 'high', estimatedHours: 6 },
          { title: 'Current Electricity', priority: 'high', estimatedHours: 6 },
        ],
      },
      {
        name: 'Chemistry',
        code: 'CHE',
        color: '#b6731f',
        chapters: [
          { title: 'Solutions', priority: 'high', estimatedHours: 5 },
          { title: 'Chemical Kinetics', priority: 'medium', estimatedHours: 5 },
        ],
      },
    ],
  },
];
