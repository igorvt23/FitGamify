import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore, type Transaction } from "firebase-admin/firestore";

import { joinBackup, splitBackup, validateChunkCount } from "../core/backupChunks";
import { isMuscleGroup } from "../core/muscleTraining";
import { CloudBackupPayload, Exercise, ExerciseSetLog, WorkoutWithExercises } from "../types";

type JsonObject = Record<string, unknown>;
type JarvisRequest = IncomingMessage & { body?: unknown };
type JarvisResponse = ServerResponse & {
  status: (code: number) => JarvisResponse;
  json: (value: unknown) => void;
};

const FIREBASE_PROJECT_ID = "fitgamify-d83c5";
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_EXERCISES = 50;
const MAX_SETS_PER_EXERCISE = 30;
const API_PREFIX = "/api/jarvis";
const REWRITE_PATH_PARAM = "__jarvis_path";

class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sendJson(response: JarvisResponse, status: number, value: unknown) {
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store, max-age=0");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Vary", "Authorization");
  response.status(status).json(value);
}

function bearerIsValid(header: string | string[] | undefined, expected: string) {
  if (typeof header !== "string") return false;
  const match = /^Bearer ([A-Za-z0-9._~-]+)$/.exec(header);
  if (!match) return false;
  const providedHash = createHash("sha256").update(match[1], "utf8").digest();
  const expectedHash = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(providedHash, expectedHash);
}

function requireConfiguration() {
  const token = process.env.JARVIS_API_TOKEN;
  const ownerUid = process.env.JARVIS_OWNER_UID;
  if (!token || token.length < 64 || !ownerUid || !/^[A-Za-z0-9_-]{1,128}$/.test(ownerUid)) {
    throw new ApiError(503, "API JARVIS sem configuração válida no servidor.");
  }
  return { token, ownerUid };
}

let firestore: Firestore | undefined;
function getAdminFirestore() {
  if (firestore) return firestore;
  const rawCredentials = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawCredentials) throw new ApiError(503, "API JARVIS sem credencial Firebase configurada.");

  let credentials: { project_id?: string; client_email?: string; private_key?: string };
  try {
    credentials = JSON.parse(rawCredentials) as typeof credentials;
  } catch {
    throw new ApiError(503, "Credencial Firebase do servidor inválida.");
  }
  if (credentials.project_id !== FIREBASE_PROJECT_ID || !credentials.client_email || !credentials.private_key) {
    throw new ApiError(503, "Credencial Firebase não corresponde ao projeto FitGamify.");
  }

  const app = getApps().find((item) => item.name === "fitgamify-jarvis") ?? initializeApp({
    credential: cert({
      projectId: credentials.project_id,
      clientEmail: credentials.client_email,
      privateKey: credentials.private_key.replace(/\\n/g, "\n")
    }),
    projectId: FIREBASE_PROJECT_ID
  }, "fitgamify-jarvis");
  firestore = getFirestore(app);
  return firestore;
}

function validateDate(value: unknown, label: string): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ApiError(400, `${label} deve usar o formato YYYY-MM-DD.`);
  }
  const parsed = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, `${label} não é uma data válida.`);
  }
  return value;
}

function validateWorkoutId(value: string) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(value)) throw new ApiError(400, "ID de treino inválido.");
  return value;
}

function requireText(value: unknown, label: string, maxLength: number, allowEmpty = false) {
  if (typeof value !== "string") throw new ApiError(400, `${label} deve ser texto.`);
  const normalized = value.trim();
  if ((!allowEmpty && !normalized) || normalized.length > maxLength) {
    throw new ApiError(400, `${label} deve ter entre ${allowEmpty ? 0 : 1} e ${maxLength} caracteres.`);
  }
  return normalized;
}

