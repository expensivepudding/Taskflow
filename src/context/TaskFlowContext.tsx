import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  getFirebaseUpgradeUrl,
  googleProvider,
  handleFirestoreError,
  isQuotaError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { getSampleSemesterData } from '../lib/sampleData';
import {
  clampInt,
  cleanText,
  generateSafeId,
  LIMITS,
  normalizeCourseId,
  normalizeIsoDate,
  sanitizeMilestones,
  sanitizeSubtasks,
} from '../lib/validation';
import type {
  Course,
  CourseColorKey,
  GoalCategory,
  GoalItem,
  GoalStatus,
  MilestoneItem,
  SubtaskItem,
  TaskItem,
  TaskKind,
  TaskPriority,
  TaskStatus,
  ToastMessage,
  UserProfile,
} from '../types/taskflow';

export interface CreateCourseInput {
  code: string;
  name: string;
  instructor?: string;
  colorKey: CourseColorKey;
}

export interface CreateTaskInput {
  title: string;
  notes?: string;
  kind: TaskKind;
  status?: TaskStatus;
  priority?: TaskPriority;
  courseId?: string | null;
  dueDate?: string | null;
  estimatedMinutes?: number;
  subtasks?: SubtaskItem[];
}

export interface UpdateTaskInput {
  title?: string;
  notes?: string;
  kind?: TaskKind;
  status?: TaskStatus;
  priority?: TaskPriority;
  courseId?: string | null;
  dueDate?: string | null;
  estimatedMinutes?: number;
  subtasks?: SubtaskItem[];
  orderIndex?: number;
}

export interface CreateGoalInput {
  title: string;
  description?: string;
  category: GoalCategory;
  targetValue: number;
  currentValue?: number;
  unit: string;
  targetDate?: string | null;
  milestones?: MilestoneItem[];
}

export interface UpdateGoalInput {
  title?: string;
  description?: string;
  category?: GoalCategory;
  targetValue?: number;
  currentValue?: number;
  unit?: string;
  targetDate?: string | null;
  milestones?: MilestoneItem[];
  status?: GoalStatus;
}

interface TaskFlowContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  dataLoading: boolean;
  signingIn: boolean;
  syncError: string | null;
  courses: Course[];
  tasks: TaskItem[];
  goals: GoalItem[];
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  seedSampleSemester: () => Promise<void>;
  updateDailyStudyMinutes: (minutes: number) => Promise<void>;
  createCourse: (input: CreateCourseInput) => Promise<string | null>;
  updateCourse: (courseId: string, input: Partial<CreateCourseInput>) => Promise<void>;
  deleteCourse: (courseId: string) => Promise<void>;
  createTask: (input: CreateTaskInput) => Promise<string | null>;
  updateTask: (taskId: string, input: UpdateTaskInput) => Promise<void>;
  setTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  createGoal: (input: CreateGoalInput) => Promise<string | null>;
  updateGoal: (goalId: string, input: UpdateGoalInput) => Promise<void>;
  incrementGoalProgress: (goalId: string, delta: number) => Promise<void>;
  deleteGoal: (goalId: string) => Promise<void>;
}

const TaskFlowContext = createContext<TaskFlowContextValue | null>(null);

