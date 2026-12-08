import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { mergeWorkoutBackups } from "../core/mergeBackup";
import { resolveNewAchievements } from "../core/gamification";
import { calculateUpdatedStreak, reconcileStreakAfterMissedDay } from "../core/streak";
import { normalizeFitnessGoal } from "../core/fitnessGoal";
import { effectiveWeeklyPlan, weeklyOffensive } from "../core/weeklyTraining";
import {
  addExerciseToTemplateWithWeight,
  checkInTodayWorkout,
  clearTemplateExercises,
  createExerciseLibraryItem,
  createTemplate,
  createTodayWorkoutIfMissing,
  createWorkoutForDate,
  deleteTemplate,
  deleteTemplateExercise,
  exportBackupPayload,
  getAchievements,
  getAllSessions,
  getExerciseLibrary,
  getProfile,
  getRecentErrors,
  getWorkoutReminderSettings,
  getCloudSyncPendingToken,
  isCloudSyncInitialized,
  markCloudSyncInitialized,
  clearCloudSyncPending,
  markCloudSyncPending,
  getThemePreference,
  getLanguagePreference,
  saveThemePreference,
  saveLanguagePreference,
  getWeeklyTrainingPlans,
  saveWeeklyTrainingPlan as persistWeeklyTrainingPlan,
  getScheduleMode,
  getSuggestedTemplatesForDate,
  getTemplateExercises,
  getTemplates,
  getTodayTemplate,
  getTodayWorkout,
  getTodayWorkouts,
  importBackupPayload,
  insertAchievement,
  logError,
  reorderTemplate,
  rescheduleWorkout,
  resetLocalData,
  seedDemoData,
  saveExerciseExecution,
  setWorkoutReminderSettings as saveWorkoutReminderSettings,
  setScheduleMode,
  setWorkoutIntensity,
  setTemplateActive,
  setTemplateExerciseActive,
  updateProfileDisplayName,
  updateProfileDetails,
  updateProfileStreak,
  updateTemplate,
  updateTemplateExercise
} from "../db/database";
import { applyWorkoutReminderSchedule, sendMotivationalNotification } from "../services/notifications";
import {
  getCurrentAuthUser,
  getUserProfile,
  sendPasswordResetEmail,
  signInWithEmail,
  signOutCloud,
  signUpWithEmail
} from "../services/auth";
import { pullBackup, pushBackup } from "../services/cloudBackup";
import {
  Achievement,
  AppLanguage,
  AppTheme,
  AuthUser,
  ExerciseLibraryItem,
  FitnessGoal,
  MuscleGroup,
  SignUpInput,
  TemplateExercise,
  UserProfile,
  Weekday,
  ExerciseSetLog,
  WorkoutReminderSettings,
  WorkoutScheduleMode,
  WorkoutTemplate,
  WorkoutWithExercises
} from "../types";
import { WeeklyTrainingChoice, WeeklyTrainingPlan } from "../types";

type AppContextData = {
  weeklyTrainingPlans: WeeklyTrainingPlan[];
  saveWeeklyTrainingPlan: (choice: WeeklyTrainingChoice) => Promise<void>;
  loading: boolean;
  theme: AppTheme;
  language: AppLanguage;
  currentWorkout: WorkoutWithExercises | null;
  todayWorkouts: WorkoutWithExercises[];
  sessions: WorkoutWithExercises[];
  profile: UserProfile | null;
  achievements: Achievement[];
  errors: { id: string; category: string; message: string; createdAtIso: string }[];
  templates: WorkoutTemplate[];
  todayTemplate: WorkoutTemplate | null;
  todayTemplateExercises: TemplateExercise[];
  exerciseLibrary: ExerciseLibraryItem[];
  authUser: AuthUser | null;
  scheduleMode: WorkoutScheduleMode;
  workoutReminderSettings: WorkoutReminderSettings;
  suggestedTemplatesToday: WorkoutTemplate[];
  bootstrap: () => Promise<void>;
  ensureTodayWorkout: () => Promise<void>;
  createWorkoutFromTemplate: (templateId?: string | null) => Promise<void>;
  moveWorkoutToDate: (sessionId: string, dateIso: string) => Promise<void>;
  isDemo: boolean;
  enterDemoProfile: () => Promise<void>;
  saveExercise: (params: { exerciseId: string; weightKg: number; setLogs: ExerciseSetLog[]; anxietyLevel: number | null; isCompleted: boolean }) => Promise<void>;
  doCheckIn: (translate: (key: string) => string, sessionId?: string, intensity?: number | null) => Promise<Achievement[]>;
  setTheme: (theme: AppTheme) => void;
  setLanguage: (language: AppLanguage) => void;
  setWorkoutScheduleMode: (mode: WorkoutScheduleMode) => Promise<void>;
  createExerciseLibrary: (name: string, imageKey: string) => Promise<void>;
  saveTemplate: (params: {
    name: string;
    muscleGroup: string;
    assignedWeekdays: Weekday[];
    orderIndex?: number;
    exercises: Array<{ exerciseName: string; repScheme: string; defaultWeightLabel: string; imageKey: string; targetMuscle?: MuscleGroup | null }>;
  }) => Promise<void>;
  moveTemplate: (templateId: string, direction: "up" | "down") => Promise<void>;
  saveTemplateEdit: (params: {
    templateId: string;
    name: string;
    muscleGroup: string;
    assignedWeekdays: Weekday[];
    updatedExercises: Array<{ exerciseId: string; exerciseName: string; repScheme: string; defaultWeightLabel: string; imageKey: string; targetMuscle: MuscleGroup | null }>;
    newExercises: Array<{ exerciseName: string; repScheme: string; defaultWeightLabel: string; imageKey: string; targetMuscle: MuscleGroup | null }>;
  }) => Promise<void>;
  deleteTemplateById: (templateId: string) => Promise<void>;
  addExerciseToTemplateById: (params: {
    templateId: string;
    exerciseName: string;
    repScheme: string;
    defaultWeightLabel: string;
    imageKey: string;
    targetMuscle?: MuscleGroup | null;
  }) => Promise<void>;
  deleteTemplateExerciseById: (exerciseId: string) => Promise<void>;
  setTemplateActiveById: (templateId: string, isActive: boolean) => Promise<void>;
  setTemplateExerciseActiveById: (exerciseId: string, isActive: boolean) => Promise<void>;
  fetchTemplateExercises: (templateId: string, includeInactive?: boolean) => Promise<TemplateExercise[]>;
  signUp: (payload: SignUpInput) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  recoverPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  syncStatus: CloudSyncStatus;
  cloudDataRevision: number;
  requestCloudSync: () => void;
  restoreBackupNow: () => Promise<boolean>;
  updateWorkoutReminderSettings: (settings: WorkoutReminderSettings) => Promise<void>;
  updateProfile: (params: {
    displayName?: string;
    fullName?: string | null;
    age?: number | null;
    heightCm?: number | null;
    weightKg?: number | null;
    goal?: FitnessGoal | null;
  }) => Promise<void>;
};