function parseRepScheme(value: unknown): { repScheme: string; setLogs: ExerciseSetLog[] } {
  const repScheme = typeof value === "string" && value.trim() ? value.trim() : "4x10";
  if (repScheme.length > 80) throw new ApiError(400, "rep_scheme excede 80 caracteres.");
  const segments = repScheme.split(",");
  const setLogs: ExerciseSetLog[] = [];
  for (const segment of segments) {
    const match = /^(\d{1,2})x(\d{1,3})$/.exec(segment.trim());
    if (!match) throw new ApiError(400, "rep_scheme deve usar o formato 4x10 ou 1x15,2x12.");
    const count = Number(match[1]);
    const reps = Number(match[2]);
    if (count < 1 || reps < 1 || reps > 100 || setLogs.length + count > MAX_SETS_PER_EXERCISE) {
      throw new ApiError(400, `Cada exercício pode ter até ${MAX_SETS_PER_EXERCISE} séries e 100 repetições por série.`);
    }
    for (let index = 0; index < count; index += 1) setLogs.push({ targetReps: reps, actualReps: null, difficulty: null });
  }
  return { repScheme, setLogs };
}

function normalizeSetLogs(value: unknown, fallback: ExerciseSetLog[]): ExerciseSetLog[] {
  if (value === undefined) return fallback;
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_SETS_PER_EXERCISE) {
    throw new ApiError(400, `sets deve conter de 1 a ${MAX_SETS_PER_EXERCISE} séries.`);
  }
  return value.map((entry, index) => {
    if (!isObject(entry) || !Number.isInteger(entry.target_reps) || Number(entry.target_reps) < 1 || Number(entry.target_reps) > 100) {
      throw new ApiError(400, `Série ${index + 1}: target_reps inválido.`);
    }
    const actual = entry.actual_reps;
    if (actual !== undefined && actual !== null && (!Number.isInteger(actual) || Number(actual) < 0 || Number(actual) > 1000)) {
      throw new ApiError(400, `Série ${index + 1}: actual_reps inválido.`);
    }
    const difficulty = entry.difficulty ?? null;
    if (difficulty !== null && !["easy", "medium", "hard"].includes(String(difficulty))) {
      throw new ApiError(400, `Série ${index + 1}: difficulty deve ser easy, medium, hard ou null.`);
    }
    return {
      targetReps: Number(entry.target_reps),
      actualReps: actual == null ? null : Number(actual),
      difficulty: difficulty as ExerciseSetLog["difficulty"]
    };
  });
}

function repSchemeFor(setLogs: ExerciseSetLog[]) {
  const groups: Array<{ reps: number; count: number }> = [];
  for (const item of setLogs) {
    const last = groups[groups.length - 1];
    if (last?.reps === item.targetReps) last.count += 1;
    else groups.push({ reps: item.targetReps, count: 1 });
  }
  return groups.map((group) => `${group.count}x${group.reps}`).join(",");
}

