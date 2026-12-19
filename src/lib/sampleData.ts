import { addDaysIso } from './dates';
import type { CourseColorKey, GoalCategory, MilestoneItem, SubtaskItem, TaskKind, TaskPriority, TaskStatus } from '../types/taskflow';

export interface SampleCourseSeed {
  id: string;
  code: string;
  name: string;
  instructor: string;
  colorKey: CourseColorKey;
}

export interface SampleTaskSeed {
  id: string;
  title: string;
  notes: string;
  kind: TaskKind;
  status: TaskStatus;
  priority: TaskPriority;
  courseId: string | null;
  dueDate: string | null;
  estimatedMinutes: number;
  subtasks: SubtaskItem[];
  orderIndex: number;
}

export interface SampleGoalSeed {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  targetValue: number;
  currentValue: number;
  unit: string;
  targetDate: string;
  milestones: MilestoneItem[];
}

export function getSampleSemesterData(): {
  courses: SampleCourseSeed[];
  tasks: SampleTaskSeed[];
  goals: SampleGoalSeed[];
} {
  return {
    courses: [
      {
        id: 'course_cs201',
        code: 'CS 201',
        name: 'Data Structures & Algorithms',
        instructor: 'Prof. Elena Martinez',
        colorKey: 'blue',
      },
      {
        id: 'course_econ110',
        code: 'ECON 110',
        name: 'Principles of Microeconomics',
        instructor: 'Dr. David Okafor',
        colorKey: 'amber',
      },
      {
        id: 'course_hist215',
        code: 'HIST 215',
        name: 'Modern World History',
        instructor: 'Prof. Hannah Chen',
        colorKey: 'emerald',
      },
    ],
    tasks: [
      {
        id: 'task_sample_1',
        title: 'Graph Traversal Lab Report',
        notes: 'Compare BFS and DFS runtime behavior across sparse and dense graphs. Include benchmark table and short reflection.',
        kind: 'assignment',
        status: 'in_progress',
        priority: 'high',
        courseId: 'course_cs201',
        dueDate: addDaysIso(0),
        estimatedMinutes: 90,
        subtasks: [
          { id: 'st_s1', title: 'Run timing benchmarks on 3 test graphs', done: true, estimatedMinutes: 25 },
          { id: 'st_s2', title: 'Plot runtime chart in spreadsheet', done: false, estimatedMinutes: 20 },
          { id: 'st_s3', title: 'Write conclusion and proofread', done: false, estimatedMinutes: 30 },
        ],
        orderIndex: 100,
      },
      {
        id: 'task_sample_2',
        title: 'Problem Set 4: Price Elasticity',
        notes: 'Complete questions 1 through 6 from chapter 5. Show full derivative steps for credit.',
        kind: 'assignment',
        status: 'todo',
        priority: 'medium',
        courseId: 'course_econ110',
        dueDate: addDaysIso(2),
        estimatedMinutes: 60,
        subtasks: [
          { id: 'st_s4', title: 'Review elasticity lecture notes', done: false, estimatedMinutes: 15 },
          { id: 'st_s5', title: 'Solve problems 1-3', done: false, estimatedMinutes: 20 },
          { id: 'st_s6', title: 'Solve problems 4-6 and double-check units', done: false, estimatedMinutes: 25 },
        ],
        orderIndex: 200,
      },
      {
        id: 'task_sample_3',
        title: 'Primary Source Essay Draft',
        notes: 'Focus on two industrial era letters and analyze economic mobility themes. 1,200 words target.',
        kind: 'assignment',
        status: 'review',
        priority: 'medium',
        courseId: 'course_hist215',
        dueDate: addDaysIso(4),
        estimatedMinutes: 45,
        subtasks: [
          { id: 'st_s7', title: 'Draft thesis statement and outline', done: true, estimatedMinutes: 20 },
          { id: 'st_s8', title: 'Verify Chicago-style citations', done: false, estimatedMinutes: 20 },
        ],
        orderIndex: 300,
      },
      {
        id: 'task_sample_4',
        title: 'Review flashcards and tidy study desk',
        notes: 'Quick 25-minute spaced repetition session before evening break.',
        kind: 'activity',
        status: 'todo',
        priority: 'low',
        courseId: null,
        dueDate: addDaysIso(0),
        estimatedMinutes: 25,
        subtasks: [],
        orderIndex: 400,
      },
    ],
    goals: [
      {
        id: 'goal_sample_1',
        title: 'Complete 20 Coding Practice Sessions',
        description: 'Build steady problem-solving fluency ahead of technical internship interviews.',
        category: 'career',
        targetValue: 20,
        currentValue: 8,
        unit: 'sessions',
        targetDate: addDaysIso(45),
        milestones: [
          { id: 'ms_g1', title: 'Arrays & hash maps track', done: true },
          { id: 'ms_g2', title: 'Trees & graphs track', done: false },
          { id: 'ms_g3', title: 'Two timed mock interviews', done: false },
        ],
      },
      {
        id: 'goal_sample_2',
        title: 'Read 6 Non-Fiction Books This Term',
        description: 'Read 20 minutes before sleep at least four nights per week.',
        category: 'habit',
        targetValue: 6,
        currentValue: 2,
        unit: 'books',
        targetDate: addDaysIso(60),
        milestones: [
          { id: 'ms_g4', title: 'Finish current economics book', done: false },
          { id: 'ms_g5', title: 'Pick next reading list titles', done: true },
        ],
      },
    ],
  };
}
