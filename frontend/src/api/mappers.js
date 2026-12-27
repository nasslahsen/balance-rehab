export function patientFromApi(patient) {
  return {
    id: patient.id,
    patientCode: patient.patient_code,
    fullName: patient.full_name,
    age: patient.age,
    sex: patient.sex,
    heightCm: patient.height_cm,
    weightKg: patient.weight_kg,
    dominantSide: patient.dominant_side,
    pathology: patient.pathology,
    clinicalGoal: patient.clinical_goal,
    clinicalNotes: patient.clinical_notes,
    isDemo: patient.is_demo,
    latestScore: patient.latest_score,
    lastAssessmentAt: patient.last_assessment_date,
    status: patient.status,
    createdAt: patient.created_at,
  };
}

export function patientToApi(patient) {
  return {
    patient_code: patient.patientCode || null,
    full_name: patient.fullName,
    age: toNumberOrNull(patient.age),
    sex: patient.sex || null,
    height_cm: toNumberOrNull(patient.heightCm),
    weight_kg: toNumberOrNull(patient.weightKg),
    dominant_side: patient.dominantSide || null,
    pathology: patient.pathology || null,
    clinical_goal: patient.clinicalGoal || null,
    clinical_notes: patient.clinicalNotes || null,
  };
}

/**
 * A stored assessment. `results` holds the indicators in the same shape the recording
 * sources produce, so the bilan and the PDF render live and stored sessions alike.
 * Sample arrays are empty for list responses; they are only sent with a single session.
 */
export function sessionFromApi(session) {
  const sensorSamples = (session.sensor_samples ?? []).map(sensorSampleFromApi);
  const postureSamples = (session.posture_samples ?? []).map(postureSampleFromApi);
  return {
    id: session.id,
    patientId: session.patient_id,
    createdAt: session.created_at,
    testType: session.test_type,
    supportRing: session.support_ring,
    visualCondition: session.visual_condition,
    durationSeconds: session.duration_seconds,
    notes: session.notes,
    acquisitionMode: session.acquisition_mode,
    isDemo: session.is_demo,
    status: session.status,
    sessionStatus: session.session_status,
    totalScore: session.total_balance_score,
    boardScore: session.board_stability_score,
    postureScore: session.posture_stability_score,
    clinicianImpression: session.clinician_impression,
    results: {
      acquisitionMode: session.acquisition_mode,
      availableMetrics: { posture: session.posture_stability_score != null, board: session.board_stability_score != null },
      totalBalanceScore: session.total_balance_score,
      boardStabilityScore: session.board_stability_score,
      postureStabilityScore: session.posture_stability_score,
      meanSwayAp: session.mean_sway_ap,
      meanSwayMl: session.mean_sway_ml,
      maxSwayAp: session.max_sway_ap,
      maxSwayMl: session.max_sway_ml,
      meanResultantSway: session.mean_resultant_sway,
      maxResultantSway: session.max_resultant_sway,
      rmsSway: session.rms_sway,
      pathLength: session.path_length,
      sensorQuality: session.sensor_quality,
      swayVelocity: session.sway_velocity,
      ellipseArea95: session.ellipse_area_95,
      instabilityEvents: session.instability_events,
      trunkDeviation: session.trunk_deviation,
      shoulderAsymmetry: session.shoulder_asymmetry,
      hipAsymmetry: session.hip_asymmetry,
      bodyCenterDeviation: session.body_center_deviation,
      trackingQuality: session.tracking_quality,
      sampleCount: session.sample_count,
      sensorSamples,
      postureSamples,
    },
  };
}

export function sessionToApi(session) {
  const results = session.results ?? {};
  const mode = session.acquisitionMode;
  return {
    patient_id: session.patientId,
    acquisition_mode: mode,
    test_type: session.testType,
    support_ring: session.supportRing,
    visual_condition: session.visualCondition,
    duration_seconds: session.durationSeconds,
    notes: session.notes || null,
    total_balance_score: results.totalBalanceScore ?? null,
    board_stability_score: results.boardStabilityScore ?? null,
    posture_stability_score: results.postureStabilityScore ?? null,
    mean_sway_ap: results.meanSwayAp ?? null,
    mean_sway_ml: results.meanSwayMl ?? null,
    max_sway_ap: results.maxSwayAp ?? null,
    max_sway_ml: results.maxSwayMl ?? null,
    mean_resultant_sway: results.meanResultantSway ?? null,
    max_resultant_sway: results.maxResultantSway ?? null,
    rms_sway: results.rmsSway ?? null,
    path_length: results.pathLength ?? null,
    sensor_quality: results.sensorQuality ?? null,
    sway_velocity: results.swayVelocity ?? null,
    ellipse_area_95: results.ellipseArea95 ?? null,
    instability_events: results.instabilityEvents ?? null,
    trunk_deviation: results.trunkDeviation ?? null,
    shoulder_asymmetry: results.shoulderAsymmetry ?? null,
    hip_asymmetry: results.hipAsymmetry ?? null,
    body_center_deviation: results.bodyCenterDeviation ?? null,
    clinician_impression: session.clinicianImpression || null,
    posture_samples: (results.postureSamples ?? []).map(postureSampleToApi),
    sensor_samples: mode === "webcam" ? [] : (results.sensorSamples ?? []).map(sensorSampleToApi),
  };
}