function normalizeExercises(value: unknown, existingExercises: Exercise[] = []): Exercise[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_EXERCISES) {
    throw new ApiError(400, `exercises deve conter de 1 a ${MAX_EXERCISES} exercícios.`);
  }
  const existingById = new Map(existingExercises.map((item) => [item.id, item]));
  const usedIds = new Set<string>();
  return value.map((entry, index) => {
    if (!isObject(entry)) throw new ApiError(400, `Exercício ${index + 1} inválido.`);
    assertAllowedFields(entry, ["id", "name", "rep_scheme", "weight_kg", "planned_weight_kg", "intensity", "anxiety_level", "target_muscle", "image_key", "is_completed", "sets"]);
    const name = requireText(entry.name, `exercises[${index}].name`, 100);
    const scheme = parseRepScheme(entry.rep_scheme);
    const setLogs = normalizeSetLogs(entry.sets, scheme.setLogs);
    if (entry.sets !== undefined && entry.rep_scheme !== undefined && repSchemeFor(setLogs) !== scheme.repScheme) {
      throw new ApiError(400, `Exercício ${index + 1}: rep_scheme não corresponde às séries.`);
    }
    const weight = entry.weight_kg === undefined ? 0 : entry.weight_kg;
    const plannedWeight = entry.planned_weight_kg === undefined ? weight : entry.planned_weight_kg;
    const intensity = entry.intensity === undefined ? 5 : entry.intensity;
    if (typeof weight !== "number" || typeof plannedWeight !== "number" ||
        ![weight, plannedWeight].every((number) => Number.isFinite(number) && number >= 0 && number <= 1000)) {
      throw new ApiError(400, `Exercício ${index + 1}: peso inválido.`);
    }
    if (typeof intensity !== "number" || !Number.isFinite(intensity) || intensity < 0 || intensity > 10) {
      throw new ApiError(400, `Exercício ${index + 1}: intensity deve ficar entre 0 e 10.`);
    }
    const targetMuscle = entry.target_muscle == null ? null : entry.target_muscle;
    if (targetMuscle !== null && (typeof targetMuscle !== "string" || !isMuscleGroup(targetMuscle))) {
      throw new ApiError(400, `Exercício ${index + 1}: target_muscle inválido.`);
    }
    const imageKey = entry.image_key === undefined ? "dumbbell" : requireText(entry.image_key, `exercises[${index}].image_key`, 100);
    const isCompleted = entry.is_completed === undefined ? setLogs.every((item) => item.actualReps !== null) : entry.is_completed;
    if (typeof isCompleted !== "boolean") throw new ApiError(400, `Exercício ${index + 1}: is_completed deve ser booleano.`);
    const anxietyLevel = entry.anxiety_level ?? null;
    if (anxietyLevel !== null && (!Number.isInteger(anxietyLevel) || Number(anxietyLevel) < 0 || Number(anxietyLevel) > 10)) {
      throw new ApiError(400, `Exercício ${index + 1}: anxiety_level deve ficar entre 0 e 10 ou ser null.`);
    }
    let id: string = randomUUID();
    if (entry.id !== undefined) {
      if (typeof entry.id !== "string" || !existingById.has(entry.id) || usedIds.has(entry.id)) {
        throw new ApiError(400, `Exercício ${index + 1}: id não pertence a este treino.`);
      }
      id = entry.id;
    }
    usedIds.add(id);
    return {
      id,
      name,
      repScheme: entry.rep_scheme === undefined ? repSchemeFor(setLogs) : scheme.repScheme,
      plannedWeightKg: plannedWeight,
      weightKg: weight,
      intensity,
      anxietyLevel: anxietyLevel == null ? null : Number(anxietyLevel),
      isCompleted,
      imageKey,
      setLogs,
      targetMuscle: targetMuscle as Exercise["targetMuscle"]
    };
  });
}

function assertAllowedFields(body: JsonObject, allowed: string[]) {
  const unknown = Object.keys(body).find((key) => !allowed.includes(key));
  if (unknown) throw new ApiError(400, `Campo não aceito: ${unknown}.`);
}

export function normalizeCreateWorkout(value: unknown, sessionIndex: number, now = new Date().toISOString()): WorkoutWithExercises {
  if (!isObject(value)) throw new ApiError(400, "O body deve ser um objeto JSON.");
  assertAllowedFields(value, ["date", "type", "exercises", "duration_minutes", "notes"]);
  const dateIso = validateDate(value.date, "date");
  const type = requireText(value.type, "type", 100);
  const durationMinutes = value.duration_minutes;
  if (typeof durationMinutes !== "number" || !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440) {
    throw new ApiError(400, "duration_minutes deve ser um inteiro entre 1 e 1440.");
  }
  const notes = value.notes === undefined ? "" : requireText(value.notes, "notes", 2000, true);
  return {
    id: randomUUID(),
    dateIso,
    sessionIndex,
    checkedInAtIso: null,
    templateId: null,
    templateName: type,
    muscleGroup: null,
    notes,
    type,
    durationMinutes,
    isActive: true,
    updatedAtIso: now,
    exercises: normalizeExercises(value.exercises)
  };
}

