import { CloudBackupPayload, WorkoutWithExercises } from "../types";

function workoutVersion(workout: WorkoutWithExercises) {
  const updated = Date.parse(workout.updatedAtIso ?? "");
  if (Number.isFinite(updated)) return updated;
  const checkedIn = Date.parse(workout.checkedInAtIso ?? "");
  if (Number.isFinite(checkedIn)) return checkedIn;
  const date = Date.parse(`${workout.dateIso}T00:00:00.000Z`);
  return Number.isFinite(date) ? date : 0;
}

/** Keeps API-created workouts and resolves edits by their persisted timestamp. */
export function mergeWorkoutBackups(local: CloudBackupPayload, remote: CloudBackupPayload): CloudBackupPayload {
  const merged = new Map<string, WorkoutWithExercises>();
  for (const workout of remote.workouts) merged.set(workout.id, workout);

  for (const localWorkout of local.workouts) {
    const remoteWorkout = merged.get(localWorkout.id);
    if (!remoteWorkout) {
      merged.set(localWorkout.id, localWorkout);
      continue;
    }

    const newer = workoutVersion(localWorkout) >= workoutVersion(remoteWorkout) ? localWorkout : remoteWorkout;
    const older = newer === localWorkout ? remoteWorkout : localWorkout;
    merged.set(localWorkout.id, {
      ...older,
      ...newer,
      type: newer.type ?? older.type ?? newer.templateName ?? older.templateName ?? "Treino",
      durationMinutes: newer.durationMinutes ?? older.durationMinutes ?? null,
      // Inactivation is deliberately one-way so a stale device cannot reactivate a record.
      isActive: localWorkout.isActive === false || remoteWorkout.isActive === false ? false : true
    });
  }

  return {
    ...local,
    workouts: [...merged.values()].sort((first, second) =>
      first.dateIso.localeCompare(second.dateIso) || first.sessionIndex - second.sessionIndex || first.id.localeCompare(second.id)
    )
  };
}
