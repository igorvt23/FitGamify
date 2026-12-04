jest.mock("expo-sqlite", () => ({
  openDatabaseAsync: jest.fn(),
  openDatabaseSync: jest.fn(() => {
    throw new ReferenceError("SharedArrayBuffer is not defined");
  })
}));

describe("database initialization", () => {
  beforeEach(() => jest.resetModules());

  async function loadDatabase() {
    const sqlite = await import("expo-sqlite");
    const database = await import("../src/db/database");
    const connection = {
      withTransactionAsync: jest.fn(async (callback: () => Promise<void>) => callback()),
      execAsync: jest.fn().mockResolvedValue(undefined),
      runAsync: jest.fn().mockResolvedValue({ changes: 0 }),
      getAllAsync: jest.fn().mockResolvedValue([]),
      getFirstAsync: jest.fn().mockResolvedValue({ id: "existing-profile" })
    };
    return { sqlite, database, connection };
  }

  it("imports without opening SQLite or requiring SharedArrayBuffer", async () => {
    const { sqlite } = await loadDatabase();
    expect(sqlite.openDatabaseSync).not.toHaveBeenCalled();
    expect(sqlite.openDatabaseAsync).not.toHaveBeenCalled();
  });

  it("waits for the connection before creating tables and running migrations", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    let resolveConnection!: (value: unknown) => void;
    (sqlite.openDatabaseAsync as jest.Mock).mockReturnValue(new Promise((resolve) => {
      resolveConnection = resolve;
    }));

    const initialization = database.initDatabase();
    expect(connection.execAsync).not.toHaveBeenCalled();
    resolveConnection(connection);
    await initialization;

    expect(sqlite.openDatabaseAsync).toHaveBeenCalledWith("fitgamify.db");
    expect(sqlite.openDatabaseSync).not.toHaveBeenCalled();
    expect(connection.execAsync.mock.calls[0][0]).toContain("CREATE TABLE IF NOT EXISTS workout_sessions");
    expect(connection.execAsync.mock.calls[0][0]).toContain("target_muscle TEXT");
    expect(connection.execAsync).toHaveBeenCalledWith("ALTER TABLE exercises ADD COLUMN target_muscle TEXT;");
    expect(connection.execAsync).toHaveBeenCalledWith("ALTER TABLE template_exercises ADD COLUMN target_muscle TEXT;");
    expect(connection.getAllAsync).toHaveBeenCalledWith("PRAGMA table_info(workout_templates)");
    await database.initDatabase();
    expect(sqlite.openDatabaseAsync).toHaveBeenCalledTimes(1);
  });

  it("propagates opening errors and allows retrying without issuing queries first", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    const error = new Error("Storage unavailable");
    (sqlite.openDatabaseAsync as jest.Mock).mockRejectedValueOnce(error).mockResolvedValue(connection);

    await expect(database.initDatabase()).rejects.toBe(error);
    expect(connection.execAsync).not.toHaveBeenCalled();
    await expect(database.initDatabase()).resolves.toBeUndefined();
    expect(sqlite.openDatabaseAsync).toHaveBeenCalledTimes(2);
  });

  it("persists a pending cloud upload per account and only clears the captured change", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    connection.runAsync.mockClear();

    await database.markCloudSyncPending("user-1", "token-new");
    expect(connection.runAsync).toHaveBeenCalledWith(
      "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      "cloud_sync_pending:user-1",
      "token-new"
    );

    connection.getFirstAsync.mockResolvedValueOnce({ value: "token-new" });
    await expect(database.getCloudSyncPendingToken("user-1")).resolves.toBe("token-new");

    connection.runAsync.mockResolvedValueOnce({ changes: 0 });
    await expect(database.clearCloudSyncPending("user-1", "token-old")).resolves.toBe(false);
    connection.runAsync.mockResolvedValueOnce({ changes: 1 });
    await expect(database.clearCloudSyncPending("user-1", "token-new")).resolves.toBe(true);
    expect(connection.runAsync).toHaveBeenLastCalledWith(
      "DELETE FROM app_settings WHERE key = ? AND value = ?",
      "cloud_sync_pending:user-1",
      "token-new"
    );
  });

  it("stores the first-sync baseline per account", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    connection.runAsync.mockClear();

    await database.markCloudSyncInitialized("user-1");
    expect(connection.runAsync).toHaveBeenCalledWith(
      "INSERT INTO app_settings (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = '1'",
      "cloud_sync_ready:user-1"
    );
    connection.getFirstAsync.mockResolvedValueOnce({ value: "1" });
    await expect(database.isCloudSyncInitialized("user-1")).resolves.toBe(true);
  });

  it("saves the selected muscle on template exercises", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    connection.runAsync.mockClear();

    await database.addExerciseToTemplateWithWeight("template-1", "Supino", "4x10", "20", "dumbbell", "chest");
    expect(connection.runAsync.mock.calls.at(-1)?.[0]).toContain("target_muscle");
    expect(connection.runAsync.mock.calls.at(-1)?.at(-1)).toBe("chest");

    connection.runAsync.mockClear();
    await database.updateTemplateExercise("exercise-1", {
      exerciseName: "Supino inclinado",
      repScheme: "4x10",
      defaultWeightLabel: "20",
      imageKey: "dumbbell",
      targetMuscle: "triceps"
    });
    expect(connection.runAsync.mock.calls.at(-1)?.[0]).toContain("target_muscle = ?");
    expect(connection.runAsync.mock.calls.at(-1)?.at(-2)).toBe("triceps");
  });

  it("stores avatar and water preferences under the owning account", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    connection.runAsync.mockClear();

    await database.saveAvatarPreference("user-1", "f-broad-glasses");
    await database.saveWaterReminderPreference("user-1", { enabled: true, intervalMinutes: 120, startHour: 8, endHour: 20 });

    expect(connection.runAsync).toHaveBeenNthCalledWith(1,
      "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      "account:user-1:avatar",
      "f-broad-glasses"
    );
    expect(connection.runAsync).toHaveBeenNthCalledWith(2,
      "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      "account:user-1:water_reminder",
      JSON.stringify({ enabled: true, intervalMinutes: 120, startHour: 8, endHour: 20 })
    );
  });
  it("rejects a corrupt backup before deleting anything", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    connection.execAsync.mockClear();
    await expect(database.importBackupPayload({ workouts: [] } as never)).rejects.toThrow("Backup invalido");
    expect(connection.withTransactionAsync).not.toHaveBeenCalled();
    expect(connection.execAsync).not.toHaveBeenCalled();
  });

  it("uses an atomic insert for one weekly definition and reports duplicate saves", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    const choice = { mode: "count" as const, daysPerWeek: 3, weekdays: [] };
    connection.runAsync.mockClear();
    await database.saveWeeklyTrainingPlan(choice, new Date(2026, 11, 3));
    expect(connection.runAsync).toHaveBeenCalledWith("INSERT INTO app_settings (key, value) VALUES (?, ?)", "weekly_training:local:2026-11-30", expect.any(String));
    connection.runAsync.mockRejectedValueOnce(new Error("UNIQUE constraint failed"));
    connection.getFirstAsync.mockResolvedValueOnce({ value: "saved" });
    await expect(database.saveWeeklyTrainingPlan(choice, new Date(2026, 11, 4))).rejects.toThrow("já foi definida");
    connection.runAsync.mockResolvedValueOnce({ changes: 1 });
    await database.saveWeeklyTrainingPlan(choice, new Date(2026, 11, 7));
    expect(connection.runAsync.mock.calls.at(-1)?.[1]).toBe("weekly_training:local:2026-12-07");
  });

  it("preserves the existing weekly lock when restoring older or conflicting backup data", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    connection.runAsync.mockClear();
    const weeklyTrainingPlans = [{ mode: "count" as const, daysPerWeek: 3, weekdays: [], weekStart: "2026-11-30", selectedAtIso: new Date(2026, 11, 3).toISOString() }];
    const waterReminderSettings = { enabled: true, intervalMinutes: 120, startHour: 8, endHour: 20 };
    await database.importBackupPayload({ workouts: [], achievements: [], profile: null, templates: [], templateExercises: [], exerciseLibrary: [], scheduleMode: "sequence", weeklyTrainingPlans, waterReminderSettings, avatar: "m-slim-glasses", theme: "dark", language: "en" });
    expect(connection.runAsync).toHaveBeenCalledWith("INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING", "weekly_training:local:2026-11-30", JSON.stringify(weeklyTrainingPlans[0]));
    expect(connection.runAsync).toHaveBeenCalledWith(expect.stringContaining("ON CONFLICT(key) DO UPDATE"), "account:local:water_reminder", JSON.stringify(waterReminderSettings));
    expect(connection.runAsync).toHaveBeenCalledWith(expect.stringContaining("ON CONFLICT(key) DO UPDATE"), "account:local:avatar", "m-slim-glasses");
    expect(connection.runAsync).toHaveBeenCalledWith(expect.stringContaining("ON CONFLICT(key) DO UPDATE"), "account:local:theme", "dark");
    expect(connection.runAsync).toHaveBeenCalledWith(expect.stringContaining("ON CONFLICT(key) DO UPDATE"), "account:local:language", "en");
  });

  it("keeps weekly commitments isolated by account on a shared device", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    connection.runAsync.mockClear();
    const choice = { mode: "count" as const, daysPerWeek: 3, weekdays: [] };
    await database.saveWeeklyTrainingPlan(choice, new Date(2026, 11, 3), "first-user");
    await database.saveWeeklyTrainingPlan(choice, new Date(2026, 11, 3), "second-user");
    expect(connection.runAsync.mock.calls.map((call) => call[1])).toEqual(["weekly_training:first-user:2026-11-30", "weekly_training:second-user:2026-11-30"]);
    connection.getAllAsync.mockResolvedValueOnce([]);
    await database.getWeeklyTrainingPlans("first-user");
    expect(connection.getAllAsync).toHaveBeenLastCalledWith(expect.any(String), "weekly_training:first-user:", "weekly_training:first-user;");
  });

  it("rejects invalid weekly backup data before any delete", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    connection.execAsync.mockClear();
    await expect(database.importBackupPayload({ workouts: [], achievements: [], profile: null, templates: [], templateExercises: [], exerciseLibrary: [], scheduleMode: "sequence", weeklyTrainingPlans: [{ mode: "count", daysPerWeek: 8, weekdays: [], weekStart: "2026-11-30", selectedAtIso: new Date().toISOString() }] })).rejects.toThrow("Backup invalido");
    expect(connection.execAsync).not.toHaveBeenCalled();
  });

  it("rejects invalid cloud preferences before deleting local data", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    connection.execAsync.mockClear();
    await expect(database.importBackupPayload({
      workouts: [], achievements: [], profile: null, templates: [], templateExercises: [], exerciseLibrary: [],
      scheduleMode: "sequence", waterReminderSettings: { enabled: true, intervalMinutes: 45, startHour: 8, endHour: 20 }
    } as never)).rejects.toThrow("Backup invalido");
    expect(connection.withTransactionAsync).not.toHaveBeenCalled();
    expect(connection.execAsync).not.toHaveBeenCalled();
  });

  it("performs replacement inside a transaction and propagates storage failures", async () => {
    const { sqlite, database, connection } = await loadDatabase();
    (sqlite.openDatabaseAsync as jest.Mock).mockResolvedValue(connection);
    await database.initDatabase();
    connection.execAsync.mockClear();
    const error = new Error("Disk full");
    connection.runAsync.mockRejectedValueOnce(error);
    await expect(database.importBackupPayload({ workouts: [], achievements: [], profile: null, templates: [], templateExercises: [], exerciseLibrary: [], scheduleMode: "sequence" })).rejects.toBe(error);
    expect(connection.withTransactionAsync).toHaveBeenCalledTimes(1);
    expect(connection.execAsync.mock.calls[0][0]).toContain("DELETE FROM exercises");
    expect(connection.withTransactionAsync.mock.invocationCallOrder[0]).toBeLessThan(connection.execAsync.mock.invocationCallOrder[0]);
  });

});