export function reportFromApi(report) {
  return {
    id: report.id,
    reportCode: report.report_id,
    patientId: report.patient_id,
    sessionId: report.session_id,
    language: report.language,
    acquisitionMode: report.acquisition_mode,
    generatedAt: report.generated_at,
  };
}

export function rehabSessionFromApi(session) {
  return {
    id: session.id,
    patientId: session.patient_id,
    gameType: session.game_type,
    difficulty: session.difficulty,
    durationSeconds: session.duration_seconds,
    acquisitionMode: session.acquisition_mode,
    score: session.score,
    accuracy: session.accuracy,
    stability: session.stability,
    smoothness: session.smoothness,
    reactionTimeMs: session.reaction_time_ms,
    successRate: session.success_rate,
    trackingQuality: session.tracking_quality,
    exits: session.exits,
    targetsHit: session.targets_hit,
    targetsMissed: session.targets_missed,
    samples: parseJsonArray(session.samples_json),
    createdAt: session.created_at,
  };
}

export function rehabSessionToApi(session) {
  return {
    patient_id: session.patientId,
    game_type: session.gameType,
    difficulty: session.difficulty,
    duration_seconds: session.durationSeconds,
    acquisition_mode: session.acquisitionMode,
    score: session.score ?? null,
    accuracy: session.accuracy ?? null,
    stability: session.stability ?? null,
    smoothness: session.smoothness ?? null,
    reaction_time_ms: session.reactionTimeMs ?? null,
    success_rate: session.successRate ?? null,
    tracking_quality: session.trackingQuality ?? null,
    exits: session.exits ?? null,
    targets_hit: session.targetsHit ?? null,
    targets_missed: session.targetsMissed ?? null,
    samples_json: session.samples?.length ? JSON.stringify(session.samples.slice(-600)) : null,
  };
}

function sensorSampleFromApi(sample) {
  return {
    t: sample.timestamp_ms / 1000,
    timestampMs: sample.timestamp_ms,
    ap: sample.anterior_posterior_sway,
    ml: sample.medial_lateral_sway,
    stability: sample.stability_score,
  };
}

function sensorSampleToApi(sample) {
  return {
    timestamp_ms: Math.round(sample.timestampMs ?? sample.t * 1000),
    anterior_posterior_sway: sample.ap ?? null,
    medial_lateral_sway: sample.ml ?? null,
    stability_score: sample.stability ?? null,
  };
}

function postureSampleFromApi(sample) {
  return {
    t: sample.timestamp_ms / 1000,
    timestampMs: sample.timestamp_ms,
    posture: sample.posture_score,
    stability: sample.stability_score,
    trunkInclination: sample.trunk_inclination,
    shoulderAsymmetry: sample.shoulder_asymmetry,
    hipAsymmetry: sample.hip_asymmetry,
    bodyCenterDeviation: sample.body_center_deviation,
    bodyCenterX: sample.body_center_x,
    bodyCenterY: sample.body_center_y,
    shoulderCenterX: sample.shoulder_center_x,
    shoulderCenterY: sample.shoulder_center_y,
    hipCenterX: sample.hip_center_x,
    hipCenterY: sample.hip_center_y,
    headCenterX: sample.head_center_x,
    headCenterY: sample.head_center_y,
    estimatedBodySway: sample.estimated_body_sway,
    handArmCompensation: sample.hand_arm_compensation,
  };
}

function postureSampleToApi(sample) {
  return {
    timestamp_ms: Math.max(0, Math.round(sample.timestampMs ?? sample.t * 1000)),
    trunk_inclination: sample.trunkInclination ?? null,
    shoulder_asymmetry: sample.shoulderAsymmetry ?? null,
    hip_asymmetry: sample.hipAsymmetry ?? null,
    body_center_deviation: sample.bodyCenterDeviation ?? null,
    posture_score: sample.posture ?? null,
    stability_score: sample.stability ?? null,
    body_center_x: sample.bodyCenterX ?? null,
    body_center_y: sample.bodyCenterY ?? null,
    shoulder_center_x: sample.shoulderCenterX ?? null,
    shoulder_center_y: sample.shoulderCenterY ?? null,
    hip_center_x: sample.hipCenterX ?? null,
    hip_center_y: sample.hipCenterY ?? null,
    head_center_x: sample.headCenterX ?? null,
    head_center_y: sample.headCenterY ?? null,
    estimated_body_sway: sample.estimatedBodySway ?? null,
    hand_arm_compensation: sample.handArmCompensation ?? null,
    raw_landmarks_json: sample.rawLandmarks ? JSON.stringify(sample.rawLandmarks) : null,
  };
}

function toNumberOrNull(value) {
  const numeric = Number(value);
  return value === "" || value == null || !Number.isFinite(numeric) ? null : numeric;
}

function parseJsonArray(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