export type CloudSyncStatus = "local" | "pending" | "syncing" | "synced";

const AppContext = createContext<AppContextData | undefined>(undefined);
const DEFAULT_WORKOUT_REMINDER_SETTINGS: WorkoutReminderSettings = {
  enabled: false,
  hour: 20,
  minute: 0,
  weekdays: [1, 2, 3, 4, 5]
};

export const DEMO_USER: AuthUser = { id: "demo", email: "perfil.teste@fitgamify.demo" };
const DEMO_PROFILE_KEY = "fitgamify-demo-profile";

function isDemoUserId(userId: string | null | undefined) {
  return userId === DEMO_USER.id;
}

async function isDemoProfileActive() {
  try {
    return (await AsyncStorage.getItem(DEMO_PROFILE_KEY)) === "1";
  } catch {
    return false;
  }
}

/** No web, `?demo` na URL abre direto o perfil de teste (link do portfólio). */
function consumeDemoUrlFlag() {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("demo")) return false;
    url.searchParams.delete("demo");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    return true;
  } catch {
    return false;
  }
}

function todayIso() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function newCloudSyncToken() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function calculateIntensityFromSetLogs(setLogs: ExerciseSetLog[]) {
  const values = setLogs
    .map((item) => {
      if (item.difficulty === "easy") {
        return 3;
      }
      if (item.difficulty === "medium") {
        return 6;
      }
      if (item.difficulty === "hard") {
        return 9;
      }
      return null;
    })
    .filter((item): item is 3 | 6 | 9 => item !== null);

  if (values.length === 0) {
    return null;
  }
  return values.reduce((acc, item) => acc + item, 0) / values.length;
}