export function applyWorkoutPatch(workout: WorkoutWithExercises, value: unknown, now = new Date().toISOString()): WorkoutWithExercises {
  validateWorkoutPatchInput(value);
  if (!isObject(value)) throw new ApiError(400, "O body deve ser um objeto JSON.");
  if (workout.isActive === false) throw new ApiError(409, "Treino inativo não pode ser alterado.");

  const updated: WorkoutWithExercises = { ...workout, updatedAtIso: now };
  if (Object.prototype.hasOwnProperty.call(value, "date")) updated.dateIso = validateDate(value.date, "date");
  if (Object.prototype.hasOwnProperty.call(value, "type")) {
    updated.type = requireText(value.type, "type", 100);
    updated.templateName = updated.type;
  }
  if (Object.prototype.hasOwnProperty.call(value, "duration_minutes")) {
    const duration = value.duration_minutes;
    if (typeof duration !== "number" || !Number.isInteger(duration) || duration < 1 || duration > 1440) {
      throw new ApiError(400, "duration_minutes deve ser um inteiro entre 1 e 1440.");
    }
    updated.durationMinutes = duration;
  }
  if (Object.prototype.hasOwnProperty.call(value, "notes")) updated.notes = requireText(value.notes, "notes", 2000, true);
  if (Object.prototype.hasOwnProperty.call(value, "exercises")) updated.exercises = normalizeExercises(value.exercises, workout.exercises);
  if (Object.prototype.hasOwnProperty.call(value, "is_active")) {
    if (value.is_active !== false) throw new ApiError(400, "A API só permite inativar dados; is_active deve ser false.");
    updated.isActive = false;
  }
  return updated;
}

function validateWorkoutPatchInput(value: unknown): asserts value is JsonObject {
  if (!isObject(value)) throw new ApiError(400, "O body deve ser um objeto JSON.");
  assertAllowedFields(value, ["date", "type", "exercises", "duration_minutes", "notes", "is_active"]);
  if (Object.keys(value).length === 0) throw new ApiError(400, "Informe ao menos um campo para atualizar.");
  if (Object.prototype.hasOwnProperty.call(value, "date")) validateDate(value.date, "date");
  if (Object.prototype.hasOwnProperty.call(value, "type")) requireText(value.type, "type", 100);
  if (Object.prototype.hasOwnProperty.call(value, "duration_minutes")) {
    const duration = value.duration_minutes;
    if (typeof duration !== "number" || !Number.isInteger(duration) || duration < 1 || duration > 1440) {
      throw new ApiError(400, "duration_minutes deve ser um inteiro entre 1 e 1440.");
    }
  }
  if (Object.prototype.hasOwnProperty.call(value, "notes")) requireText(value.notes, "notes", 2000, true);
  if (Object.prototype.hasOwnProperty.call(value, "is_active") && value.is_active !== false) {
    throw new ApiError(400, "A API só permite inativar dados; is_active deve ser false.");
  }
  if (Object.prototype.hasOwnProperty.call(value, "exercises")) {
    if (!Array.isArray(value.exercises)) throw new ApiError(400, "exercises deve ser uma lista.");
    const withoutIds = value.exercises.map((entry) => {
      if (!isObject(entry)) return entry;
      if (entry.id !== undefined && (typeof entry.id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(entry.id))) {
        throw new ApiError(400, "ID de exercício inválido.");
      }
      const exercise = { ...entry };
      delete exercise.id;
      return exercise;
    });
    normalizeExercises(withoutIds);
  }
}

function requestBody(request: JarvisRequest) {
  let body = request.body;
  if (Buffer.isBuffer(body)) body = body.toString("utf8");
  if (typeof body === "string") {
    if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) throw new ApiError(413, "Body excede o limite de 1 MiB.");
    try { body = JSON.parse(body); } catch { throw new ApiError(400, "Body JSON inválido."); }
  }
  if (!isObject(body)) throw new ApiError(400, "Envie um body JSON válido.");
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) throw new ApiError(413, "Body excede o limite de 1 MiB.");
  return body;
}

async function readBackup(transaction: Transaction, database: Firestore, ownerUid: string) {
  const reference = database.collection("user_backups").doc(ownerUid);
  const manifest = await transaction.get(reference);
  if (!manifest.exists) throw new ApiError(409, "O backup do FitGamify ainda não foi sincronizado.");
  const data = manifest.data();
  if (data?.format !== 1) throw new ApiError(500, "Formato do backup FitGamify não suportado.");
  const chunkCount = validateChunkCount(data.chunkCount);
  const chunks = await Promise.all(Array.from({ length: chunkCount }, (_, index) =>
    transaction.get(reference.collection("chunks").doc(String(index)))
  ));
  try {
    return { reference, chunkCount, payload: joinBackup(chunks.map((chunk) => chunk.exists ? chunk.data()?.content : undefined)) };
  } catch {
    throw new ApiError(500, "Backup FitGamify incompleto ou inválido.");
  }
}

