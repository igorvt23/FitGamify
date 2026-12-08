import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { MuscleSelector } from "../components/MuscleSelector";
import { UpcomingWorkoutsCard } from "../components/UpcomingWorkoutsCard";
import { TEMPLATE_REFRESH_INTERVAL_MONTHS, getTemplatesNeedingRefresh } from "../core/templateRefresh";
import { useI18n } from "../i18n";
import { useAppContext } from "../state/AppContext";
import { ScreenLayout, ResponsiveGrid, ResponsivePanel } from "../components/ResponsiveLayout";
import { useTheme } from "../theme/useTheme";
import { MuscleGroup, TemplateExercise, WorkoutTemplate } from "../types";

type DraftExercise = {
  exerciseName: string;
  repScheme: string;
  defaultWeightLabel: string;
  imageKey: string;
  targetMuscle: MuscleGroup | null;
};

type ExerciseEditDraft = {
  exerciseName: string;
  repScheme: string;
  defaultWeightLabel: string;
  targetMuscle: MuscleGroup | null;
};

export function PlansScreen() {
  const { t } = useI18n();
  const {
    templates,
    exerciseLibrary,
    saveTemplate,
    fetchTemplateExercises,
    setTemplateActiveById,
    setTemplateExerciseActiveById,
    saveTemplateEdit,
    moveTemplate
  } = useAppContext();
  const { colors, typography } = useTheme();
  const insets = useSafeAreaInsets();

  const [templateName, setTemplateName] = useState("");
  const [muscleGroup, setMuscleGroup] = useState("");
  const [sequenceNumber, setSequenceNumber] = useState("");
  const [exerciseName, setExerciseName] = useState("");
  const [repScheme, setRepScheme] = useState("4x10");
  const [defaultWeightLabel, setDefaultWeightLabel] = useState("0");
  const [exerciseMuscle, setExerciseMuscle] = useState<MuscleGroup | null>(null);
  const [draftExercises, setDraftExercises] = useState<DraftExercise[]>([]);
  const [templateCounts, setTemplateCounts] = useState<Record<string, number>>({});
  const [expandedTemplateId, setExpandedTemplateId] = useState<string | null>(null);
  const [loadingTemplateId, setLoadingTemplateId] = useState<string | null>(null);
  const [templateExercisesById, setTemplateExercisesById] = useState<Record<string, TemplateExercise[]>>({});
  const [message, setMessage] = useState("");
  const [showNewPlanCard, setShowNewPlanCard] = useState(true);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [editingTemplateMuscleGroup, setEditingTemplateMuscleGroup] = useState("");
  const [editingExerciseDrafts, setEditingExerciseDrafts] = useState<Record<string, ExerciseEditDraft>>({});
  const [newExerciseDrafts, setNewExerciseDrafts] = useState<ExerciseEditDraft[]>([]);
  const [newExerciseName, setNewExerciseName] = useState("");
  const [newExerciseRepScheme, setNewExerciseRepScheme] = useState("4x10");
  const [newExerciseWeightLabel, setNewExerciseWeightLabel] = useState("0");
  const [newExerciseMuscle, setNewExerciseMuscle] = useState<MuscleGroup | null>(null);

  const orderedTemplates = useMemo(() => templates.filter((item) => item.isActive), [templates]);
  const templatesNeedingRefresh = useMemo(() => getTemplatesNeedingRefresh(orderedTemplates), [orderedTemplates]);
  const activeTemplatesCount = orderedTemplates.length;
  const refreshMessageKey = templatesNeedingRefresh.length === 1 ? "plans.refreshBodySingle" : "plans.refreshBodyPlural";

  const allExerciseNames = useMemo(() => {
    const names = new Set<string>();
    exerciseLibrary.forEach((item) => names.add(item.name));
    Object.values(templateExercisesById).forEach((list) => {
      list.forEach((exercise) => names.add(exercise.exerciseName));
    });
    draftExercises.forEach((item) => names.add(item.exerciseName));
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [draftExercises, exerciseLibrary, templateExercisesById]);

  useEffect(() => {
    let active = true;

    const loadCounts = async () => {
      const entries = await Promise.all(
        orderedTemplates.map(async (item) => {
          const exercises = await fetchTemplateExercises(item.id);
          return [item.id, exercises.length] as const;
        })
      );
      if (active) {
        setTemplateCounts(Object.fromEntries(entries));
      }
    };

    if (orderedTemplates.length > 0) {
      void loadCounts();
    } else {
      setTemplateCounts({});
    }

    return () => {
      active = false;
    };
  }, [fetchTemplateExercises, orderedTemplates]);

  const addExercise = () => {
    if (!exerciseName.trim()) {
      return;
    }

    setDraftExercises((prev) => [
      ...prev,
      {
        exerciseName: exerciseName.trim(),
        repScheme: normalizeRepScheme(repScheme),
        defaultWeightLabel: normalizeWeightLabel(defaultWeightLabel),
        imageKey: "dumbbell",
        targetMuscle: exerciseMuscle
      }
    ]);
    setExerciseName("");
    setRepScheme("4x10");
    setDefaultWeightLabel("0");
    setExerciseMuscle(null);
  };

  const handleSave = async () => {
    const baseName = templateName.trim() || muscleGroup.trim() || `${t("plans.defaultName")} ${orderedTemplates.length + 1}`;
    const orderedName = sequenceNumber.trim() ? `${sequenceNumber.trim()}. ${baseName}` : baseName;
    const numericOrder = Number(sequenceNumber.trim());
    const orderIndex = Number.isFinite(numericOrder) ? Math.max(0, numericOrder - 1) : undefined;

    await saveTemplate({
      name: orderedName,
      muscleGroup: muscleGroup.trim() || t("plans.defaultMuscle"),
      assignedWeekdays: [],
      orderIndex,
      exercises:
        draftExercises.length > 0
          ? draftExercises
          : [
              {
                exerciseName: exerciseName.trim() || t("plans.defaultExercise"),
                repScheme: normalizeRepScheme(repScheme),
                defaultWeightLabel: normalizeWeightLabel(defaultWeightLabel),
                imageKey: "dumbbell",
                targetMuscle: exerciseMuscle
              }
            ]
    });

    setTemplateName("");
    setMuscleGroup("");
    setSequenceNumber("");
    setExerciseName("");
    setRepScheme("4x10");
    setDefaultWeightLabel("0");
    setExerciseMuscle(null);
    setDraftExercises([]);
    setMessage("");
  };

  const ensureTemplateDetailsLoaded = async (templateId: string) => {
    const cached = templateExercisesById[templateId];
    if (cached) {
      return cached;
    }

    setLoadingTemplateId(templateId);
    try {
      const exercises = await fetchTemplateExercises(templateId);
      setTemplateExercisesById((current) => ({ ...current, [templateId]: exercises }));
      setTemplateCounts((current) => ({ ...current, [templateId]: exercises.length }));
      return exercises;
    } finally {
      setLoadingTemplateId((current) => (current === templateId ? null : current));
    }
  };

  const handleToggleTemplateDetails = async (templateId: string) => {
    const shouldExpand = expandedTemplateId !== templateId;
    setExpandedTemplateId(shouldExpand ? templateId : null);
    if (!shouldExpand || loadingTemplateId === templateId) {
      return;
    }

    try {
      await ensureTemplateDetailsLoaded(templateId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("settings.authError"));
    }
  };

  const reloadTemplateDetails = async (templateId: string) => {
    const exercises = await fetchTemplateExercises(templateId);
    setTemplateExercisesById((current) => ({ ...current, [templateId]: exercises }));
    setTemplateCounts((current) => ({
      ...current,
      [templateId]: exercises.length
    }));
    return exercises;
  };

  const handleToggleTemplateActive = async (templateId: string) => {
    await setTemplateActiveById(templateId, false);
    if (expandedTemplateId === templateId) {
      setExpandedTemplateId(null);
    }
    if (editingTemplateId === templateId) {
      setEditingTemplateId(null);
      setEditingTemplateMuscleGroup("");
      setEditingExerciseDrafts({});
      setNewExerciseDrafts([]);
    }

    setTemplateExercisesById((current) => {
      const next = { ...current };
      delete next[templateId];
      return next;
    });
    setTemplateCounts((current) => {
      const next = { ...current };
      delete next[templateId];
      return next;
    });
    setMessage(t("plans.templateDeactivated"));
  };

  const handleToggleExerciseActive = async (templateId: string, exerciseId: string) => {
    await setTemplateExerciseActiveById(exerciseId, false);
    await reloadTemplateDetails(templateId);

    setEditingExerciseDrafts((current) => {
      const next = { ...current };
      delete next[exerciseId];
      return next;
    });

    setMessage(t("plans.exerciseDeactivated"));
  };

  const handleStartTemplateEdit = async (item: WorkoutTemplate) => {
    const exercises = await ensureTemplateDetailsLoaded(item.id);
    setExpandedTemplateId(item.id);
    setEditingTemplateId(item.id);
    setEditingTemplateMuscleGroup(item.muscleGroup);
    setNewExerciseDrafts([]);
    setNewExerciseName("");
    setNewExerciseRepScheme("4x10");
    setNewExerciseWeightLabel("0");
    setNewExerciseMuscle(null);
    setEditingExerciseDrafts(
      Object.fromEntries(
        exercises.map((exercise) => [
          exercise.id,
          {
            exerciseName: exercise.exerciseName,
            repScheme: exercise.repScheme,
            defaultWeightLabel: normalizeWeightLabel(exercise.defaultWeightLabel),
            targetMuscle: exercise.targetMuscle ?? null
          }
        ])
      )
    );
    setMessage("");
  };

  const handleCancelTemplateEdit = () => {
    setEditingTemplateId(null);
    setEditingTemplateMuscleGroup("");
    setEditingExerciseDrafts({});
    setNewExerciseDrafts([]);
    setNewExerciseName("");
    setNewExerciseRepScheme("4x10");
    setNewExerciseWeightLabel("0");
    setNewExerciseMuscle(null);
  };

  const handleQueueNewExercise = () => {
    if (!newExerciseName.trim() || !newExerciseMuscle) {
      setMessage(t("plans.exerciseNameAndMuscleRequired"));
      return;
    }

    setNewExerciseDrafts((current) => [
      ...current,
      {
        exerciseName: newExerciseName.trim(),
        repScheme: normalizeRepScheme(newExerciseRepScheme),
        defaultWeightLabel: normalizeWeightLabel(newExerciseWeightLabel),
        targetMuscle: newExerciseMuscle
      }
    ]);
    setNewExerciseName("");
    setNewExerciseRepScheme("4x10");
    setNewExerciseWeightLabel("0");
    setNewExerciseMuscle(null);
    setMessage("");
  };

  const handleSaveTemplateEdit = async (item: WorkoutTemplate) => {
    if (editingTemplateId !== item.id) {
      return;
    }

    const normalizedMuscleGroup = editingTemplateMuscleGroup.trim() || item.muscleGroup;

    const exercises = templateExercisesById[item.id] ?? [];
    const updatedExercises: Array<{
      exerciseId: string;
      exerciseName: string;
      repScheme: string;
      defaultWeightLabel: string;
      imageKey: string;
      targetMuscle: MuscleGroup | null;
    }> = [];
    for (const exercise of exercises) {
      const draft = editingExerciseDrafts[exercise.id];
      if (!draft) {
        continue;
      }

      const normalizedExerciseName = draft.exerciseName.trim() || exercise.exerciseName;
      const normalizedRepScheme = normalizeRepScheme(draft.repScheme);
      const normalizedWeightLabel = normalizeWeightLabel(draft.defaultWeightLabel);
      const normalizedCurrentWeightLabel = normalizeWeightLabel(exercise.defaultWeightLabel);
      const normalizedTargetMuscle = draft.targetMuscle ?? null;

      const hasChanged =
        normalizedExerciseName !== exercise.exerciseName ||
        normalizedRepScheme !== exercise.repScheme ||
        normalizedWeightLabel !== normalizedCurrentWeightLabel ||
        normalizedTargetMuscle !== (exercise.targetMuscle ?? null);

      if (!hasChanged) {
        continue;
      }

      updatedExercises.push({
        exerciseId: exercise.id,
        exerciseName: normalizedExerciseName,
        repScheme: normalizedRepScheme,
        defaultWeightLabel: normalizedWeightLabel,
        imageKey: exercise.imageKey,
        targetMuscle: normalizedTargetMuscle
      });
    }

    await saveTemplateEdit({
      templateId: item.id,
      name: item.name,
      muscleGroup: normalizedMuscleGroup,
      assignedWeekdays: item.assignedWeekdays,
      updatedExercises,
      newExercises: newExerciseDrafts.map((exercise) => ({ ...exercise, imageKey: "dumbbell" }))
    });

    await reloadTemplateDetails(item.id);
    handleCancelTemplateEdit();
    setMessage(t("plans.templateUpdated"));
  };

  const handleMoveTemplate = async (templateId: string, direction: "up" | "down") => {
    await moveTemplate(templateId, direction);
    setMessage("");
  };

  return (
    <ScreenLayout
      style={{ backgroundColor: colors.background }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={[styles.container, { paddingTop: Math.max(insets.top + 8, 18) }]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.text, fontFamily: typography.heading }]}>{t("plans.title")}</Text>
        <Badge label={`${activeTemplatesCount} ${t("plans.active")}`} />
      </View>

      {templatesNeedingRefresh.length > 0 ? (
        <Card style={{ ...styles.refreshCard, borderColor: colors.warning, backgroundColor: colors.surfaceAlt }}>
          <View style={styles.row}>
            <MaterialCommunityIcons name="clock-alert-outline" size={18} color={colors.warning} />
            <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: typography.title }]}>{t("plans.refreshTitle")}</Text>
          </View>
          <Text style={{ color: colors.textMuted, fontFamily: typography.body }}>
            {t(refreshMessageKey, { count: templatesNeedingRefresh.length, months: TEMPLATE_REFRESH_INTERVAL_MONTHS })}
          </Text>
        </Card>
      ) : null}

      <UpcomingWorkoutsCard
        allowStartToday
        expandable
        subtitle={t("plans.upcomingHint")}
        emptyText={t("plans.upcomingEmpty")}
      />

      <Card style={{ ...styles.newPlanCard, borderColor: colors.primarySoft }}>
        <Pressable onPress={() => setShowNewPlanCard((current) => !current)} style={styles.rowBetween}>
          <View style={styles.row}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={18} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: typography.title }]}>{t("plans.newPlan")}</Text>
          </View>
          <MaterialCommunityIcons
            name={showNewPlanCard ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors.textMuted}
          />
        </Pressable>

        {showNewPlanCard ? (
          <View style={styles.newPlanBody}>
            <Text style={[styles.label, { color: colors.text }]}>{t("plans.muscleGroup")}</Text>
            <View style={styles.row}>
              <Input placeholder={t("plans.muscleGroup")} value={muscleGroup} onChangeText={setMuscleGroup} containerStyle={styles.flex} />
              <Input
                placeholder={t("plans.sequenceNumber")}
                value={sequenceNumber}
                onChangeText={setSequenceNumber}
                containerStyle={styles.smallInput}
              />
            </View>

            <Card variant="muted" style={styles.exerciseDraftCard}>
              <Text style={[styles.miniTitle, { color: colors.text }]}>{t("plans.addExerciseToTemplate")}</Text>
              <Input placeholder={t("plans.exerciseName")} value={exerciseName} onChangeText={setExerciseName} />
              <MuscleSelector value={exerciseMuscle} onChange={setExerciseMuscle} />
              <View style={styles.row}>
                <Input placeholder={t("plans.repScheme")} value={repScheme} onChangeText={setRepScheme} containerStyle={styles.flex} />
                <Input
                  placeholder={t("plans.defaultWeightKg")}
                  value={defaultWeightLabel}
                  onChangeText={setDefaultWeightLabel}
                  containerStyle={styles.mediumInput}
                />
              </View>
              <Button
                label={t("plans.addExerciseInline")}
                variant="outline"
                onPress={addExercise}
                leftIcon={<MaterialCommunityIcons name="plus" size={16} color={colors.text} />}
              />
            </Card>

            {draftExercises.length > 0 ? (
              <View style={styles.listBlock}>
                {draftExercises.map((item, index) => (
                  <View key={`${item.exerciseName}-${index}`} style={[styles.listRow, { borderColor: colors.border }]}>
                    <Text style={{ color: colors.text, fontFamily: typography.body }}>{item.exerciseName}</Text>
                    <Text style={{ color: colors.textMuted }}>
                      {item.repScheme} - {item.defaultWeightLabel}
                      {item.targetMuscle ? ` · ${t(`plans.muscles.${item.targetMuscle}`)}` : ""}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <Button
              label={t("plans.saveTemplate")}
              onPress={() => void handleSave()}
              style={{ ...styles.saveButton, backgroundColor: colors.primarySoft }}
              leftIcon={<MaterialCommunityIcons name="content-save-outline" size={16} color={colors.primaryStrong} />}
              variant="secondary"
            />
          </View>
        ) : null}
      </Card>

      <View style={styles.sectionHeader}>
        <View style={styles.row}>
          <MaterialCommunityIcons name="dumbbell" size={18} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: typography.title }]}>{t("plans.registeredWorkouts")}</Text>
        </View>
      </View>
      <ResponsiveGrid>
      {orderedTemplates.length === 0 ? (
        <Text style={{ color: colors.textMuted }}>{t("plans.noTemplates")}</Text>
      ) : (
        orderedTemplates.map((item, index) => {
          const isEditing = editingTemplateId === item.id;
          const templateExercises = templateExercisesById[item.id] ?? [];

          return (
            <ResponsivePanel key={item.id}>
            <Card style={styles.planListCard}>
              <Pressable onPress={() => void handleToggleTemplateDetails(item.id)} style={styles.expandPressable} hitSlop={8}>
                <View style={styles.rowBetween}>
                  <View style={styles.flex}>
                    <Text style={[styles.planLabel, { color: colors.textMuted }]}>{t("plans.planLabel", { index: index + 1 })}</Text>
                    {isEditing ? (
                      <Input
                        value={editingTemplateMuscleGroup}
                        onChangeText={setEditingTemplateMuscleGroup}
                        placeholder={t("plans.muscleGroup")}
                        style={styles.editTemplateInput}
                      />
                    ) : (
                      <Text style={[styles.planTitle, { color: colors.text }]}>{item.muscleGroup}</Text>
                    )}
                    <View style={styles.templateMetaRow}>
                      <Text style={{ color: colors.textMuted }}>{t("plans.exerciseCount", { count: templateCounts[item.id] ?? 0 })}</Text>
                    </View>
                  </View>
                  <MaterialCommunityIcons
                    name={expandedTemplateId === item.id ? "chevron-up" : "chevron-down"}
                    size={18}
                    color={colors.textMuted}
                  />
                </View>
              </Pressable>

              <View style={styles.templateActionsRow}>
                <Pressable
                  onPress={() => void handleMoveTemplate(item.id, "up")}
                  style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
                  hitSlop={8}
                  disabled={index === 0}
                >
                  <MaterialCommunityIcons
                    name="arrow-up"
                    size={18}
                    color={index === 0 ? colors.textMuted : colors.text}
                  />
                </Pressable>
                <Pressable
                  onPress={() => void handleMoveTemplate(item.id, "down")}
                  style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
                  hitSlop={8}
                  disabled={index === orderedTemplates.length - 1}
                >
                  <MaterialCommunityIcons
                    name="arrow-down"
                    size={18}
                    color={index === orderedTemplates.length - 1 ? colors.textMuted : colors.text}
                  />
                </Pressable>
                {isEditing ? (
                  <>
                    <Pressable
                      onPress={() => void handleSaveTemplateEdit(item)}
                      style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
                      hitSlop={8}
                    >
                      <MaterialCommunityIcons name="content-save-outline" size={18} color={colors.primary} />
                    </Pressable>
                    <Pressable
                      onPress={handleCancelTemplateEdit}
                      style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
                      hitSlop={8}
                    >
                      <MaterialCommunityIcons name="close" size={18} color={colors.textMuted} />
                    </Pressable>
                  </>
                ) : (
                  <Pressable
                    onPress={() => void handleStartTemplateEdit(item)}
                    style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
                    hitSlop={8}
                  >
                    <MaterialCommunityIcons name="pencil-outline" size={18} color={colors.text} />
                  </Pressable>
                )}
                <Pressable
                  onPress={() => void handleToggleTemplateActive(item.id)}
                  style={[styles.iconDangerButton, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
                  hitSlop={8}
                >
                  <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.danger} />
                </Pressable>
              </View>

              {expandedTemplateId === item.id ? (
                <View style={[styles.templateExercisesBlock, { borderColor: colors.border }]}>
                  {loadingTemplateId === item.id ? (
                    <Text style={{ color: colors.textMuted }}>{t("plans.loadingExercises")}</Text>
                  ) : (
                    <>
                      {templateExercises.length === 0 ? (
                        <Text style={{ color: colors.textMuted }}>{t("plans.noExercises")}</Text>
                      ) : templateExercises.map((exercise) => {
                        const exerciseDraft = editingExerciseDrafts[exercise.id];
                        const draft = exerciseDraft ?? {
                          exerciseName: exercise.exerciseName,
                          repScheme: exercise.repScheme,
                          defaultWeightLabel: normalizeWeightLabel(exercise.defaultWeightLabel),
                          targetMuscle: exercise.targetMuscle ?? null
                        };

                        return (
                          <View key={exercise.id} style={[styles.exerciseRow, { borderColor: colors.border }]}>
                            {isEditing ? (
                              <View style={styles.exerciseEditWrap}>
                                <Input
                                  value={draft.exerciseName}
                                  onChangeText={(value) => setEditingExerciseDrafts((current) => ({
                                    ...current,
                                    [exercise.id]: { ...draft, ...current[exercise.id], exerciseName: value }
                                  }))}
                                  placeholder={t("plans.exerciseName")}
                                />
                                <View style={styles.row}>
                                  <Input
                                    value={draft.repScheme}
                                    onChangeText={(value) => setEditingExerciseDrafts((current) => ({
                                      ...current,
                                      [exercise.id]: { ...draft, ...current[exercise.id], repScheme: value }
                                    }))}
                                    placeholder={t("plans.repScheme")}
                                    containerStyle={styles.flex}
                                  />
                                  <Input
                                    value={draft.defaultWeightLabel}
                                    onChangeText={(value) => setEditingExerciseDrafts((current) => ({
                                      ...current,
                                      [exercise.id]: { ...draft, ...current[exercise.id], defaultWeightLabel: value }
                                    }))}
                                    placeholder={t("plans.defaultWeightKg")}
                                    containerStyle={styles.mediumInput}
                                  />
                                </View>
                                <MuscleSelector
                                  value={draft.targetMuscle}
                                  onChange={(value) => setEditingExerciseDrafts((current) => ({
                                    ...current,
                                    [exercise.id]: { ...draft, ...current[exercise.id], targetMuscle: value }
                                  }))}
                                />
                              </View>
                            ) : (
                              <View style={styles.exerciseTextWrap}>
                                <Text style={[styles.exerciseTitle, { color: colors.text }]}>{exercise.exerciseName}</Text>
                                <Text style={{ color: colors.textMuted }}>
                                  {exercise.repScheme} - {normalizeWeightLabel(exercise.defaultWeightLabel)}
                                  {exercise.targetMuscle ? ` · ${t(`plans.muscles.${exercise.targetMuscle}`)}` : ""}
                                </Text>
                              </View>
                            )}
                            <View style={styles.exerciseActionWrap}>
                              <Pressable
                                onPress={() => void handleToggleExerciseActive(item.id, exercise.id)}
                                style={[styles.iconDangerButton, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
                                hitSlop={8}
                              >
                                <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.danger} />
                              </Pressable>
                            </View>
                          </View>
                        );
                      })}

                      {isEditing ? (
                        <Card variant="muted" style={styles.newExerciseCard}>
                          <Text style={[styles.miniTitle, { color: colors.text }]}>{t("plans.addExerciseToTemplate")}</Text>
                          <Input placeholder={t("plans.exerciseName")} value={newExerciseName} onChangeText={setNewExerciseName} />
                          <MuscleSelector value={newExerciseMuscle} onChange={setNewExerciseMuscle} allowUnselected={false} />
                          <View style={styles.row}>
                            <Input
                              placeholder={t("plans.repScheme")}
                              value={newExerciseRepScheme}
                              onChangeText={setNewExerciseRepScheme}
                              containerStyle={styles.flex}
                            />
                            <Input
                              placeholder={t("plans.defaultWeightKg")}
                              value={newExerciseWeightLabel}
                              onChangeText={setNewExerciseWeightLabel}
                              containerStyle={styles.mediumInput}
                            />
                          </View>
                          {newExerciseDrafts.map((exercise, index) => (
                            <Text key={`${exercise.exerciseName}-${index}`} style={{ color: colors.textMuted }}>
                              + {exercise.exerciseName} · {t(`plans.muscles.${exercise.targetMuscle}`)}
                            </Text>
                          ))}
                          <Button
                            label={t("plans.addExerciseInline")}
                            variant="outline"
                            onPress={handleQueueNewExercise}
                            leftIcon={<MaterialCommunityIcons name="plus" size={16} color={colors.text} />}
                          />
                        </Card>
                      ) : null}
                    </>
                  )}
                </View>
              ) : null}
            </Card>
            </ResponsivePanel>
          );
        })
      )}

      </ResponsiveGrid>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: typography.title }]}>{t("plans.registeredExercises")}</Text>
      </View>
      {allExerciseNames.length === 0 ? (
        <Text style={{ color: colors.textMuted }}>{t("plans.noExercises")}</Text>
      ) : (
        allExerciseNames.map((item) => (
          <View key={item} style={[styles.listRow, { borderColor: colors.border }]}>
            <Text style={{ color: colors.text }}>{item}</Text>
          </View>
        ))
      )}

      {message ? (
        <Card variant="muted">
          <Text style={{ color: colors.text }}>{message}</Text>
        </Card>
      ) : null}
    </ScreenLayout>
  );
}