function areWorkoutReminderSettingsEqual(a: WorkoutReminderSettings, b: WorkoutReminderSettings) {
  if (a.enabled !== b.enabled || a.hour !== b.hour || a.minute !== b.minute) {
    return false;
  }
  if (a.weekdays.length !== b.weekdays.length) {
    return false;
  }
  for (let index = 0; index < a.weekdays.length; index += 1) {
    if (a.weekdays[index] !== b.weekdays[index]) {
      return false;
    }
  }
  return true;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const deviceTheme = useColorScheme();
  const [loading, setLoading] = useState(true);
  const [theme, setThemeValue] = useState<AppTheme>(deviceTheme === "dark" ? "dark" : "light");
  const [language, setLanguageValue] = useState<AppLanguage>("pt-BR");
  const [currentWorkout, setCurrentWorkout] = useState<WorkoutWithExercises | null>(null);
  const [todayWorkouts, setTodayWorkouts] = useState<WorkoutWithExercises[]>([]);
  const [sessions, setSessions] = useState<WorkoutWithExercises[]>([]);
  const [weeklyTrainingPlans, setWeeklyTrainingPlans] = useState<WeeklyTrainingPlan[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [errors, setErrors] = useState<{ id: string; category: string; message: string; createdAtIso: string }[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [todayTemplate, setTodayTemplate] = useState<WorkoutTemplate | null>(null);
  const [todayTemplateExercises, setTodayTemplateExercises] = useState<TemplateExercise[]>([]);
  const [exerciseLibrary, setExerciseLibrary] = useState<ExerciseLibraryItem[]>([]);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [scheduleMode, setScheduleModeState] = useState<WorkoutScheduleMode>("sequence");
  const [workoutReminderSettings, setWorkoutReminderSettingsState] = useState<WorkoutReminderSettings>(
    DEFAULT_WORKOUT_REMINDER_SETTINGS
  );
  const [suggestedTemplatesToday, setSuggestedTemplatesToday] = useState<WorkoutTemplate[]>([]);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>("local");
  const [cloudDataRevision, setCloudDataRevision] = useState(0);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoringBackupRef = useRef(false);
  const trackedDayRef = useRef(todayIso());
  const authUserRef = useRef<AuthUser | null>(null);
  const syncAttemptInFlightRef = useRef(false);
  const syncFailureLoggedRef = useRef(false);
  const syncMarkerWritesRef = useRef<Promise<void>>(Promise.resolve());
  const remoteBackupPullInFlightRef = useRef(false);
  const remoteBackupPullFailureLoggedRef = useRef(false);
  const retryDelayRef = useRef(5000);
  const queueSyncAttemptRef = useRef<(delayMs?: number, reconcileRemote?: boolean) => void>(() => undefined);
  const remoteBackupPullRef = useRef<(userId: string) => Promise<void>>(async () => undefined);
  authUserRef.current = authUser;

  const runCloudSyncAttempt = useCallback(async (userId: string): Promise<"clean" | "pending" | "failed" | "busy"> => {
    if (syncAttemptInFlightRef.current || remoteBackupPullInFlightRef.current) return "busy";
    if (restoringBackupRef.current) return "pending";
    syncAttemptInFlightRef.current = true;
    try {
      const token = await getCloudSyncPendingToken(userId);
      if (!token) {
        if (authUserRef.current?.id === userId) setSyncStatus("synced");
        return "clean";
      }
      if (authUserRef.current?.id === userId) setSyncStatus("syncing");
      const payload = await exportBackupPayload(userId);
      if (restoringBackupRef.current) return "pending";
      await pushBackup(userId, payload);
      await markCloudSyncInitialized(userId);
      const cleared = await clearCloudSyncPending(userId, token);
      if (cleared) syncFailureLoggedRef.current = false;
      if (authUserRef.current?.id === userId) setSyncStatus(cleared ? "synced" : "pending");
      return cleared ? "clean" : "pending";
    } catch (error) {
      if (!syncFailureLoggedRef.current) {
        const message = error instanceof Error ? error.message : "Falha na sincronização automática.";
        await logError("auto-sync", message).catch(() => undefined);
        syncFailureLoggedRef.current = true;
      }
      if (authUserRef.current?.id === userId) setSyncStatus("pending");
      return "failed";
    } finally {
      syncAttemptInFlightRef.current = false;
    }
  }, []);

  const queueCloudSyncAttempt = useCallback((delayMs = 0, reconcileRemote = false) => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => {
      syncTimer.current = null;
      const userId = authUserRef.current?.id;
      if (!userId || isDemoUserId(userId)) return;
      void runCloudSyncAttempt(userId).then((result) => {
        if (result === "clean") {
          if (reconcileRemote) {
            void remoteBackupPullRef.current(userId);
          } else {
            retryDelayRef.current = 5000;
          }
        } else if (result === "pending") {
          queueSyncAttemptRef.current(1000, reconcileRemote);
        } else if (result === "busy") {
          queueSyncAttemptRef.current(500, reconcileRemote);
        } else {
          const delay = retryDelayRef.current;
          retryDelayRef.current = Math.min(delay * 2, 300_000);
          queueSyncAttemptRef.current(delay, reconcileRemote);
        }
      });
    }, delayMs);
  }, [runCloudSyncAttempt]);
  queueSyncAttemptRef.current = queueCloudSyncAttempt;

  const scheduleSync = useCallback((delayMs = 2000) => {
    const userId = authUserRef.current?.id;
    if (!userId || isDemoUserId(userId) || restoringBackupRef.current) return;
    const token = newCloudSyncToken();
    setSyncStatus("pending");
    syncMarkerWritesRef.current = syncMarkerWritesRef.current
      .catch(() => undefined)
      .then(() => markCloudSyncPending(userId, token));
    void syncMarkerWritesRef.current.then(() => {
      if (authUserRef.current?.id === userId && !restoringBackupRef.current) {
        setSyncStatus("pending");
        queueSyncAttemptRef.current(delayMs);
      }
    }).catch((error) => {
      const message = error instanceof Error ? error.message : "Não foi possível registrar a pendência de sincronização.";
      void logError("sync-pending", message).catch(() => undefined);
      if (authUserRef.current?.id === userId) setSyncStatus("pending");
      queueSyncAttemptRef.current(retryDelayRef.current);
    });
  }, []);

  const applyExerciseUpdate = useCallback(
    (params: { exerciseId: string; weightKg: number; setLogs: ExerciseSetLog[]; anxietyLevel: number | null; isCompleted: boolean }) => {
      const intensity = calculateIntensityFromSetLogs(params.setLogs);
      const updateWorkout = (workout: WorkoutWithExercises) => ({
        ...workout,
        exercises: workout.exercises.map((exercise) =>
          exercise.id === params.exerciseId
            ? {
                ...exercise,
                weightKg: params.weightKg,
                setLogs: params.setLogs,
                anxietyLevel: params.anxietyLevel,
                isCompleted: params.isCompleted,
                intensity: intensity ?? exercise.intensity
              }
            : exercise
        )
      });

      setTodayWorkouts((prev) =>
        prev.map((session) => (session.exercises.some((exercise) => exercise.id === params.exerciseId) ? updateWorkout(session) : session))
      );
      setCurrentWorkout((prev) =>
        prev && prev.exercises.some((exercise) => exercise.id === params.exerciseId) ? updateWorkout(prev) : prev
      );
      setSessions((prev) =>
        prev.map((session) => (session.exercises.some((exercise) => exercise.id === params.exerciseId) ? updateWorkout(session) : session))
      );
    },
    []
  );

  const refreshAll = useCallback(async () => {
    const [
      today,
      todaySessions,
      allSessions,
      userProfile,
      unlockedAchievements,
      recentErrors,
      currentScheduleMode,
      reminderSettings,
      templatesList,
      todayTemplateData,
      library,
      sessionUser,
      todaySuggestions
    ] = await Promise.all([
      getTodayWorkout(),
      getTodayWorkouts(),
      getAllSessions(),
      getProfile(),
      getAchievements(),
      getRecentErrors(),
      getScheduleMode(),
      getWorkoutReminderSettings(),
      getTemplates(),
      getTodayTemplate(),
      getExerciseLibrary(),
      isDemoProfileActive().then((demo) => (demo ? DEMO_USER : getCurrentAuthUser())),
      getSuggestedTemplatesForDate(todayIso())
    ]);
    const ownerId = sessionUser?.id ?? "local";
    const [weeklyPlans, storedTheme, storedLanguage, localTheme, localLanguage] = await Promise.all([
      getWeeklyTrainingPlans(ownerId),
      getThemePreference(ownerId),
      getLanguagePreference(ownerId),
      sessionUser ? getThemePreference("local") : Promise.resolve(null),
      sessionUser ? getLanguagePreference("local") : Promise.resolve(null)
    ]);
    let resolvedTheme = storedTheme;
    let resolvedLanguage = storedLanguage;
    if (sessionUser && !storedTheme && localTheme) {
      resolvedTheme = localTheme;
      await saveThemePreference(sessionUser.id, localTheme);
      await markCloudSyncPending(sessionUser.id, newCloudSyncToken());
    }
    if (sessionUser && !storedLanguage && localLanguage) {
      resolvedLanguage = localLanguage;
      await saveLanguagePreference(sessionUser.id, localLanguage);
      await markCloudSyncPending(sessionUser.id, newCloudSyncToken());
    }

    const resolvedStreak = effectiveWeeklyPlan(weeklyPlans)
      ? weeklyOffensive(weeklyPlans, allSessions).days
      : reconcileStreakAfterMissedDay(userProfile.currentStreak, userProfile.lastCheckInAtIso, new Date());
    const resolvedProfile =
      resolvedStreak === userProfile.currentStreak ? userProfile : { ...userProfile, currentStreak: resolvedStreak };

    if (resolvedStreak !== userProfile.currentStreak) {
      await updateProfileStreak(userProfile.id, resolvedStreak, userProfile.lastCheckInAtIso);
    }

    setCurrentWorkout(today);
    setTodayWorkouts(todaySessions);
    setSessions(allSessions);
    setWeeklyTrainingPlans(weeklyPlans);
    setProfile(resolvedProfile);
    setAchievements(unlockedAchievements);
    setErrors(recentErrors);
    setScheduleModeState(currentScheduleMode);
    setWorkoutReminderSettingsState((current) =>
      areWorkoutReminderSettingsEqual(current, reminderSettings) ? current : reminderSettings
    );
    setTemplates(templatesList);
    setTodayTemplate(todayTemplateData.template);
    setTodayTemplateExercises(todayTemplateData.exercises);
    setExerciseLibrary(library);
    setAuthUser(sessionUser);
    setSuggestedTemplatesToday(todaySuggestions);
    if (resolvedTheme) setThemeValue(resolvedTheme);
    if (resolvedLanguage) setLanguageValue(resolvedLanguage);
  }, []);

  const pullRemoteWorkouts = useCallback(async (userId: string) => {
    if (isDemoUserId(userId) || remoteBackupPullInFlightRef.current || restoringBackupRef.current) return;
    remoteBackupPullInFlightRef.current = true;
    try {
      await syncMarkerWritesRef.current.catch(() => undefined);
      if (authUserRef.current?.id !== userId) return;
      if (await getCloudSyncPendingToken(userId)) {
        setSyncStatus("pending");
        queueSyncAttemptRef.current(0, true);
        return;
      }

      setSyncStatus("syncing");
      const remoteBackup = await pullBackup(userId);
      if (!remoteBackup) {
        retryDelayRef.current = 5000;
        remoteBackupPullFailureLoggedRef.current = false;
        if (authUserRef.current?.id === userId) setSyncStatus("synced");
        return;
      }

      const localBackup = await exportBackupPayload(userId);
      const mergedBackup = mergeWorkoutBackups(localBackup, remoteBackup);
      const localWorkoutsById = new Map(localBackup.workouts.map((workout) => [workout.id, workout]));
      const workoutsChanged = mergedBackup.workouts.some((workout) => {
        const localWorkout = localWorkoutsById.get(workout.id);
        return !localWorkout || JSON.stringify(localWorkout) !== JSON.stringify(workout);
      });
      if (!workoutsChanged) {
        retryDelayRef.current = 5000;
        remoteBackupPullFailureLoggedRef.current = false;
        if (authUserRef.current?.id === userId) setSyncStatus("synced");
        return;
      }

      await syncMarkerWritesRef.current.catch(() => undefined);
      if (await getCloudSyncPendingToken(userId)) {
        setSyncStatus("pending");
        queueSyncAttemptRef.current(0, true);
        return;
      }
      if (authUserRef.current?.id !== userId) return;

      // Merge by workout ID before importing so API records and local-only sessions both survive.
      await importBackupPayload(mergedBackup, userId);
      await refreshAll();
      setCloudDataRevision((current) => current + 1);
      retryDelayRef.current = 5000;
      remoteBackupPullFailureLoggedRef.current = false;
      if (authUserRef.current?.id === userId) setSyncStatus("synced");
    } catch (error) {
      if (!remoteBackupPullFailureLoggedRef.current) {
        const message = error instanceof Error ? error.message : "Falha ao atualizar treinos da nuvem.";
        await logError("auto-pull", message).catch(() => undefined);
        remoteBackupPullFailureLoggedRef.current = true;
      }
      if (authUserRef.current?.id === userId) {
        setSyncStatus("pending");
        const delay = retryDelayRef.current;
        retryDelayRef.current = Math.min(delay * 2, 300_000);
        queueSyncAttemptRef.current(delay, true);
      }
    } finally {
      remoteBackupPullInFlightRef.current = false;
    }
  }, [refreshAll]);
  remoteBackupPullRef.current = pullRemoteWorkouts;

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      if (consumeDemoUrlFlag() && !(await isDemoProfileActive()) && !(await getCurrentAuthUser().catch(() => null))) {
        await seedDemoData();
        await AsyncStorage.setItem(DEMO_PROFILE_KEY, "1");
      }
      await refreshAll();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro desconhecido";
      await logError("bootstrap", message);
    } finally {
      setLoading(false);
    }
  }, [refreshAll]);

  useEffect(() => {
    void applyWorkoutReminderSchedule(workoutReminderSettings, language);
  }, [language, workoutReminderSettings]);

  const refreshIfDayChanged = useCallback(async () => {
    const currentDayIso = todayIso();
    if (trackedDayRef.current === currentDayIso) {
      return;
    }
    await refreshAll();
    trackedDayRef.current = currentDayIso;
  }, [refreshAll]);

  useEffect(() => {
    const appStateSubscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void refreshIfDayChanged();
        queueSyncAttemptRef.current(0, true);
      }
    });
    const handleOnline = () => queueSyncAttemptRef.current(0, true);
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
    }
    const dayCheckInterval = setInterval(() => {
      void refreshIfDayChanged();
    }, 60_000);

    return () => {
      appStateSubscription.remove();
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
      }
      clearInterval(dayCheckInterval);
    };
  }, [refreshIfDayChanged]);

  const activeUserId = authUser?.id;
  useEffect(() => {
    retryDelayRef.current = 5000;
    syncFailureLoggedRef.current = false;
    if (!activeUserId || isDemoUserId(activeUserId)) {
      setSyncStatus("local");
      return;
    }
    let active = true;
    void (async () => {
      const token = await getCloudSyncPendingToken(activeUserId);
      if (!active) return;
      if (token) {
        setSyncStatus("pending");
        queueSyncAttemptRef.current(0, true);
        return;
      }
      if (!(await isCloudSyncInitialized(activeUserId))) {
        await markCloudSyncPending(activeUserId, newCloudSyncToken());
        await markCloudSyncInitialized(activeUserId);
        if (active) {
          setSyncStatus("pending");
          queueSyncAttemptRef.current(0, true);
        }
        return;
      }
      if (active) {
        setSyncStatus("synced");
        queueSyncAttemptRef.current(0, true);
      }
    })().catch((error) => {
      const message = error instanceof Error ? error.message : "Falha ao consultar sincronização pendente.";
      void logError("sync-status", message).catch(() => undefined);
      if (active) setSyncStatus("pending");
    });
    return () => { active = false; };
  }, [activeUserId]);

  const updateTheme = useCallback((nextTheme: AppTheme) => {
    setThemeValue(nextTheme);
    const ownerId = authUserRef.current?.id ?? "local";
    void saveThemePreference(ownerId, nextTheme).then(() => {
      if (authUserRef.current?.id === ownerId) scheduleSync();
    }).catch((error) => {
      const message = error instanceof Error ? error.message : "Falha ao salvar o tema.";
      void logError("save-theme", message).catch(() => undefined);
    });
  }, [scheduleSync]);

  const updateLanguage = useCallback((nextLanguage: AppLanguage) => {
    setLanguageValue(nextLanguage);
    const ownerId = authUserRef.current?.id ?? "local";
    void saveLanguagePreference(ownerId, nextLanguage).then(() => {
      if (authUserRef.current?.id === ownerId) scheduleSync();
    }).catch((error) => {
      const message = error instanceof Error ? error.message : "Falha ao salvar o idioma.";
      void logError("save-language", message).catch(() => undefined);
    });
  }, [scheduleSync]);

  const requestCloudSync = useCallback(() => scheduleSync(), [scheduleSync]);

  const restoreBackupNow = useCallback(async () => {
    if (!authUser || isDemoUserId(authUser.id)) {
      throw new Error("Voce precisa estar logado para restaurar backup.");
    }
    if (syncTimer.current) {
      clearTimeout(syncTimer.current);
      syncTimer.current = null;
    }
    restoringBackupRef.current = true;
    let restored = false;
    try {
      const backup = await pullBackup(authUser.id);
      if (!backup) {
        await markCloudSyncPending(authUser.id, newCloudSyncToken());
        await markCloudSyncInitialized(authUser.id);
        setSyncStatus("pending");
        return false;
      }
      await importBackupPayload(backup, authUser.id);
      await markCloudSyncInitialized(authUser.id);
      const pendingToken = await getCloudSyncPendingToken(authUser.id);
      if (pendingToken) await clearCloudSyncPending(authUser.id, pendingToken);
      await refreshAll();
      setCloudDataRevision((current) => current + 1);
      setSyncStatus("synced");
      retryDelayRef.current = 5000;
      restored = true;
      return true;
    } finally {
      restoringBackupRef.current = false;
      if (!restored && authUserRef.current?.id === authUser.id) queueSyncAttemptRef.current(0);
    }
  }, [authUser, refreshAll]);

  const updateWorkoutReminderSettings = useCallback(async (settings: WorkoutReminderSettings) => {
    await saveWorkoutReminderSettings(settings);
    const refreshed = await getWorkoutReminderSettings();
    setWorkoutReminderSettingsState(refreshed);
    scheduleSync();
  }, [scheduleSync]);

  const syncAfterChange = useCallback(async () => {
    scheduleSync();
  }, [scheduleSync]);

  const ensureTodayWorkout = useCallback(async () => {
    try {
      await createTodayWorkoutIfMissing();
      await refreshAll();
      await syncAfterChange();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao criar treino";
      await logError("ensure-workout", message);
      setErrors(await getRecentErrors());
    }
  }, [refreshAll, syncAfterChange]);

  const createWorkoutFromTemplate = useCallback(
    async (templateId?: string | null) => {
      try {
        await createWorkoutForDate(todayIso(), templateId);
        await refreshAll();
        await syncAfterChange();
      } catch (error) {
        const message = error instanceof Error ? error.message : "Falha ao adicionar treino";
        await logError("create-workout", message);
        setErrors(await getRecentErrors());
      }
    },
    [refreshAll, syncAfterChange]
  );

  const moveWorkoutToDate = useCallback(
    async (sessionId: string, dateIso: string) => {
      try {
        await rescheduleWorkout(sessionId, dateIso);
        await refreshAll();
        await syncAfterChange();
      } catch (error) {
        const message = error instanceof Error ? error.message : "Falha ao reagendar treino";
        await logError("reschedule-workout", message);
        setErrors(await getRecentErrors());
      }
    },
    [refreshAll, syncAfterChange]
  );

  const enterDemoProfile = useCallback(async () => {
    await seedDemoData();
    await AsyncStorage.setItem(DEMO_PROFILE_KEY, "1");
    await refreshAll();
  }, [refreshAll]);

  const saveExercise = useCallback(
    async (params: { exerciseId: string; weightKg: number; setLogs: ExerciseSetLog[]; anxietyLevel: number | null; isCompleted: boolean }) => {
      try {
        await saveExerciseExecution(params.exerciseId, {
          weightKg: params.weightKg,
          setLogs: params.setLogs,
          anxietyLevel: params.anxietyLevel,
          isCompleted: params.isCompleted
        });
        applyExerciseUpdate(params);
        scheduleSync();
      } catch (error) {
        const message = error instanceof Error ? error.message : "Falha ao salvar exercicio";
        await logError("save-exercise", message);
        setErrors(await getRecentErrors());
      }
    },
    [applyExerciseUpdate, scheduleSync]
  );

  const doCheckIn = useCallback(
    async (translate: (key: string) => string, sessionId?: string, intensity?: number | null) => {
      const targetWorkout = sessionId ? todayWorkouts.find((item) => item.id === sessionId) ?? null : currentWorkout;
      if (!targetWorkout || !profile || targetWorkout.checkedInAtIso) {
        return [];
      }

      const nowIso = new Date().toISOString();

      try {
        if (intensity != null) {
          await setWorkoutIntensity(targetWorkout.id, intensity);
        }
        await checkInTodayWorkout(targetWorkout.id);
        const updatedSessions = sessions.map((session) =>
          session.id === targetWorkout.id ? { ...session, checkedInAtIso: nowIso } : session
        );
        const delta = calculateUpdatedStreak(profile.lastCheckInAtIso, new Date());
        const nextStreak = effectiveWeeklyPlan(weeklyTrainingPlans)
          ? weeklyOffensive(weeklyTrainingPlans, updatedSessions).days
          : delta === -1 ? 1 : profile.currentStreak + delta;
        await updateProfileStreak(profile.id, nextStreak, nowIso);
        setSessions(updatedSessions);
        setTodayWorkouts((prev) =>
          prev.map((session) => (session.id === targetWorkout.id ? { ...session, checkedInAtIso: nowIso } : session))
        );
        setCurrentWorkout((prev) => (prev && prev.id === targetWorkout.id ? { ...prev, checkedInAtIso: nowIso } : prev));
        setProfile({ ...profile, currentStreak: nextStreak, lastCheckInAtIso: nowIso });

        const unlocked = new Set(achievements.map((entry) => entry.code));
        const newOnes = resolveNewAchievements({
          completedSessions: updatedSessions,
          currentStreak: nextStreak,
          unlockedCodes: unlocked,
          t: translate
        });

        if (newOnes.length > 0) {
          for (const item of newOnes) {
            await insertAchievement(item);
          }
          setAchievements((prev) =>
            [...newOnes, ...prev].sort((a, b) => b.unlockedAtIso.localeCompare(a.unlockedAtIso))
          );
        }

        void sendMotivationalNotification(translate);
        scheduleSync();
        return newOnes;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Falha no check-in";
        await logError("checkin", message);
        setErrors(await getRecentErrors());
        return [];
      }
    },
    [achievements, currentWorkout, profile, scheduleSync, sessions, todayWorkouts, weeklyTrainingPlans]
  );

  const setWorkoutScheduleMode = useCallback(
    async (mode: WorkoutScheduleMode) => {
      await setScheduleMode(mode);
      await refreshAll();
      await syncAfterChange();
    },
    [refreshAll, syncAfterChange]
  );

  const createExerciseLibrary = useCallback(
    async (name: string, imageKey: string) => {
      if (!name.trim()) {
        throw new Error("Informe o nome do exercicio.");
      }
      await createExerciseLibraryItem(name, imageKey || "dumbbell");
      setExerciseLibrary(await getExerciseLibrary());
      await syncAfterChange();
    },
    [syncAfterChange]
  );

  const saveTemplate = useCallback(
    async (params: {
      name: string;
      muscleGroup: string;
      assignedWeekdays: Weekday[];
      orderIndex?: number;
      exercises: Array<{ exerciseName: string; repScheme: string; defaultWeightLabel: string; imageKey: string; targetMuscle?: MuscleGroup | null }>;
    }) => {
      const templateId = await createTemplate(params.name, params.muscleGroup, params.assignedWeekdays, params.orderIndex);
      await clearTemplateExercises(templateId);

      for (const item of params.exercises) {
        if (!item.exerciseName.trim()) {
          continue;
        }
        await addExerciseToTemplateWithWeight(
          templateId,
          item.exerciseName,
          item.repScheme,
          item.defaultWeightLabel,
          item.imageKey || "dumbbell",
          item.targetMuscle ?? null
        );
      }

      await refreshAll();
      await syncAfterChange();
    },
    [refreshAll, syncAfterChange]
  );

  const moveTemplate = useCallback(
    async (templateId: string, direction: "up" | "down") => {
      await reorderTemplate(templateId, direction);
      await refreshAll();
      await syncAfterChange();
    },
    [refreshAll, syncAfterChange]
  );

  const saveTemplateEdit = useCallback(
    async (params: {
      templateId: string;
      name: string;
      muscleGroup: string;
      assignedWeekdays: Weekday[];
      updatedExercises: Array<{ exerciseId: string; exerciseName: string; repScheme: string; defaultWeightLabel: string; imageKey: string; targetMuscle: MuscleGroup | null }>;
      newExercises: Array<{ exerciseName: string; repScheme: string; defaultWeightLabel: string; imageKey: string; targetMuscle: MuscleGroup | null }>;
    }) => {
      await updateTemplate(params.templateId, params.name, params.muscleGroup, params.assignedWeekdays);
      for (const exercise of params.updatedExercises) {
        await updateTemplateExercise(exercise.exerciseId, {
          exerciseName: exercise.exerciseName,
          repScheme: exercise.repScheme,
          defaultWeightLabel: exercise.defaultWeightLabel,
          imageKey: exercise.imageKey,
          targetMuscle: exercise.targetMuscle
        });
      }
      for (const exercise of params.newExercises) {
        await addExerciseToTemplateWithWeight(
          params.templateId,
          exercise.exerciseName,
          exercise.repScheme,
          exercise.defaultWeightLabel,
          exercise.imageKey,
          exercise.targetMuscle
        );
      }
      await refreshAll();
      await syncAfterChange();
    },
    [refreshAll, syncAfterChange]
  );

  const deleteTemplateById = useCallback(
    async (templateId: string) => {
      await deleteTemplate(templateId);
      await refreshAll();
      await syncAfterChange();
    },
    [refreshAll, syncAfterChange]
  );

  const addExerciseToTemplateById = useCallback(
    async (params: {
      templateId: string;
      exerciseName: string;
      repScheme: string;
      defaultWeightLabel: string;
      imageKey: string;
        targetMuscle?: MuscleGroup | null;
    }) => {
      await addExerciseToTemplateWithWeight(
        params.templateId,
        params.exerciseName,
        params.repScheme,
        params.defaultWeightLabel,
        params.imageKey || "dumbbell",
        params.targetMuscle ?? null
      );
      await refreshAll();
      await syncAfterChange();
    },
    [refreshAll, syncAfterChange]
  );

  const deleteTemplateExerciseById = useCallback(
    async (exerciseId: string) => {
      await deleteTemplateExercise(exerciseId);
      await refreshAll();
      await syncAfterChange();
    },
    [refreshAll, syncAfterChange]
  );

  const setTemplateActiveById = useCallback(
    async (templateId: string, isActive: boolean) => {
      await setTemplateActive(templateId, isActive);
      await refreshAll();
      await syncAfterChange();
    },
    [refreshAll, syncAfterChange]
  );

  const setTemplateExerciseActiveById = useCallback(
    async (exerciseId: string, isActive: boolean) => {
      await setTemplateExerciseActive(exerciseId, isActive);
      await refreshAll();
      await syncAfterChange();
    },
    [refreshAll, syncAfterChange]
  );

  const fetchTemplateExercises = useCallback(async (templateId: string, includeInactive = false) => {
    return getTemplateExercises(templateId, includeInactive);
  }, []);

  const signUp = useCallback(async (payload: SignUpInput) => {
    await signUpWithEmail(payload);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const user = await signInWithEmail(email.trim(), password);
      const localChangesPending = Boolean(await getCloudSyncPendingToken(user.id));
      let shouldUploadLocal = localChangesPending;
      if (!localChangesPending) {
        const cloudProfile = await getUserProfile(user.id);
        if (cloudProfile) {
          const local = await getProfile();
          await updateProfileDetails(local.id, {
            displayName: cloudProfile.fullName || email.split("@")[0] || "Atleta",
            fullName: cloudProfile.fullName ?? null,
            age: cloudProfile.age ?? null,
            heightCm: cloudProfile.heightCm ?? null,
            weightKg: cloudProfile.weightKg ?? null
          });
        } else {
          await updateProfileDisplayName((await getProfile()).id, email.split("@")[0] || "Atleta");
        }
        const backup = await pullBackup(user.id);
        if (backup) {
          await importBackupPayload(backup, user.id);
          setCloudDataRevision((current) => current + 1);
        } else {
          await markCloudSyncPending(user.id, newCloudSyncToken());
          shouldUploadLocal = true;
        }
      }
      await markCloudSyncInitialized(user.id);
      await refreshAll();
      if (shouldUploadLocal) setSyncStatus("pending");
    },
    [refreshAll]
  );

  const recoverPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(email.trim());
  }, []);

  const signOut = useCallback(async () => {
    if (syncTimer.current) {
      clearTimeout(syncTimer.current);
      syncTimer.current = null;
    }
    if (isDemoUserId(authUserRef.current?.id)) {
      // Sair do perfil de teste apaga os dados de demonstração deste navegador/aparelho.
      await AsyncStorage.removeItem(DEMO_PROFILE_KEY);
      await resetLocalData();
      setAuthUser(null);
      await refreshAll();
      return;
    }
    await signOutCloud();
    setAuthUser(null);
  }, [refreshAll]);

  const updateProfile = useCallback(
    async (params: {
      displayName?: string;
      fullName?: string | null;
      age?: number | null;
      heightCm?: number | null;
      weightKg?: number | null;
      goal?: FitnessGoal | null;
    }) => {
      const local = await getProfile();
      const normalizedGoal =
        params.goal === undefined ? undefined : params.goal == null ? null : normalizeFitnessGoal(params.goal);
      const payload = { ...params, goal: normalizedGoal };
      await updateProfileDetails(local.id, payload);
      setProfile((current) => {
        if (!current) {
          return current;
        }
        return {
          ...current,
          displayName: payload.displayName ?? current.displayName,
          fullName: payload.fullName ?? current.fullName,
          age: payload.age ?? current.age,
          heightCm: payload.heightCm ?? current.heightCm,
          weightKg: payload.weightKg ?? current.weightKg,
          goal: payload.goal === undefined ? current.goal : payload.goal
        };
      });
      await refreshAll();
      await syncAfterChange();
    },
    [refreshAll, syncAfterChange]
  );

  const saveWeeklyTrainingPlan = useCallback(async (choice: WeeklyTrainingChoice) => {
    if (!authUser) throw new Error("Entre na sua conta para definir a meta semanal.");
    await persistWeeklyTrainingPlan(choice, new Date(), authUser.id);
    await refreshAll();
    scheduleSync();
  }, [authUser, refreshAll, scheduleSync]);

  const value = useMemo<AppContextData>(
    () => ({
      weeklyTrainingPlans,
      saveWeeklyTrainingPlan,
      loading,
      theme,
      language,
      currentWorkout,
      todayWorkouts,
      sessions,
      profile,
      achievements,
      errors,
      templates,
      todayTemplate,
      todayTemplateExercises,
      exerciseLibrary,
      authUser,
      scheduleMode,
      workoutReminderSettings,
      suggestedTemplatesToday,
      syncStatus,
      cloudDataRevision,
      requestCloudSync,
      bootstrap,
      ensureTodayWorkout,
      createWorkoutFromTemplate,
      moveWorkoutToDate,
      isDemo: isDemoUserId(authUser?.id),
      enterDemoProfile,
      saveExercise,
      doCheckIn,
      setTheme: updateTheme,
      setLanguage: updateLanguage,
      setWorkoutScheduleMode,
      createExerciseLibrary,
      saveTemplate,
      moveTemplate,
      saveTemplateEdit,
      deleteTemplateById,
      addExerciseToTemplateById,
      deleteTemplateExerciseById,
      setTemplateActiveById,
      setTemplateExerciseActiveById,
      fetchTemplateExercises,
      signUp,
      signIn,
      recoverPassword,
      signOut,
      restoreBackupNow,
      updateWorkoutReminderSettings,
      updateProfile
    }),
    [
      weeklyTrainingPlans,
      saveWeeklyTrainingPlan,
      loading,
      theme,
      language,
      currentWorkout,
      todayWorkouts,
      sessions,
      profile,
      achievements,
      errors,
      templates,
      todayTemplate,
      todayTemplateExercises,
      exerciseLibrary,
      authUser,
      scheduleMode,
      workoutReminderSettings,
      suggestedTemplatesToday,
      syncStatus,
      cloudDataRevision,
      requestCloudSync,
      bootstrap,
      ensureTodayWorkout,
      createWorkoutFromTemplate,
      moveWorkoutToDate,
      enterDemoProfile,
      saveExercise,
      doCheckIn,
      updateTheme,
      updateLanguage,
      setWorkoutScheduleMode,
      createExerciseLibrary,
      saveTemplate,
      moveTemplate,
      saveTemplateEdit,
      deleteTemplateById,
      addExerciseToTemplateById,
      deleteTemplateExerciseById,
      setTemplateActiveById,
      setTemplateExerciseActiveById,
      fetchTemplateExercises,
      signUp,
      signIn,
      recoverPassword,
      signOut,
      restoreBackupNow,
      updateWorkoutReminderSettings,
      updateProfile
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppContext precisa estar dentro de AppProvider");
  }
  return context;
}