async function readSnapshot(database: Firestore, ownerUid: string) {
  return database.runTransaction(async (transaction) => (await readBackup(transaction, database, ownerUid)).payload);
}

async function updateSnapshot<T>(database: Firestore, ownerUid: string, update: (payload: CloudBackupPayload) => T) {
  return database.runTransaction(async (transaction) => {
    const current = await readBackup(transaction, database, ownerUid);
    const result = update(current.payload);
    let chunks: string[];
    try { chunks = splitBackup(current.payload); }
    catch { throw new ApiError(413, "Backup excederia o limite de 4 MiB; nenhum dado foi alterado."); }
    chunks.forEach((content, index) => transaction.set(current.reference.collection("chunks").doc(String(index)), { content }));
    for (let index = chunks.length; index < current.chunkCount; index += 1) {
      transaction.delete(current.reference.collection("chunks").doc(String(index)));
    }
    transaction.set(current.reference, {
      format: 1,
      chunkCount: chunks.length,
      updatedAtIso: new Date().toISOString()
    });
    return result;
  });
}

function workoutResponse(workout: WorkoutWithExercises) {
  return {
    id: workout.id,
    date: workout.dateIso,
    type: workout.type ?? workout.templateName ?? workout.muscleGroup ?? "Treino",
    duration_minutes: workout.durationMinutes ?? null,
    notes: workout.notes ?? "",
    is_active: workout.isActive !== false,
    checked_in_at: workout.checkedInAtIso,
    updated_at: workout.updatedAtIso ?? null,
    exercises: workout.exercises.map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      rep_scheme: exercise.repScheme,
      planned_weight_kg: exercise.plannedWeightKg,
      weight_kg: exercise.weightKg,
      intensity: exercise.intensity,
      anxiety_level: exercise.anxietyLevel,
      is_completed: exercise.isCompleted,
      image_key: exercise.imageKey,
      target_muscle: exercise.targetMuscle ?? null,
      sets: exercise.setLogs.map((set) => ({
        target_reps: set.targetReps,
        actual_reps: set.actualReps,
        difficulty: set.difficulty
      }))
    }))
  };
}

function workoutRange(url: URL) {
  const from = validateDate(url.searchParams.get("from"), "from");
  const to = validateDate(url.searchParams.get("to"), "to");
  if (from > to) throw new ApiError(400, "from deve ser anterior ou igual a to.");
  const rangeDays = (Date.parse(to + "T00:00:00.000Z") - Date.parse(from + "T00:00:00.000Z")) / 86400000;
  if (rangeDays > 366) throw new ApiError(400, "O intervalo máximo é de 367 dias.");
  const includeInactiveParam = url.searchParams.get("include_inactive");
  if (includeInactiveParam !== null && includeInactiveParam !== "true" && includeInactiveParam !== "false") {
    throw new ApiError(400, "include_inactive deve ser true ou false.");
  }
  return { from, to, includeInactive: includeInactiveParam === "true" };
}

function listWorkouts(payload: CloudBackupPayload, range: ReturnType<typeof workoutRange>) {
  const workouts = payload.workouts
    .filter((workout) => workout.dateIso >= range.from && workout.dateIso <= range.to && (range.includeInactive || workout.isActive !== false))
    .sort((first, second) => first.dateIso.localeCompare(second.dateIso) || first.sessionIndex - second.sessionIndex)
    .map(workoutResponse);
  return { workouts };
}

function exerciseList(payload: CloudBackupPayload) {
  const items = new Map<string, { id: string; name: string; image_key: string; target_muscle: string | null; source: string }>();
  const add = (id: string, name: string, imageKey: string, targetMuscle: string | null | undefined, source: string) => {
    const key = name.trim().toLocaleLowerCase("pt-BR");
    if (!key || items.has(key)) return;
    items.set(key, { id, name, image_key: imageKey, target_muscle: targetMuscle ?? null, source });
  };
  payload.exerciseLibrary.forEach((item) => add(item.id, item.name, item.imageKey, null, "library"));
  payload.templateExercises.forEach((item) => add(item.id, item.exerciseName, item.imageKey, item.targetMuscle, "template"));
  payload.workouts.filter((workout) => workout.isActive !== false)
    .forEach((workout) => workout.exercises.forEach((item) => add(item.id, item.name, item.imageKey, item.targetMuscle, "history")));
  return { exercises: [...items.values()].sort((first, second) => first.name.localeCompare(second.name, "pt-BR")) };
}

