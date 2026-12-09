import type {
  AttemptRecord,
  CourseConfig,
  CourseStageConfig,
  EngagementStatus,
  RiskEvaluationResult,
  RiskIndicatorDetail,
  Subject,
  WeakTopicMetric,
} from '../types/domain.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Counts how many calendar days between `fromDate` (exclusive of start timestamp day)
 * and `toDate` fall inside configured unscheduled / no-activity periods.
 */
export function countExcludedBreakDays(
  fromDate: Date,
  toDate: Date,
  noActivityPeriods: CourseConfig['assessment_schedule']['noActivityPeriods']
): number {
  if (!noActivityPeriods || noActivityPeriods.length === 0 || toDate <= fromDate) {
    return 0;
  }

  const startDay = new Date(Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth(), fromDate.getUTCDate()));
  const endDay = new Date(Date.UTC(toDate.getUTCFullYear(), toDate.getUTCMonth(), toDate.getUTCDate()));

  let excluded = 0;
  for (let t = startDay.getTime() + MS_PER_DAY; t <= endDay.getTime(); t += MS_PER_DAY) {
    const dayStr = new Date(t).toISOString().slice(0, 10);
    const inBreak = noActivityPeriods.some((p) => dayStr >= p.startDate && dayStr <= p.endDate);
    if (inBreak) {
      excluded += 1;
    }
  }
  return excluded;
}

export function resolveCourseStage(
  courseConfig: CourseConfig,
  now: Date = new Date()
): { currentWeek: number; stage: CourseStageConfig } {
  const start = new Date(`${courseConfig.course_start_date}T00:00:00Z`);
  const elapsedDays = Math.max(0, Math.floor((now.getTime() - start.getTime()) / MS_PER_DAY));
  const rawWeek = Math.floor(elapsedDays / 7) + 1;
  const currentWeek = Math.min(Math.max(1, rawWeek), courseConfig.course_duration_weeks);

  const stage =
    courseConfig.stages.find((s) => currentWeek >= s.startWeek && currentWeek <= s.endWeek) ||
    courseConfig.stages[courseConfig.stages.length - 1];

  return { currentWeek, stage };
}

export function extractWeakTopics(attempts: AttemptRecord[]): WeakTopicMetric[] {
  const map = new Map<string, { topic: string; subject: Subject; incorrectCount: number; totalCount: number }>();

  for (const attempt of attempts) {
    const results = Array.isArray(attempt.question_results) ? attempt.question_results : [];
    for (const q of results) {
      const concept = q.concept || 'General Concepts';
      const key = `${attempt.subject}::${concept}`;
      const existing = map.get(key) || {
        topic: concept,
        subject: attempt.subject,
        incorrectCount: 0,
        totalCount: 0,
      };
      existing.totalCount += 1;
      if (!q.isCorrect) {
        existing.incorrectCount += 1;
      }
      map.set(key, existing);
    }
  }

  const weak: WeakTopicMetric[] = [];
  for (const entry of map.values()) {
    const accuracy = round1(((entry.totalCount - entry.incorrectCount) / entry.totalCount) * 100);
    if (entry.incorrectCount > 0 && accuracy < 75) {
      weak.push({
        topic: entry.topic,
        subject: entry.subject,
        incorrectCount: entry.incorrectCount,
        totalCount: entry.totalCount,
        accuracy,
      });
    }
  }

  weak.sort((a, b) => {
    if (b.incorrectCount !== a.incorrectCount) return b.incorrectCount - a.incorrectCount;
    return a.accuracy - b.accuracy;
  });

  return weak.slice(0, 6);
}

/**
 * Deterministic, explainable, course-progression-aware risk scoring engine.
 * Never fabricates activity; AI never modifies this output.
 */