function normalizeRepScheme(value: string) {
  const normalized = value.replace(/\s+/g, "");
  return normalized.length > 0 ? normalized : "4x10";
}

function normalizeWeightLabel(value: string | null | undefined) {
  const normalized = (value ?? "").trim();
  return normalized.length > 0 ? normalized : "0";
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 110,
    gap: 12
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  title: {
    fontSize: 24,
    fontWeight: "700"
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700"
  },
  sectionHeader: {
    marginTop: 4
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  label: {
    fontSize: 12,
    fontWeight: "700"
  },
  miniTitle: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6
  },
  flex: {
    flex: 1,
    minWidth: 0
  },
  smallInput: {
    width: 90
  },
  mediumInput: {
    width: 130
  },
  newPlanCard: {
    borderWidth: 1,
    gap: 10
  },
  newPlanBody: {
    gap: 10
  },
  refreshCard: {
    borderWidth: 1
  },
  exerciseDraftCard: {
    gap: 8
  },
  listBlock: {
    gap: 8
  },
  listRow: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 4
  },
  saveButton: {
    borderRadius: 14
  },
  planListCard: {
    borderRadius: 16,
    gap: 8
  },
  expandPressable: {
    gap: 8
  },
  templateMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  templateActionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 8
  },
  iconButton: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  iconDangerButton: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  templateExercisesBlock: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8
  },
  exerciseRow: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8
  },
  exerciseTextWrap: {
    gap: 2
  },
  exerciseEditWrap: {
    gap: 8
  },
  newExerciseCard: {
    gap: 8
  },
  exerciseActionWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end"
  },
  exerciseTitle: {
    fontSize: 14,
    fontWeight: "700"
  },
  planLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6
  },
  planTitle: {
    fontSize: 16,
    fontWeight: "700"
  },
  editTemplateInput: {
    marginTop: 4
  }
});