function monthStats(payload: CloudBackupPayload, month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new ApiError(400, "month deve usar o formato YYYY-MM.");
  const active = payload.workouts.filter((workout) => workout.isActive !== false);
  const monthlyWorkouts = active.filter((workout) => workout.dateIso.slice(0, 7) === month);
  const now = Date.now();
  const allXpDays = new Set<string>();
  const monthlyXpDays = new Set<string>();
  for (const workout of active) {
    const time = Date.parse(workout.checkedInAtIso ?? "");
    if (!Number.isFinite(time) || time > now) continue;
    const day = new Date(time).toISOString().slice(0, 10);
    allXpDays.add(day);
    if (day.slice(0, 7) === month) monthlyXpDays.add(day);
  }
  const totalXp = allXpDays.size * 100;
  return {
    month,
    workouts: monthlyWorkouts.length,
    checked_in_workouts: monthlyWorkouts.filter((workout) => Boolean(workout.checkedInAtIso)).length,
    duration_minutes: monthlyWorkouts.reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0),
    xp_earned: monthlyXpDays.size * 100,
    total_xp: totalXp,
    level: Math.floor(totalXp / 500) + 1,
    level_progress: (totalXp % 500) / 500,
    goal: payload.profile?.goal ?? null,
    weekly_goals: (payload.weeklyTrainingPlans ?? [])
      .filter((plan) => plan.weekStart.slice(0, 7) === month)
      .map((plan) => ({ week_start: plan.weekStart, mode: plan.mode, days_per_week: plan.daysPerWeek, weekdays: plan.weekdays }))
  };
}

async function readJsonPayload(database: Firestore, ownerUid: string) {
  return readSnapshot(database, ownerUid);
}