export function evaluateStudentRisk(
  rawAttempts: AttemptRecord[],
  courseConfig: CourseConfig,
  now: Date = new Date()
): RiskEvaluationResult {
  const attempts = [...rawAttempts].sort(
    (a, b) => new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime()
  );

  const { currentWeek, stage } = resolveCourseStage(courseConfig, now);
  const weights = courseConfig.risk_weights;
  const attemptCount = attempts.length;
  const weakTopics = extractWeakTopics(attempts);

  const lastAttempt = attemptCount > 0 ? attempts[attemptCount - 1] : null;
  const lastActiveAt = lastAttempt ? lastAttempt.submitted_at : null;

  let rawDaysSinceLastAttempt: number | null = null;
  let excludedBreakDays = 0;
  let effectiveDaysSinceLastAttempt: number | null = null;

  if (lastAttempt) {
    const lastDate = new Date(lastAttempt.submitted_at);
    rawDaysSinceLastAttempt = Math.max(0, Math.floor((now.getTime() - lastDate.getTime()) / MS_PER_DAY));
    excludedBreakDays = countExcludedBreakDays(
      lastDate,
      now,
      courseConfig.assessment_schedule?.noActivityPeriods || []
    );
    effectiveDaysSinceLastAttempt = Math.max(0, rawDaysSinceLastAttempt - excludedBreakDays);
  }

  const averageScore =
    attemptCount > 0
      ? round2(attempts.reduce((sum, a) => sum + Number(a.score), 0) / attemptCount)
      : null;

  // Insufficient Data Check (< 2 attempts)
  if (attemptCount < weights.minAttemptsForClassification) {
    return {
      engagementStatus: 'Insufficient Data',
      riskScore: null,
      reasons: [
        `Completed ${attemptCount} of ${weights.minAttemptsForClassification} minimum attempts required for a supported risk classification.`,
      ],
      indicators: [],
      averageScore,
      baselineScore: averageScore,
      recentScore: averageScore,
      attemptCount,
      lastActiveAt,
      weakTopics,
      thresholds: {
        academicStatus: 'Insufficient Data',
        engagementStatus: 'Insufficient Data',
        trendStatus: 'Insufficient Data',
      },
      courseContext: {
        currentWeek,
        courseDurationWeeks: courseConfig.course_duration_weeks,
        stageName: stage.name,
        dynamicInactivityThresholdDays: stage.inactivityThresholdDays,
        rawDaysSinceLastAttempt,
        effectiveDaysSinceLastAttempt,
        excludedBreakDays,
      },
    };
  }

  // Baseline vs Recent window
  const scores = attempts.map((a) => Number(a.score));
  let baselineScore: number;
  let recentScore: number;

  if (scores.length === 2) {
    baselineScore = round2(scores[0]);
    recentScore = round2(scores[1]);
  } else if (scores.length === 3) {
    baselineScore = round2((scores[0] + scores[1]) / 2);
    recentScore = round2((scores[1] + scores[2]) / 2);
  } else {
    const earlier = scores.slice(0, -2);
    const recent = scores.slice(-2);
    baselineScore = round2(earlier.reduce((s, v) => s + v, 0) / earlier.length);
    recentScore = round2(recent.reduce((s, v) => s + v, 0) / recent.length);
  }

  const indicators: RiskIndicatorDetail[] = [];
  const reasons: string[] = [];
  let totalRiskPoints = 0;

  // 1. Academic Threshold: Average score below 70 (+2)
  const avgBelow = averageScore !== null && averageScore < weights.academicPassThreshold;
  indicators.push({
    code: 'AVG_BELOW_70',
    label: `Average score below ${weights.academicPassThreshold}%`,
    points: avgBelow ? weights.avgBelowWeight : 0,
    triggered: avgBelow,
    explanation: avgBelow
      ? `Average score is below ${weights.academicPassThreshold}% (${averageScore}%).`
      : `Average score (${averageScore}%) meets or exceeds the ${weights.academicPassThreshold}% academic threshold.`,
    category: 'academic',
  });
  if (avgBelow) {
    totalRiskPoints += weights.avgBelowWeight;
    reasons.push(`Average score is below ${weights.academicPassThreshold}% (${averageScore}%).`);
  }

  // 2. Academic Streak: Two or more consecutive attempts below 70 (+3)
  let consecutiveLowCount = 0;
  for (let i = scores.length - 1; i >= 0; i -= 1) {
    if (scores[i] < weights.academicPassThreshold) {
      consecutiveLowCount += 1;
    } else {
      break;
    }
  }
  const hasConsecutiveLow = consecutiveLowCount >= 2;
  indicators.push({
    code: 'CONSECUTIVE_LOW',
    label: `Two or more consecutive attempts below ${weights.academicPassThreshold}%`,
    points: hasConsecutiveLow ? weights.consecutiveLowWeight : 0,
    triggered: hasConsecutiveLow,
    explanation: hasConsecutiveLow
      ? `${consecutiveLowCount} consecutive recent attempts were below ${weights.academicPassThreshold}%.`
      : `Fewer than two consecutive recent attempts below ${weights.academicPassThreshold}%.`,
    category: 'academic',
  });
  if (hasConsecutiveLow) {
    totalRiskPoints += weights.consecutiveLowWeight;
    reasons.push(`${consecutiveLowCount} consecutive recent attempts were below ${weights.academicPassThreshold}%.`);
  }

  // 3. Performance Trend Threshold: Recent decline of at least 10 points (+3)
  // Guard against classifying a student solely from a single isolated poor assessment when historical baseline is strong.
  const latestScore = scores[scores.length - 1];
  const prevScore = scores[scores.length - 2];
  const deltaFromBaseline = round1(baselineScore - recentScore);
  const directLatestDrop = round1(prevScore - latestScore);

  const priorBeforePrev = scores.length >= 3 ? scores[scores.length - 3] : scores[0];
  const isSingleIsolatedDip =
    scores.length >= 3 &&
    latestScore < weights.academicPassThreshold &&
    prevScore >= 75 &&
    prevScore >= priorBeforePrev - 5 &&
    baselineScore >= 75 &&
    (averageScore ?? 0) >= weights.academicPassThreshold;

  const isImproving =
    scores.length >= 3 &&
    recentScore - baselineScore >= weights.trendImproveThreshold &&
    latestScore >= weights.academicPassThreshold;

  let declineTriggered = false;
  if (!isSingleIsolatedDip) {
    if (scores.length === 2) {
      declineTriggered =
        scores[0] - scores[1] >= weights.trendDeclineThreshold &&
        (scores[1] < weights.academicPassThreshold || scores[0] - scores[1] >= 15);
    } else {
      declineTriggered =
        deltaFromBaseline >= weights.trendDeclineThreshold ||
        (directLatestDrop >= weights.trendDeclineThreshold && prevScore < 75);
    }
  }

  let trendStatus: RiskEvaluationResult['thresholds']['trendStatus'] = 'Stable';
  if (isSingleIsolatedDip) {
    trendStatus = 'Single Dip Watch';
    indicators.push({
      code: 'SINGLE_DIP_WATCH',
      label: 'Single isolated dip (non-penalized)',
      points: 0,
      triggered: true,
      explanation: `Latest score (${latestScore}%) dipped below ${weights.academicPassThreshold}%, but historical baseline (${baselineScore}%) remains strong; not penalized as a multi-attempt decline.`,
      category: 'trend',
    });
  } else if (isImproving) {
    trendStatus = 'Improving';
    // Anti-double-counting / recovery awareness: if historical low average triggered +2 yet student passed last 2 attempts with >=10pt gain, grant 1 pt recovery relief
    const recoveryAdjustment = avgBelow && !hasConsecutiveLow ? -1 : 0;
    totalRiskPoints = Math.max(0, totalRiskPoints + recoveryAdjustment);
    indicators.push({
      code: 'IMPROVING_TREND',
      label: 'Consistent recent improvement',
      points: recoveryAdjustment,
      triggered: true,
      explanation: `Consistent improvement observed (+${round1(recentScore - baselineScore)} pts vs historical baseline).`,
      category: 'trend',
    });
    reasons.push(`Consistent improvement observed (+${round1(recentScore - baselineScore)} pts above baseline).`);
  }

  indicators.push({
    code: 'RECENT_DECLINE',
    label: `Recent decline of at least ${weights.trendDeclineThreshold} points`,
    points: declineTriggered ? weights.declineWeight : 0,
    triggered: declineTriggered,
    explanation: declineTriggered
      ? `Scores declined across recent attempts (baseline ${baselineScore}% → recent ${recentScore}%).`
      : `No sustained decline of ${weights.trendDeclineThreshold}+ points detected.`,
    category: 'trend',
  });
  if (declineTriggered) {
    trendStatus = 'Declining';
    totalRiskPoints += weights.declineWeight;
    reasons.push(`Scores declined across recent attempts (baseline ${baselineScore}% → recent ${recentScore}%).`);
  }

  // 4. Engagement Threshold: Dynamic course-stage inactivity (excluding scheduled break days)
  const thresholdDays = stage.inactivityThresholdDays;
  const inactivityTriggered =
    !stage.gracePeriod &&
    effectiveDaysSinceLastAttempt !== null &&
    effectiveDaysSinceLastAttempt >= thresholdDays;

  const inactivityExplanation = stage.gracePeriod
    ? `Course is in ${stage.name} grace period (Week ${currentWeek}); inactivity penalties suspended.`
    : inactivityTriggered
      ? excludedBreakDays > 0
        ? `Inactive for ${effectiveDaysSinceLastAttempt} effective days (${rawDaysSinceLastAttempt} calendar days minus ${excludedBreakDays} unscheduled break days; threshold: ${thresholdDays} days in ${stage.name}).`
        : `Inactive for ${effectiveDaysSinceLastAttempt} days (threshold: ${thresholdDays} days in ${stage.name} stage).`
      : `Active within the ${thresholdDays}-day ${stage.name} participation window (${effectiveDaysSinceLastAttempt ?? 0} effective days since last attempt).`;

  indicators.push({
    code: 'INACTIVITY',
    label: `Inactivity (${thresholdDays}+ effective days in ${stage.name})`,
    points: inactivityTriggered ? weights.inactivityWeight : 0,
    triggered: inactivityTriggered,
    explanation: inactivityExplanation,
    category: 'engagement',
  });

  if (inactivityTriggered) {
    totalRiskPoints += weights.inactivityWeight;
    reasons.push(inactivityExplanation);
  }

  // Map score to deterministic classification: 0-1 Engaged, 2-4 At-Risk, 5+ Struggling
  let engagementStatus: EngagementStatus;
  if (totalRiskPoints >= 5) {
    engagementStatus = 'Struggling';
  } else if (totalRiskPoints >= 2) {
    engagementStatus = 'At-Risk';
  } else {
    engagementStatus = 'Engaged';
  }

  if (reasons.length === 0) {
    reasons.push(
      `Consistent participation and passing academic performance (${averageScore}% average) in ${stage.name} (Week ${currentWeek}).`
    );
  }

  return {
    engagementStatus,
    riskScore: totalRiskPoints,
    reasons,
    indicators,
    averageScore,
    baselineScore,
    recentScore,
    attemptCount,
    lastActiveAt,
    weakTopics,
    thresholds: {
      academicStatus: avgBelow || hasConsecutiveLow ? 'Below Academic Threshold' : 'Passing',
      engagementStatus: stage.gracePeriod
        ? 'Grace Period'
        : inactivityTriggered
          ? 'Disengaging'
          : 'Active',
      trendStatus,
    },
    courseContext: {
      currentWeek,
      courseDurationWeeks: courseConfig.course_duration_weeks,
      stageName: stage.name,
      dynamicInactivityThresholdDays: thresholdDays,
      rawDaysSinceLastAttempt,
      effectiveDaysSinceLastAttempt,
      excludedBreakDays,
    },
  };
}