export function TaskFlowProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [courses, setCourses] = useState<Course[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimers = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimers.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = generateSafeId('toast');
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, toast.onUndo ? 6000 : 3800);
      toastTimers.current.set(id, timer);
    },
    [dismissToast]
  );

  const reportError = useCallback(
    (error: unknown, operation: OperationType, path: string, friendlyFallback: string) => {
      if (isQuotaError(error)) {
        const msg = `Daily Firestore quota reached. It resets at midnight Pacific. Upgrade options: ${getFirebaseUpgradeUrl()}`;
        setSyncError(msg);
        pushToast({ text: 'Daily cloud sync quota reached.', tone: 'error' });
        return;
      }
      try {
        handleFirestoreError(error, operation, path);
      } catch {
        setSyncError(friendlyFallback);
        pushToast({ text: friendlyFallback, tone: 'error' });
      }
    },
    [pushToast]
  );

  // Startup connection check (runs once)
  useEffect(() => {
    testConnection();
  }, []);

  // Cleanup toast timers on unmount
  useEffect(() => {
    const timers = toastTimers.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setSyncError(null);
      if (!nextUser) {
        setProfile(null);
        setCourses([]);
        setTasks([]);
        setGoals([]);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Load profile and attach bounded real-time listeners once authenticated
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || !user) return;

    let cancelled = false;
    setDataLoading(true);
    let coursesLoaded = false;
    let tasksLoaded = false;
    let goalsLoaded = false;

    const finishIfReady = () => {
      if (!cancelled && coursesLoaded && tasksLoaded && goalsLoaded) {
        setDataLoading(false);
      }
    };

    // Ensure profile exists (one-time getDoc)
    const userDocRef = doc(db, 'users', uid);
    void (async () => {
      try {
        const snap = await getDoc(userDocRef);
        if (cancelled) return;
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else {
          const email = cleanText(user.email || '', LIMITS.EMAIL_MAX);
          const displayName = cleanText(
            user.displayName || email.split('@')[0] || 'Student',
            LIMITS.DISPLAY_NAME_MAX
          );
          const photoUrl = cleanText(user.photoURL || '', LIMITS.PHOTO_URL_MAX);
          const newProfile: Record<string, unknown> = {
            ownerId: uid,
            displayName,
            email,
            sampleSeeded: false,
            dailyStudyMinutes: 180,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (photoUrl) newProfile.photoUrl = photoUrl;
          await setDoc(userDocRef, newProfile);
          if (!cancelled) {
            setProfile({
              ownerId: uid,
              displayName,
              email,
              photoUrl: photoUrl || undefined,
              sampleSeeded: false,
              dailyStudyMinutes: 180,
            });
          }
        }
      } catch (error) {
        if (!cancelled) {
          reportError(error, OperationType.GET, `users/${uid}`, 'Could not load your profile.');
        }
      }
    })();

    const coursesPath = `users/${uid}/courses`;
    const coursesQuery = query(
      collection(db, coursesPath),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubCourses = onSnapshot(
      coursesQuery,
      (snapshot) => {
        if (cancelled) return;
        const rows: Course[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<Course, 'id'>),
          id: d.id,
        }));
        rows.sort((a, b) => a.code.localeCompare(b.code));
        setCourses(rows);
        coursesLoaded = true;
        finishIfReady();
      },
      (error) => {
        if (!cancelled) {
          coursesLoaded = true;
          finishIfReady();
          reportError(error, OperationType.LIST, coursesPath, 'Could not sync your courses.');
        }
      }
    );

    const tasksPath = `users/${uid}/tasks`;
    const tasksQuery = query(
      collection(db, tasksPath),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubTasks = onSnapshot(
      tasksQuery,
      (snapshot) => {
        if (cancelled) return;
        const rows: TaskItem[] = snapshot.docs.map((d) => {
          const raw = d.data() as Partial<TaskItem>;
          return {
            id: d.id,
            ownerId: raw.ownerId || uid,
            title: raw.title || '',
            notes: raw.notes || '',
            kind: raw.kind === 'activity' ? 'activity' : 'assignment',
            status: raw.status || 'todo',
            priority: raw.priority || 'medium',
            courseId: raw.courseId ?? null,
            dueDate: raw.dueDate ?? null,
            estimatedMinutes: raw.estimatedMinutes || 30,
            subtasks: Array.isArray(raw.subtasks) ? raw.subtasks : [],
            orderIndex: typeof raw.orderIndex === 'number' ? raw.orderIndex : 0,
            completedAt: raw.completedAt ?? null,
            createdAt: raw.createdAt,
            updatedAt: raw.updatedAt,
          };
        });
        rows.sort((a, b) => {
          const dateA = a.dueDate || '9999-12-31';
          const dateB = b.dueDate || '9999-12-31';
          if (dateA !== dateB) return dateA.localeCompare(dateB);
          return a.orderIndex - b.orderIndex;
        });
        setTasks(rows);
        tasksLoaded = true;
        finishIfReady();
      },
      (error) => {
        if (!cancelled) {
          tasksLoaded = true;
          finishIfReady();
          reportError(error, OperationType.LIST, tasksPath, 'Could not sync your tasks.');
        }
      }
    );

    const goalsPath = `users/${uid}/goals`;
    const goalsQuery = query(
      collection(db, goalsPath),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubGoals = onSnapshot(
      goalsQuery,
      (snapshot) => {
        if (cancelled) return;
        const rows: GoalItem[] = snapshot.docs.map((d) => {
          const raw = d.data() as Partial<GoalItem>;
          return {
            id: d.id,
            ownerId: raw.ownerId || uid,
            title: raw.title || '',
            description: raw.description || '',
            category: raw.category || 'academic',
            targetValue: raw.targetValue || 1,
            currentValue: raw.currentValue || 0,
            unit: raw.unit || 'steps',
            targetDate: raw.targetDate ?? null,
            milestones: Array.isArray(raw.milestones) ? raw.milestones : [],
            status: raw.status === 'completed' ? 'completed' : 'active',
            createdAt: raw.createdAt,
            updatedAt: raw.updatedAt,
          };
        });
        rows.sort((a, b) => {
          if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
          return a.title.localeCompare(b.title);
        });
        setGoals(rows);
        goalsLoaded = true;
        finishIfReady();
      },
      (error) => {
        if (!cancelled) {
          goalsLoaded = true;
          finishIfReady();
          reportError(error, OperationType.LIST, goalsPath, 'Could not sync your goals.');
        }
      }
    );

    return () => {
      cancelled = true;
      unsubCourses();
      unsubTasks();
      unsubGoals();
    };
  }, [authReady, uid, user, reportError]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      const message =
        code === 'auth/popup-blocked'
          ? 'Popup was blocked by your browser. Please allow popups for this site and try again.'
          : 'Could not sign in with Google right now. Please try again.';
      setSyncError(message);
      pushToast({ text: message, tone: 'error' });
    } finally {
      setSigningIn(false);
    }
  }, [pushToast]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      pushToast({ text: 'Could not sign out. Please refresh the page.', tone: 'error' });
    }
  }, [pushToast]);

  const seedSampleSemester = useCallback(async () => {
    if (!uid) return;
    if (profile?.sampleSeeded) {
      pushToast({ text: 'Sample semester items were already added.', tone: 'neutral' });
      return;
    }
    const sample = getSampleSemesterData();
    const batch = writeBatch(db);
    try {
      for (const course of sample.courses) {
        batch.set(doc(db, `users/${uid}/courses`, course.id), {
          ownerId: uid,
          code: course.code,
          name: course.name,
          instructor: course.instructor,
          colorKey: course.colorKey,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const task of sample.tasks) {
        batch.set(doc(db, `users/${uid}/tasks`, task.id), {
          ownerId: uid,
          title: task.title,
          notes: task.notes,
          kind: task.kind,
          status: task.status,
          priority: task.priority,
          courseId: task.courseId,
          dueDate: task.dueDate,
          estimatedMinutes: task.estimatedMinutes,
          subtasks: sanitizeSubtasks(task.subtasks),
          orderIndex: task.orderIndex,
          completedAt: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const goal of sample.goals) {
        batch.set(doc(db, `users/${uid}/goals`, goal.id), {
          ownerId: uid,
          title: goal.title,
          description: goal.description,
          category: goal.category,
          targetValue: goal.targetValue,
          currentValue: goal.currentValue,
          unit: goal.unit,
          targetDate: goal.targetDate,
          milestones: sanitizeMilestones(goal.milestones),
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.update(doc(db, 'users', uid), {
        sampleSeeded: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setProfile((prev) => (prev ? { ...prev, sampleSeeded: true } : prev));
      pushToast({ text: 'Added sample courses, assignments, and goals.', tone: 'success' });
    } catch (error) {
      reportError(error, OperationType.WRITE, `users/${uid}`, 'Could not add sample semester data.');
    }
  }, [uid, profile, pushToast, reportError]);

  const updateDailyStudyMinutes = useCallback(
    async (minutes: number) => {
      if (!uid) return;
      const safe = clampInt(minutes, LIMITS.DAILY_STUDY_MIN, LIMITS.DAILY_STUDY_MAX, 180);
      try {
        await updateDoc(doc(db, 'users', uid), {
          dailyStudyMinutes: safe,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) => (prev ? { ...prev, dailyStudyMinutes: safe } : prev));
      } catch (error) {
        reportError(error, OperationType.UPDATE, `users/${uid}`, 'Could not update study goal.');
      }
    },
    [uid, reportError]
  );

  const createCourse = useCallback(
    async (input: CreateCourseInput): Promise<string | null> => {
      if (!uid) return null;
      const code = cleanText(input.code.toUpperCase(), LIMITS.COURSE_CODE_MAX);
      const name = cleanText(input.name, LIMITS.COURSE_NAME_MAX);
      const instructor = cleanText(input.instructor || '', LIMITS.INSTRUCTOR_MAX);
      if (!code || !name) return null;
      const id = generateSafeId('course');
      const path = `users/${uid}/courses/${id}`;
      try {
        await setDoc(doc(db, `users/${uid}/courses`, id), {
          ownerId: uid,
          code,
          name,
          instructor,
          colorKey: input.colorKey,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast({ text: `Added ${code}.`, tone: 'success' });
        return id;
      } catch (error) {
        reportError(error, OperationType.CREATE, path, 'Could not save course.');
        return null;
      }
    },
    [uid, pushToast, reportError]
  );

  const updateCourse = useCallback(
    async (courseId: string, input: Partial<CreateCourseInput>) => {
      if (!uid) return;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (input.code !== undefined) {
        const code = cleanText(input.code.toUpperCase(), LIMITS.COURSE_CODE_MAX);
        if (!code) return;
        payload.code = code;
      }
      if (input.name !== undefined) {
        const name = cleanText(input.name, LIMITS.COURSE_NAME_MAX);
        if (!name) return;
        payload.name = name;
      }
      if (input.instructor !== undefined) {
        payload.instructor = cleanText(input.instructor, LIMITS.INSTRUCTOR_MAX);
      }
      if (input.colorKey !== undefined) {
        payload.colorKey = input.colorKey;
      }
      try {
        await updateDoc(doc(db, `users/${uid}/courses`, courseId), payload);
        pushToast({ text: 'Course updated.', tone: 'success' });
      } catch (error) {
        reportError(error, OperationType.UPDATE, `users/${uid}/courses/${courseId}`, 'Could not update course.');
      }
    },
    [uid, pushToast, reportError]
  );

  const deleteCourse = useCallback(
    async (courseId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, `users/${uid}/courses`, courseId));
        pushToast({ text: 'Course removed.', tone: 'neutral' });
      } catch (error) {
        reportError(error, OperationType.DELETE, `users/${uid}/courses/${courseId}`, 'Could not remove course.');
      }
    },
    [uid, pushToast, reportError]
  );

  const createTask = useCallback(
    async (input: CreateTaskInput): Promise<string | null> => {
      if (!uid) return null;
      const title = cleanText(input.title, LIMITS.TASK_TITLE_MAX);
      if (!title) return null;
      const id = generateSafeId('task');
      const status: TaskStatus = input.status || 'todo';
      const nextOrder = clampInt(
        tasks.length > 0 ? Math.max(...tasks.map((t) => t.orderIndex)) + 100 : 100,
        0,
        LIMITS.ORDER_INDEX_MAX,
        100
      );
      const path = `users/${uid}/tasks/${id}`;
      try {
        await setDoc(doc(db, `users/${uid}/tasks`, id), {
          ownerId: uid,
          title,
          notes: cleanText(input.notes || '', LIMITS.TASK_NOTES_MAX),
          kind: input.kind,
          status,
          priority: input.priority || 'medium',
          courseId: normalizeCourseId(input.courseId),
          dueDate: normalizeIsoDate(input.dueDate),
          estimatedMinutes: clampInt(
            input.estimatedMinutes ?? 30,
            LIMITS.TASK_MINUTES_MIN,
            LIMITS.TASK_MINUTES_MAX,
            30
          ),
          subtasks: sanitizeSubtasks(input.subtasks || []),
          orderIndex: nextOrder,
          completedAt: status === 'done' ? serverTimestamp() : null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast({
          text: input.kind === 'assignment' ? 'Assignment added.' : 'Activity added.',
          tone: 'success',
        });
        return id;
      } catch (error) {
        reportError(error, OperationType.CREATE, path, 'Could not save task.');
        return null;
      }
    },
    [uid, tasks, pushToast, reportError]
  );

  const updateTask = useCallback(
    async (taskId: string, input: UpdateTaskInput) => {
      if (!uid) return;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (input.title !== undefined) {
        const title = cleanText(input.title, LIMITS.TASK_TITLE_MAX);
        if (!title) return;
        payload.title = title;
      }
      if (input.notes !== undefined) payload.notes = cleanText(input.notes, LIMITS.TASK_NOTES_MAX);
      if (input.kind !== undefined) payload.kind = input.kind;
      if (input.priority !== undefined) payload.priority = input.priority;
      if (input.courseId !== undefined) payload.courseId = normalizeCourseId(input.courseId);
      if (input.dueDate !== undefined) payload.dueDate = normalizeIsoDate(input.dueDate);
      if (input.estimatedMinutes !== undefined) {
        payload.estimatedMinutes = clampInt(
          input.estimatedMinutes,
          LIMITS.TASK_MINUTES_MIN,
          LIMITS.TASK_MINUTES_MAX,
          30
        );
      }
      if (input.subtasks !== undefined) payload.subtasks = sanitizeSubtasks(input.subtasks);
      if (input.orderIndex !== undefined) {
        payload.orderIndex = clampInt(input.orderIndex, 0, LIMITS.ORDER_INDEX_MAX, 0);
      }
      if (input.status !== undefined) {
        payload.status = input.status;
        payload.completedAt = input.status === 'done' ? serverTimestamp() : null;
      }

      try {
        await updateDoc(doc(db, `users/${uid}/tasks`, taskId), payload);
      } catch (error) {
        reportError(error, OperationType.UPDATE, `users/${uid}/tasks/${taskId}`, 'Could not update task.');
      }
    },
    [uid, reportError]
  );

  const setTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus) => {
      if (!uid) return;
      const existingTask = tasks.find((t) => t.id === taskId);
      if (!existingTask || existingTask.status === status) return;
      const previousStatus = existingTask.status;
      try {
        await updateDoc(doc(db, `users/${uid}/tasks`, taskId), {
          status,
          completedAt: status === 'done' ? serverTimestamp() : null,
          updatedAt: serverTimestamp(),
        });
        if (status === 'done') {
          pushToast({
            text: existingTask.kind === 'assignment' ? 'Assignment marked submitted.' : 'Activity completed.',
            tone: 'success',
            undoLabel: 'Undo',
            onUndo: () => {
              void updateDoc(doc(db, `users/${uid}/tasks`, taskId), {
                status: previousStatus,
                completedAt: null,
                updatedAt: serverTimestamp(),
              });
            },
          });
        }
      } catch (error) {
        reportError(error, OperationType.UPDATE, `users/${uid}/tasks/${taskId}`, 'Could not move task.');
      }
    },
    [uid, tasks, pushToast, reportError]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (!uid) return;
      const snapshot = tasks.find((t) => t.id === taskId);
      try {
        await deleteDoc(doc(db, `users/${uid}/tasks`, taskId));
        if (snapshot) {
          pushToast({
            text: 'Item deleted.',
            tone: 'neutral',
            undoLabel: 'Undo',
            onUndo: () => {
              void setDoc(doc(db, `users/${uid}/tasks`, snapshot.id), {
                ownerId: uid,
                title: snapshot.title,
                notes: snapshot.notes,
                kind: snapshot.kind,
                status: snapshot.status,
                priority: snapshot.priority,
                courseId: snapshot.courseId,
                dueDate: snapshot.dueDate,
                estimatedMinutes: snapshot.estimatedMinutes,
                subtasks: sanitizeSubtasks(snapshot.subtasks),
                orderIndex: snapshot.orderIndex,
                completedAt: snapshot.status === 'done' ? serverTimestamp() : null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            },
          });
        }
      } catch (error) {
        reportError(error, OperationType.DELETE, `users/${uid}/tasks/${taskId}`, 'Could not delete task.');
      }
    },
    [uid, tasks, pushToast, reportError]
  );

  const createGoal = useCallback(
    async (input: CreateGoalInput): Promise<string | null> => {
      if (!uid) return null;
      const title = cleanText(input.title, LIMITS.GOAL_TITLE_MAX);
      const unit = cleanText(input.unit || 'steps', LIMITS.GOAL_UNIT_MAX);
      if (!title || !unit) return null;
      const targetValue = clampInt(input.targetValue, LIMITS.GOAL_VALUE_MIN, LIMITS.GOAL_VALUE_MAX, 10);
      const currentValue = clampInt(input.currentValue ?? 0, 0, LIMITS.GOAL_VALUE_MAX, 0);
      const id = generateSafeId('goal');
      const status: GoalStatus = currentValue >= targetValue ? 'completed' : 'active';
      try {
        await setDoc(doc(db, `users/${uid}/goals`, id), {
          ownerId: uid,
          title,
          description: cleanText(input.description || '', LIMITS.GOAL_DESC_MAX),
          category: input.category,
          targetValue,
          currentValue,
          unit,
          targetDate: normalizeIsoDate(input.targetDate),
          milestones: sanitizeMilestones(input.milestones || []),
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast({ text: 'Goal added.', tone: 'success' });
        return id;
      } catch (error) {
        reportError(error, OperationType.CREATE, `users/${uid}/goals/${id}`, 'Could not save goal.');
        return null;
      }
    },
    [uid, pushToast, reportError]
  );

  const updateGoal = useCallback(
    async (goalId: string, input: UpdateGoalInput) => {
      if (!uid) return;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (input.title !== undefined) {
        const title = cleanText(input.title, LIMITS.GOAL_TITLE_MAX);
        if (!title) return;
        payload.title = title;
      }
      if (input.description !== undefined) {
        payload.description = cleanText(input.description, LIMITS.GOAL_DESC_MAX);
      }
      if (input.category !== undefined) payload.category = input.category;
      if (input.targetValue !== undefined) {
        payload.targetValue = clampInt(input.targetValue, LIMITS.GOAL_VALUE_MIN, LIMITS.GOAL_VALUE_MAX, 1);
      }
      if (input.currentValue !== undefined) {
        payload.currentValue = clampInt(input.currentValue, 0, LIMITS.GOAL_VALUE_MAX, 0);
      }
      if (input.unit !== undefined) {
        const unit = cleanText(input.unit, LIMITS.GOAL_UNIT_MAX);
        if (unit) payload.unit = unit;
      }
      if (input.targetDate !== undefined) payload.targetDate = normalizeIsoDate(input.targetDate);
      if (input.milestones !== undefined) payload.milestones = sanitizeMilestones(input.milestones);
      if (input.status !== undefined) payload.status = input.status;

      try {
        await updateDoc(doc(db, `users/${uid}/goals`, goalId), payload);
      } catch (error) {
        reportError(error, OperationType.UPDATE, `users/${uid}/goals/${goalId}`, 'Could not update goal.');
      }
    },
    [uid, reportError]
  );

  const incrementGoalProgress = useCallback(
    async (goalId: string, delta: number) => {
      if (!uid) return;
      const target = goals.find((g) => g.id === goalId);
      if (!target) return;
      const nextValue = clampInt(target.currentValue + delta, 0, LIMITS.GOAL_VALUE_MAX, target.currentValue);
      if (nextValue === target.currentValue) return;
      const nextStatus: GoalStatus = nextValue >= target.targetValue ? 'completed' : 'active';
      try {
        await updateDoc(doc(db, `users/${uid}/goals`, goalId), {
          currentValue: nextValue,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        if (nextStatus === 'completed' && target.status !== 'completed') {
          pushToast({ text: `Goal reached: ${target.title}`, tone: 'success' });
        }
      } catch (error) {
        reportError(error, OperationType.UPDATE, `users/${uid}/goals/${goalId}`, 'Could not update goal progress.');
      }
    },
    [uid, goals, pushToast, reportError]
  );

  const deleteGoal = useCallback(
    async (goalId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, `users/${uid}/goals`, goalId));
        pushToast({ text: 'Goal removed.', tone: 'neutral' });
      } catch (error) {
        reportError(error, OperationType.DELETE, `users/${uid}/goals/${goalId}`, 'Could not remove goal.');
      }
    },
    [uid, pushToast, reportError]
  );

  const value = useMemo<TaskFlowContextValue>(
    () => ({
      user,
      profile,
      authReady,
      dataLoading,
      signingIn,
      syncError,
      courses,
      tasks,
      goals,
      toasts,
      dismissToast,
      pushToast,
      signInWithGoogle,
      signOutUser,
      seedSampleSemester,
      updateDailyStudyMinutes,
      createCourse,
      updateCourse,
      deleteCourse,
      createTask,
      updateTask,
      setTaskStatus,
      deleteTask,
      createGoal,
      updateGoal,
      incrementGoalProgress,
      deleteGoal,
    }),
    [
      user,
      profile,
      authReady,
      dataLoading,
      signingIn,
      syncError,
      courses,
      tasks,
      goals,
      toasts,
      dismissToast,
      pushToast,
      signInWithGoogle,
      signOutUser,
      seedSampleSemester,
      updateDailyStudyMinutes,
      createCourse,
      updateCourse,
      deleteCourse,
      createTask,
      updateTask,
      setTaskStatus,
      deleteTask,
      createGoal,
      updateGoal,
      incrementGoalProgress,
      deleteGoal,
    ]
  );

  return <TaskFlowContext.Provider value={value}>{children}</TaskFlowContext.Provider>;
}

export function useTaskFlow(): TaskFlowContextValue {
  const ctx = useContext(TaskFlowContext);
  if (!ctx) throw new Error('useTaskFlow must be used within TaskFlowProvider');
  return ctx;
}