async function routeRequest(request: JarvisRequest, response: JarvisResponse, url: URL, ownerUid: string) {
  const path = url.pathname.replace(/\/$/, "").slice(API_PREFIX.length).split("/").filter(Boolean);
  const method = request.method ?? "GET";

  if (path[0] === "workouts" && method === "DELETE") {
    response.setHeader("Allow", path.length === 2 ? "GET, PATCH" : "GET, POST");
    throw new ApiError(405, "Exclusão não é permitida. Use PATCH com is_active=false para inativar.");
  }
  const validShape = (path[0] === "workouts" && (path.length === 1 || path.length === 2)) ||
    ((path[0] === "exercises" || path[0] === "stats") && path.length === 1);
  if (!validShape) {
    throw new ApiError(404, "Rota JARVIS não encontrada.");
  }
  const allowedMethods = path[0] === "workouts" ? (path.length === 1 ? ["GET", "POST"] : ["GET", "PATCH"]) : ["GET"];
  response.setHeader("Allow", allowedMethods.join(", "));
  if (!allowedMethods.includes(method)) throw new ApiError(405, "Método HTTP não permitido para esta rota.");

  const workoutId = path[0] === "workouts" && path.length === 2 ? validateWorkoutId(path[1]) : null;
  const range = path[0] === "workouts" && method === "GET" && path.length === 1 ? workoutRange(url) : null;
  const month = path[0] === "stats" ? url.searchParams.get("month") ?? "" : null;
  if (month !== null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new ApiError(400, "month deve usar o formato YYYY-MM.");

  let body: JsonObject | null = null;
  let createDraft: WorkoutWithExercises | null = null;
  if ((path[0] === "workouts" && path.length === 1 && method === "POST") ||
      (path[0] === "workouts" && path.length === 2 && method === "PATCH")) {
    if (!request.headers["content-type"]?.toLowerCase().includes("application/json")) {
      throw new ApiError(415, "Content-Type deve ser application/json.");
    }
    body = requestBody(request);
    if (method === "POST") createDraft = normalizeCreateWorkout(body, 0);
    else validateWorkoutPatchInput(body);
  }

  const database = getAdminFirestore();

  if (path[0] === "workouts" && path.length === 1 && method === "GET" && range) {
    const payload = await readJsonPayload(database, ownerUid);
    return sendJson(response, 200, listWorkouts(payload, range));
  }
  if (path.length === 1 && path[0] === "workouts" && method === "POST") {
    const workout = await updateSnapshot(database, ownerUid, (payload) => {
      const draft = createDraft as WorkoutWithExercises;
      const sameDate = payload.workouts.filter((item) => item.dateIso === draft.dateIso);
      const created = { ...draft, sessionIndex: sameDate.reduce((max, item) => Math.max(max, item.sessionIndex), -1) + 1 };
      payload.workouts.push(created);
      return created;
    });
    return sendJson(response, 201, { workout: workoutResponse(workout) });
  }
  if (path[0] === "workouts" && path.length === 2 && workoutId) {
    if (method === "GET") {
      const payload = await readJsonPayload(database, ownerUid);
      const workout = payload.workouts.find((item) => item.id === workoutId);
      if (!workout) throw new ApiError(404, "Treino não encontrado.");
      return sendJson(response, 200, { workout: workoutResponse(workout) });
    }
    const workout = await updateSnapshot(database, ownerUid, (payload) => {
      const index = payload.workouts.findIndex((item) => item.id === workoutId);
      if (index < 0) throw new ApiError(404, "Treino não encontrado.");
      const updated = applyWorkoutPatch(payload.workouts[index], body);
      payload.workouts[index] = updated;
      return updated;
    });
    return sendJson(response, 200, { workout: workoutResponse(workout) });
  }
  if (path.length === 1 && path[0] === "exercises" && method === "GET") {
    const payload = await readJsonPayload(database, ownerUid);
    return sendJson(response, 200, exerciseList(payload));
  }
  if (path.length === 1 && path[0] === "stats" && method === "GET") {
    const payload = await readJsonPayload(database, ownerUid);
    return sendJson(response, 200, { stats: monthStats(payload, month ?? "") });
  }
  throw new ApiError(404, "Rota JARVIS não encontrada.");
}

/**
 * O Vercel (fora do Next.js) não casa catch-all com mais de um segmento, então o
 * vercel.json reescreve /api/jarvis/<caminho> para /api/jarvis?__jarvis_path=<caminho>.
 * Aqui o caminho original é reconstruído, aceite a requisição chegue reescrita ou não.
 */
export function resolveJarvisUrl(rawUrl: string) {
  const url = new URL(rawUrl, "https://fitgamify.vercel.app");
  const rewrittenPath = url.searchParams.get(REWRITE_PATH_PARAM);
  url.searchParams.delete(REWRITE_PATH_PARAM);
  if (rewrittenPath !== null) {
    const cleanPath = rewrittenPath.split("/").filter(Boolean).join("/");
    url.pathname = `${API_PREFIX}/${cleanPath}`;
  }
  return url;
}

export async function handleJarvisApi(request: JarvisRequest, response: JarvisResponse) {
  try {
    const { token, ownerUid } = requireConfiguration();
    if (!bearerIsValid(request.headers.authorization, token)) {
      return sendJson(response, 401, { error: "Bearer token ausente ou inválido." });
    }
    if (!request.url) throw new ApiError(400, "URL da requisição inválida.");
    const url = resolveJarvisUrl(request.url);
    if (!url.pathname.startsWith(API_PREFIX + "/")) throw new ApiError(404, "Rota JARVIS não encontrada.");
    await routeRequest(request, response, url, ownerUid);
  } catch (error) {
    if (error instanceof ApiError) return sendJson(response, error.status, { error: error.message });
    const message = error instanceof Error && error.message.includes("4 MiB")
      ? "Backup excederia o limite de 4 MiB; nenhum dado foi alterado."
      : "Erro interno ao acessar os dados do FitGamify.";
    sendJson(response, 500, { error: message });
  }
}
