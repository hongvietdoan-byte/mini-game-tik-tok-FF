/**
 * @quiz/contracts — nguồn sự thật duy nhất cho schema, DTO và kiểu sự kiện.
 * Mọi package khác chỉ phụ thuộc vào đây; không package nào được định nghĩa lại các kiểu này.
 */
import { z } from 'zod';

/** Runtime toggle for public achievement presentation; scoring and persistence remain enabled. */
export const AchievementDisplaySettingsSchema = z.object({ enabled: z.boolean() }).strict();
export type AchievementDisplaySettings = z.infer<typeof AchievementDisplaySettingsSchema>;
export const AchievementDisplayUpdateSchema = AchievementDisplaySettingsSchema;
import type { AchievementId, AchievementThemePresentation } from './theme';
import { THEME_DEFAULT_TEXTS } from './theme';

export {
  THEME_ASSET_SLOTS,
  THEME_ASSET_DIRECTORY_SLOTS,
  THEME_ALLOWED_EXTENSIONS,
  THEME_TOKEN_KEY,
  THEME_GEOMETRY_TOKEN,
  CINEMA_THEME_TOKEN_KEYS,
  CINEMA_THEME_ASSET_KEYS,
  CinemaThemeTokenKeySchema,
  CinemaThemeAssetKeySchema,
  CinemaThemeSpriteIdSchema,
  CinemaThemeSpritesSchema,
  MAX_THEME_FILE_BYTES,
  ThemeAssetSlotSchema,
  ThemeAssetSlot,
  ACHIEVEMENT_IDS,
  ACHIEVEMENT_MAX_ROWS,
  ACHIEVEMENT_DISPLAY_SLOTS,
  AchievementIdSchema,
  AchievementDisplaySlotSchema,
  ThemeAchievementsSchema,
  ThemeTextsSchema,
  THEME_DEFAULT_TEXTS,
  THEME_DEFAULT_ACHIEVEMENTS,
  type AchievementId,
  type AchievementDisplaySlot,
  type AchievementThemePresentation,
  type AchievementThemeOverride,
  type AchievementThemeOverrides,
  type ThemeAchievements,
  type CinemaThemeTokenKey,
  type CinemaThemeAssetKey,
  type ThemeTexts,
  ThemeManifestSchema,
  ThemeRelativePathSchema,
  ThemeSkinSlotIdSchema,
  ThemeSkinAssetsSchema,
  ThemeSlotSchema,
  ThemeSlotRegistrySchema,
  type ResolvedTheme,
  type ThemeFont,
  type ThemeManifest,
  type ThemeSlot,
  type ThemeSlotRegistry,
} from './theme';
export { THEME_DEFAULT_TOKENS, THEME_DEFAULT_TOKEN_DESCRIPTIONS, type ThemeDefaultToken } from './theme-default-tokens';

export const CONTRACT_VERSION = 1;

// ---------------------------------------------------------------------------
// Nội dung HUD có thể tuỳ chỉnh (C-0171)
// ---------------------------------------------------------------------------

export const HUD_IMAGE_SLOTS = ['logo', 'bgQuestion', 'bgLobby', 'bgVictory'] as const;
export const HudImageSlotSchema = z.enum(HUD_IMAGE_SLOTS);
export type HudImageSlot = z.infer<typeof HudImageSlotSchema>;

export const HudImageIdSchema = z.string().regex(/^[a-f0-9]{64}\.(png|jpg|webp)$/, 'Id ảnh HUD không hợp lệ.');

function hudText(maxGraphemes: number, allowEmpty = false) {
  return z.string().trim().max(3_200).superRefine((value, ctx) => {
    if (!allowEmpty && value.length === 0) {
      ctx.addIssue({ code: 'custom', message: 'Không được để trống.' });
      return;
    }
    if (/[<>]/u.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'Không được chứa ký tự HTML.' });
      return;
    }
    const graphemes = [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(value)].length;
    if (graphemes > maxGraphemes)
      ctx.addIssue({ code: 'custom', message: `Tối đa ${maxGraphemes} ký tự hiển thị.` });
  });
}

export const HudTextsSchema = z.object({
  kicker: hudText(200),
  arenaTitle: hudText(200),
  playingLabel: hudText(200),
  roundLabel: hudText(200),
  leaderboardTitle: hudText(200),
  victoryTitle: hudText(200, true),
  brandTitleLine1: hudText(200).default(THEME_DEFAULT_TEXTS.brandTitleLine1),
  brandTitleLine2: hudText(200).default(THEME_DEFAULT_TEXTS.brandTitleLine2),
  brandTagline: hudText(200).default(THEME_DEFAULT_TEXTS.brandTagline),
  legacyBrandTitle: hudText(200).default(THEME_DEFAULT_TEXTS.legacyBrandTitle),
  arenaWelcome: hudText(200).default(THEME_DEFAULT_TEXTS.arenaWelcome),
}).strict();
export type HudTexts = z.infer<typeof HudTextsSchema>;

export const HudImagesSchema = z.object({
  logo: HudImageIdSchema.nullable(),
  bgQuestion: HudImageIdSchema.nullable(),
  bgLobby: HudImageIdSchema.nullable(),
  bgVictory: HudImageIdSchema.nullable(),
}).strict();
export type HudImages = z.infer<typeof HudImagesSchema>;

export const HudConfigSchema = z.object({
  texts: HudTextsSchema,
  images: HudImagesSchema,
  version: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
}).strict();
export type HudConfig = z.infer<typeof HudConfigSchema>;

export const HudConfigUpdateSchema = z.object({ texts: HudTextsSchema, images: HudImagesSchema }).strict();
export type HudConfigUpdate = z.infer<typeof HudConfigUpdateSchema>;

export const DEFAULT_HUD_CONFIG: HudConfig = {
  texts: {
    kicker: THEME_DEFAULT_TEXTS.kicker,
    arenaTitle: THEME_DEFAULT_TEXTS.arenaTitle,
    playingLabel: THEME_DEFAULT_TEXTS.playingLabel,
    roundLabel: THEME_DEFAULT_TEXTS.roundLabel,
    leaderboardTitle: THEME_DEFAULT_TEXTS.leaderboardTitle,
    // Bố cục Victory hiện không có tiêu đề riêng; để rỗng giữ nguyên mockup.
    victoryTitle: THEME_DEFAULT_TEXTS.victoryTitle,
    brandTitleLine1: THEME_DEFAULT_TEXTS.brandTitleLine1,
    brandTitleLine2: THEME_DEFAULT_TEXTS.brandTitleLine2,
    brandTagline: THEME_DEFAULT_TEXTS.brandTagline,
    legacyBrandTitle: THEME_DEFAULT_TEXTS.legacyBrandTitle,
    arenaWelcome: THEME_DEFAULT_TEXTS.arenaWelcome,
  },
  images: { logo: null, bgQuestion: null, bgLobby: null, bgVictory: null },
  version: 0,
};

// ---------------------------------------------------------------------------
// Trạng thái & cảnh (scene)
// ---------------------------------------------------------------------------

export const GameStateSchema = z.enum([
  'IDLE',
  'LOBBY',
  'PREPARE',
  'READING',
  'ACCEPTING',
  'REVEAL',
  'LEADERBOARD',
  'ROUND_END',
  'VICTORY',
  'INTERMISSION',
  'PAUSED',
  'CONNECTION_INTERRUPTED',
  'ERROR',
]);
export type GameState = z.infer<typeof GameStateSchema>;

export const McReadingFallbackReasonSchema = z.enum([
  'NO_AUDIO',
  'PLAYBACK_ERROR',
  'NO_OWNER',
  'TIMEOUT',
]);
export type McReadingFallbackReason = z.infer<typeof McReadingFallbackReasonSchema>;

export const McVoiceSettingsSchema = z.object({
  provider: z.literal('CLIPAI'),
  voiceName: z.literal('Kelly'),
  /** Chỉ biểu thị có token; API không trả lại token hay dạng đã che. */
  hasToken: z.boolean(),
  ready: z.boolean(),
  primaryOverlayInstanceId: z.string().nullable(),
  playerNameSpeech: z.literal('UNSUPPORTED'),
});
export type McVoiceSettings = z.infer<typeof McVoiceSettingsSchema>;

/** Tăng số này khi thay đổi luật phát voice game; cache thiếu/khác version bị bỏ qua. */
export const MC_VOICE_POLICY_VERSION = 3;

/** Voice payload game-side có allowlist hẹp; strict schema loại mọi trường danh tính người chơi. */
export const McVoiceEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('WELCOME'), scriptId: z.string().trim().min(1).max(64) }).strict(),
  z.object({
    type: z.literal('QUESTION'),
    questionInstanceId: z.string().trim().min(1).max(128),
    approvedQuestionVersion: z.string().trim().min(1).max(128),
  }).strict(),
  z.object({ type: z.literal('COUNTDOWN'), secondsRemaining: z.number().int().min(0).max(60) }).strict(),
  z.object({ type: z.literal('TIMEOUT') }).strict(),
  z.object({
    type: z.literal('SPAM_REMINDER'),
    roundId: z.string().trim().min(1).max(128),
    questionNumber: z.number().int().min(1).max(200),
  }).strict(),
  z.object({
    type: z.literal('ANSWER_REVEAL'),
    questionInstanceId: z.string().trim().min(1).max(128),
    approvedQuestionVersion: z.string().trim().min(1).max(128),
  }).strict(),
  z.object({ type: z.literal('LEADERBOARD_GENERIC'), roundId: z.string().trim().min(1).max(128) }).strict(),
  z.object({
    type: z.literal('ROUND_COMPLETE_GENERIC'),
    roundId: z.string().trim().min(1).max(128),
    scriptId: z.literal('round-complete-v1'),
  }).strict(),
  z.object({ type: z.literal('VICTORY_GENERIC'), roundId: z.string().trim().min(1).max(128) }).strict(),
  z.object({ type: z.literal('OPERATOR_CHAT'), chatId: z.string().uuid() }).strict(),
]);
export type McVoiceEvent = z.infer<typeof McVoiceEventSchema>;

export const McVoiceSettingsUpdateSchema = z.object({
  token: z.string().trim().min(1).max(4_096).optional(),
  clearToken: z.boolean().optional(),
  primaryOverlayInstanceId: z.string().trim().min(1).max(128).nullable().optional(),
  confirmPrimaryOverlayChange: z.boolean().optional(),
}).superRefine((value, ctx) => {
  if (value.clearToken && value.token !== undefined)
    ctx.addIssue({ code: 'custom', path: ['token'], message: 'Không thể vừa đặt vừa xoá token.' });
});
export type McVoiceSettingsUpdate = z.infer<typeof McVoiceSettingsUpdateSchema>;

export const McVoiceTestRequestSchema = z.object({
  confirmed: z.literal(true),
  text: z.string().trim().min(1).max(1_000),
}).strict();
export type McVoiceTestRequest = z.infer<typeof McVoiceTestRequestSchema>;

export const McVoicePreGenerateRequestSchema = z.object({
  questionIds: z.array(z.string().trim().min(1).max(64)).min(1).max(200),
}).strict().superRefine((value, ctx) => {
  if (new Set(value.questionIds).size !== value.questionIds.length)
    ctx.addIssue({ code: 'custom', path: ['questionIds'], message: 'Danh sách câu hỏi không được trùng.' });
});
export type McVoicePreGenerateRequest = z.infer<typeof McVoicePreGenerateRequestSchema>;

export const McVoicePreGenerateProgressSchema = z.object({
  jobId: z.string().min(1).max(100),
  status: z.enum(['QUEUED', 'RUNNING', 'COMPLETED', 'COMPLETED_WITH_ERRORS', 'FAILED']),
  total: z.number().int().min(0),
  completed: z.number().int().min(0),
  failed: z.number().int().min(0),
  tooLong: z.number().int().min(0),
  updatedAtMs: z.number().finite(),
});
export type McVoicePreGenerateProgress = z.infer<typeof McVoicePreGenerateProgressSchema>;

/** Trần một asset/cue; tổng bundle đọc câu hỏi có trần riêng dài hơn. */
export const MAX_MC_VOICE_ASSET_MS = 20_000;
/** Voice asset dài hơn chỉ được phép cho nội dung MC do operator tự nhập. */
export const MAX_MC_CHAT_VOICE_ASSET_MS = 35_000;
export const MAX_MC_CHAT_TEXT_CHARS = 400;
/** Một câu hỏi đã duyệt luôn đọc đủ đề và bốn đáp án, kể cả bundle dài hơn 20 giây. */
export const MAX_MC_READING_MS = 120_000;
/** Thời lượng dự phòng khi không có bundle audio MC hợp lệ. */
export const DEFAULT_MC_READING_MS = 5_000;

export const McVoiceCueEventTypeSchema = z.enum([
  'WELCOME', 'QUESTION', 'COUNTDOWN', 'TIMEOUT', 'SPAM_REMINDER', 'ANSWER_REVEAL', 'LEADERBOARD_GENERIC', 'ROUND_COMPLETE_GENERIC', 'VICTORY_GENERIC', 'OPERATOR_CHAT',
]);
export type McVoiceCueEventType = z.infer<typeof McVoiceCueEventTypeSchema>;

/** Tín hiệu một lần qua STATE_SNAPSHOT; URL chỉ trỏ tới hash asset công khai đã cache. */
export const McVoiceCueSchema = z.object({
  cueId: z.string().uuid(),
  eventType: McVoiceCueEventTypeSchema,
  assetUrl: z.string().regex(/^\/api\/mc-voice\/assets\/[a-f0-9]{64}$/),
  durationMs: z.number().int().min(1).max(MAX_MC_CHAT_VOICE_ASSET_MS),
  startsAtServerMs: z.number().finite().nonnegative(),
  bubbleText: z.string().trim().min(1).max(300).optional(),
}).strict().superRefine((cue, context) => {
  if (cue.eventType !== 'OPERATOR_CHAT' && cue.durationMs > MAX_MC_VOICE_ASSET_MS) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['durationMs'], message: 'Voice cue hệ thống tối đa 20 giây.' });
  }
});
export type McVoiceCue = z.infer<typeof McVoiceCueSchema>;

export const McModeSchema = z.enum(['AUTO', 'MANUAL_SHOW', 'MANUAL_HIDE']);
export type McMode = z.infer<typeof McModeSchema>;

/** Public MC state. Defaults keep older Cinema snapshots readable during the additive rollout. */
export const McDirectorStateSchema = z.object({
  visible: z.boolean(),
  mode: McModeSchema.default('AUTO'),
  text: z.string().nullable(),
  pose: z.string().default('IDLE'),
  cueId: z.string().nullable().default(null),
  autoHideAfterMs: z.number().int().nonnegative().default(4_000),
}).strict();
export type McDirectorState = z.infer<typeof McDirectorStateSchema>;

export const McVisibilityRequestSchema = z.object({ mode: McModeSchema }).strict();
export type McVisibilityRequest = z.infer<typeof McVisibilityRequestSchema>;

/** Stable namespace for MC automation rules; legacy Quiz event names map to quiz.<name>. */
export const McEventKeySchema = z.string().regex(/^(quiz|cinema)\.[A-Za-z][A-Za-z0-9_-]*(?:\.[A-Za-z][A-Za-z0-9_-]*)*$/);
export type McEventKey = z.infer<typeof McEventKeySchema>;

export const McChatTextSchema = z.string().trim().min(1).max(MAX_MC_CHAT_TEXT_CHARS);
export const McChatRequestSchema = z.object({ text: McChatTextSchema, speak: z.boolean().default(true) }).strict();
export const McChatPresetRequestSchema = z.object({ text: McChatTextSchema }).strict();
export const McChatPresetSchema = z.object({ id: z.string().uuid(), text: McChatTextSchema }).strict();
export type McChatPreset = z.infer<typeof McChatPresetSchema>;

export const McChatQueueItemSchema = z.object({
  id: z.string().uuid(),
  text: McChatTextSchema,
  speak: z.boolean(),
  status: z.enum(['GENERATING', 'QUEUED', 'PLAYING', 'DONE', 'ERROR', 'CANCELLED']),
  createdAtMs: z.number().finite(),
  updatedAtMs: z.number().finite(),
  errorMessage: z.string().max(200).optional(),
}).strict();
export type McChatQueueItem = z.infer<typeof McChatQueueItemSchema>;

/** Lịch countdown gửi một lần khi câu vào ACCEPTING; overlay tự xếp lịch theo giờ server. */
export const McVoiceCountdownCueSchema = z.object({
  cueId: z.string().uuid(),
  secondsRemaining: z.union([z.literal(10), z.literal(5), z.literal(4), z.literal(3), z.literal(2), z.literal(1)]),
  assetId: z.string().regex(/^[a-f0-9]{64}$/),
  durationMs: z.number().int().min(1).max(MAX_MC_VOICE_ASSET_MS),
  startsAtServerMs: z.number().finite().nonnegative(),
}).strict();
export type McVoiceCountdownCue = z.infer<typeof McVoiceCountdownCueSchema>;

export const McVoiceCountdownScheduleSchema = z.object({
  scheduleId: z.string().uuid(),
  questionInstanceId: z.string().min(1).max(200),
  cues: z.array(McVoiceCountdownCueSchema).min(1).max(6),
}).strict();
export type McVoiceCountdownSchedule = z.infer<typeof McVoiceCountdownScheduleSchema>;

export const SceneSchema = z.enum([
  'LOBBY',
  'QUESTION',
  'REVEAL',
  'INTERIM_TOP10',
  'ROUND_WINNER',
  'VICTORY',
  'INTERMISSION',
  'CONNECTION_LOST',
]);
export type Scene = z.infer<typeof SceneSchema>;

export const OptionIdSchema = z.enum(['A', 'B', 'C', 'D']);
export type OptionId = z.infer<typeof OptionIdSchema>;
export const OPTION_IDS: readonly OptionId[] = ['A', 'B', 'C', 'D'];

export const LiveSourceSchema = z.enum(['MOCK', 'TIKTOK']);
export type LiveSource = z.infer<typeof LiveSourceSchema>;

// ---------------------------------------------------------------------------
// Comment (mục 4 của đặc tả)
// ---------------------------------------------------------------------------

export const CommentEventSchema = z.object({
  source: LiveSourceSchema,
  eventId: z.string().min(1).max(200).optional(),
  userId: z.string().min(1).max(200),
  uniqueId: z.string().trim().max(200).optional(),
  displayName: z.string().max(400),
  text: z.string().max(2000),
  receivedAtMs: z.number().finite(),
  sourceTimestampMs: z.number().finite().optional(),
});
export type CommentEvent = z.infer<typeof CommentEventSchema>;

/** Comment thô từ adapter — server đóng dấu receivedAtMs tại biên. */
export type RawComment = Omit<CommentEvent, 'receivedAtMs'>;

export const RejectReasonSchema = z.enum([
  'INVALID_EVENT',
  'NOT_AN_ANSWER',
  'NOT_ACCEPTING',
  'EARLY',
  'LATE',
  'DUPLICATE_EVENT',
  'DUPLICATE_ANSWER',
  'STALE_SOURCE_TIMESTAMP',
]);
export type RejectReason = z.infer<typeof RejectReasonSchema>;

export const SpamWarningReasonSchema = z.enum(['DUPLICATE_ANSWER', 'NOT_ACCEPTING', 'EARLY', 'LATE']);
export type SpamWarningReason = z.infer<typeof SpamWarningReasonSchema>;

export type IngestMetrics = {
  received: number;
  accepted: number;
  rejected: Record<RejectReason, number>;
};

// ---------------------------------------------------------------------------
// Câu hỏi (mục 6)
// ---------------------------------------------------------------------------

export const DifficultySchema = z.enum(['EASY', 'MEDIUM', 'HARD']);
export type Difficulty = z.infer<typeof DifficultySchema>;
export const QUESTION_SELECTION_MODES = ['RANDOM', 'DIFFICULTY'] as const;
export const QuestionSelectionModeSchema = z.enum(QUESTION_SELECTION_MODES);
export type QuestionSelectionMode = z.infer<typeof QuestionSelectionModeSchema>;

/** Tỷ lệ mục tiêu cho vòng 15 câu; selector tự co giãn cho 10/20 câu. */
export const DEFAULT_DIFFICULTY_TARGETS = { EASY: 7, MEDIUM: 5, HARD: 3 } as const;
export const DifficultyTargetsSchema = z.object({
  EASY: z.number().int().min(0).max(20).default(DEFAULT_DIFFICULTY_TARGETS.EASY),
  MEDIUM: z.number().int().min(0).max(20).default(DEFAULT_DIFFICULTY_TARGETS.MEDIUM),
  HARD: z.number().int().min(0).max(20).default(DEFAULT_DIFFICULTY_TARGETS.HARD),
}).refine((targets) => targets.EASY + targets.MEDIUM + targets.HARD > 0, 'Ít nhất một mục tiêu độ khó phải lớn hơn 0');
export type DifficultyTargets = z.infer<typeof DifficultyTargetsSchema>;

export const VerificationStatusSchema = z.enum([
  'UNVERIFIED',
  'VERIFIED',
  'OPERATOR_VERIFIED',
  /** Câu hỏi hư cấu / demo — chỉ được dùng trong phiên MOCK và luôn gắn nhãn DEMO. */
  'DEMO',
]);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const ApprovalStatusSchema = z.enum([
  'DRAFT',
  'NEEDS_EVIDENCE',
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
  'ARCHIVED',
]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const QUESTION_LIMITS = { promptMax: 220, optionMax: 90, explanationMax: 400 } as const;

export const QuestionOptionSchema = z.object({
  id: z.string().min(1).max(64),
  text: z.string().trim().min(1).max(QUESTION_LIMITS.optionMax),
});

export const QuestionSchema = z
  .object({
    id: z.string().min(1).max(64),
    packId: z.string().min(1).max(64),
    subtopicId: z.string().min(1).max(64),
    prompt: z.string().trim().min(1).max(QUESTION_LIMITS.promptMax),
    options: z.array(QuestionOptionSchema).length(4),
    correctOptionId: z.string().min(1),
    explanation: z.string().max(QUESTION_LIMITS.explanationMax).default(''),
    /** Câu cũ chưa gán độ khó được xem là mức vừa. */
    difficulty: DifficultySchema.default('MEDIUM'),
    tags: z.array(z.string().max(40)).max(20).default([]),
    sourceRefs: z.array(z.string().max(200)).max(20).default([]),
    verificationStatus: VerificationStatusSchema,
    approvalStatus: ApprovalStatusSchema,
    version: z.number().int().min(1).default(1),
    media: z.object({ assetId: z.string().min(1) }).nullable().default(null),
    validFrom: z.number().nullable().default(null),
    validUntil: z.number().nullable().default(null),
    lastUsedAt: z.number().nullable().default(null),
  })
  .superRefine((q, ctx) => {
    const ids = new Set(q.options.map((o) => o.id));
    if (ids.size !== 4) ctx.addIssue({ code: 'custom', message: 'option id phải duy nhất' });
    const texts = new Set(q.options.map((o) => o.text.trim().toLocaleLowerCase('vi')));
    if (texts.size !== 4) ctx.addIssue({ code: 'custom', message: '4 đáp án phải khác nhau' });
    if (!ids.has(q.correctOptionId))
      ctx.addIssue({ code: 'custom', message: 'correctOptionId không thuộc options' });
  });
export type Question = z.infer<typeof QuestionSchema>;

/** Ngưỡng cảnh báo nội dung trong danh sách và tuyển chọn; vượt ngưỡng không từ chối câu. */
export const QUESTION_WARNING_LIMITS = { promptMax: 110, optionMax: 28 } as const;
/** Mốc hiển thị đã duyệt; preflight dùng để cảnh báo câu APPROVED dài hơn khung. */
export const QUESTION_DISPLAY_LIMITS = { promptMax: 160, optionMax: 45 } as const;

export type QuestionLengthWarning = {
  code: 'TOO_LONG';
  field: 'prompt' | 'option';
  characterCount: number;
  limit: number;
  optionId?: string;
};

function questionCharacterCount(value: string): number {
  return Array.from(value.trim()).length;
}

/** Trả về cảnh báo cho từng trường vượt ngưỡng; không biến cảnh báo thành lỗi validation. */
export function questionLengthWarnings(
  question: Pick<Question, 'prompt' | 'options'>,
  limits: { promptMax: number; optionMax: number } = QUESTION_WARNING_LIMITS,
): QuestionLengthWarning[] {
  const warnings: QuestionLengthWarning[] = [];
  const promptLength = questionCharacterCount(question.prompt);
  if (promptLength > limits.promptMax) {
    warnings.push({
      code: 'TOO_LONG',
      field: 'prompt',
      characterCount: promptLength,
      limit: limits.promptMax,
    });
  }
  for (const option of question.options) {
    const optionLength = questionCharacterCount(option.text);
    if (optionLength > limits.optionMax) {
      warnings.push({
        code: 'TOO_LONG',
        field: 'option',
        optionId: option.id,
        characterCount: optionLength,
        limit: limits.optionMax,
      });
    }
  }
  return warnings;
}

/** Ảnh chụp bất biến của câu hỏi tại thời điểm tạo vòng (đã xáo đáp án). */
export type QuestionSnapshot = {
  questionInstanceId: string;
  questionId: string;
  questionVersion: number;
  index: number;
  prompt: string;
  /** Theo thứ tự hiển thị A..D sau khi xáo. */
  options: { id: OptionId; text: string; originalOptionId: string }[];
  correctOptionId: OptionId;
  explanation: string;
  difficulty: Difficulty;
  subtopicId: string;
  isDemo: boolean;
};

/** Phiên bản công khai — KHÔNG BAO GIỜ chứa đáp án đúng. */
export type PublicQuestion = {
  questionInstanceId: string;
  index: number;
  prompt: string;
  /** Rỗng ở PREPARE; hiện đủ bốn đáp án từ READING nhưng không bao giờ kèm đáp án đúng. */
  options: { id: OptionId; text: string }[];
  optionsVisible: boolean;
  isDemo: boolean;
};

/** MC Kelly — MC cố định, KHÔNG phải người chơi (V3 §7). */
export const McStateSchema = z.enum(['idle', 'welcome', 'ask', 'react', 'celebrate']);
export type McState = z.infer<typeof McStateSchema>;
export type McView = { state: McState; bubble: string };

// ---------------------------------------------------------------------------
// Cấu hình
// ---------------------------------------------------------------------------

export const TimingsSchema = z.object({
  lobbyMs: z.number().int().min(0).max(600_000).default(30_000),
  prepareMs: z.number().int().min(500).max(60_000).default(6_000),
  answerMs: z.number().int().min(3_000).max(120_000).default(20_000),
  revealMs: z.number().int().min(500).max(60_000).default(7_000),
  leaderboardMs: z.number().int().min(500).max(60_000).default(9_000),
  /** BXH lớn ở mốc (mỗi leaderboardInterval câu + câu cuối) — V3: 5–8 s. Thiếu → 6 s. */
  bigLeaderboardMs: z.number().int().min(500).max(60_000).optional(),
  roundEndMs: z.number().int().min(0).max(60_000).default(2_000),
  victoryMs: z.number().int().min(1_000).max(120_000).default(10_000),
  intermissionMs: z.number().int().min(1_000).max(600_000).default(30_000),
});
export type Timings = z.infer<typeof TimingsSchema>;
export const DEFAULT_TIMINGS: Timings = TimingsSchema.parse({});

export const QuestionsPerRoundSchema = z.union([z.literal(10), z.literal(15), z.literal(20)]);
export const StreamDelayModeSchema = z.enum(['AUTO', 'MANUAL']);
export type StreamDelayMode = z.infer<typeof StreamDelayModeSchema>;

export const UpdateStreamDelaySettingsSchema = z.object({
  mode: StreamDelayModeSchema,
  manualDelayMs: z.number().int().min(0).max(6_000).optional(),
}).strict().superRefine((value, ctx) => {
  if (value.mode === 'MANUAL' && value.manualDelayMs === undefined)
    ctx.addIssue({ code: 'custom', path: ['manualDelayMs'], message: 'Chế độ MANUAL cần manualDelayMs.' });
});
export type UpdateStreamDelaySettings = z.infer<typeof UpdateStreamDelaySettingsSchema>;

export const DEFAULT_PRIORITY_TOPIC_NAMES = ['FFA 2026', 'FFWS', 'Đấu Trường Bão Tố'] as const;
export const DEFAULT_PRIORITY_SHARE = 0.6;
export const PRIORITY_TOPIC_SETTINGS_KEY = 'round-selection-priority';
export const PriorityTopicSettingsSchema = z.object({
  priorityTopicNames: z.array(z.string().trim().min(1).max(60)).max(10),
  priorityShare: z.number().finite().min(0).max(1),
}).strict();
export type PriorityTopicSettings = z.infer<typeof PriorityTopicSettingsSchema>;
export const PriorityTopicOptionSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(60),
  approvedCount: z.number().int().min(0),
}).strict();
export type PriorityTopicOption = z.infer<typeof PriorityTopicOptionSchema>;
export const PriorityTopicSettingsResponseSchema = PriorityTopicSettingsSchema.extend({
  availableTopics: z.array(PriorityTopicOptionSchema),
}).strict();
export type PriorityTopicSettingsResponse = z.infer<typeof PriorityTopicSettingsResponseSchema>;

export const SessionConfigSchema = z
  .object({
    mode: LiveSourceSchema.default('MOCK'),
    /** Mã sự kiện dùng để chọn presentation override trong theme; không tham gia scoring. */
    eventId: z.string().trim().min(1).max(63).regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u,
      'Mã sự kiện chỉ gồm chữ thường, số và dấu gạch ngang.').optional(),
    packId: z.string().min(1).max(64).default('demo'),
    questionsPerRound: QuestionsPerRoundSchema.default(15),
    /** RANDOM giữ nguyên mặc định; DIFFICULTY bật phân bổ mục tiêu dễ/vừa/khó. */
    questionSelectionMode: QuestionSelectionModeSchema.default('RANDOM'),
    /** Ưu tiên chủ đề sự kiện trong mỗi vòng; có thể thay đổi qua cấu hình admin. */
    priorityTopicNames: z.array(z.string().trim().min(1).max(60)).max(10).default([...DEFAULT_PRIORITY_TOPIC_NAMES]),
    priorityShare: z.number().finite().min(0).max(1).default(DEFAULT_PRIORITY_SHARE),
    /** Mục tiêu gốc tương ứng 15 câu; được co giãn theo questionsPerRound. */
    difficultyTargets: DifficultyTargetsSchema.default({}),
    /** Cho phép lệch tối đa quanh mục tiêu khi cần; thiếu kho vẫn bù mức gần nhất. */
    difficultyTolerance: z.number().int().min(0).max(2).default(2),
    /** Hiện Top 10 đầy đủ sau mỗi N câu (mặc định 5) và luôn sau câu cuối. */
    leaderboardInterval: z.number().int().min(1).max(20).default(5),
    /** Thưởng tốc độ tối đa cho câu đúng (0 = tắt). Người dùng chốt 11/11: có thưởng tốc độ. */
    speedBonusMax: z.number().int().min(0).max(500).default(50),
    /** KAHOOT (mặc định, người dùng chốt 11/11): 500–1000/câu đúng theo tốc độ + chuỗi tới +500. CLASSIC: 100 + speedBonusMax + mốc 3/5/10. */
    scoringMode: z.enum(['KAHOOT', 'CLASSIC']).default('KAHOOT'),
    /** Bù trễ LIVE tự học giữa các câu; câu đầu mặc định 2 giây. */
    streamDelayMode: StreamDelayModeSchema.default('AUTO'),
    /** Mức cố định khi MANUAL; luôn kẹp 0–6 giây. */
    streamDelayManualMs: z.number().int().min(0).max(6_000).default(2_000),
    timings: TimingsSchema.default({}),
    /** Bật luồng MC Voice cho phiên; mặc định tắt để phiên cũ tiếp tục PREPARE → ACCEPTING. */
    mcVoiceEnabled: z.boolean().optional(),
    /** Thời gian chờ tối đa cho audio câu đầu vòng; 0 để bỏ qua thời gian chờ. */
    mcVoiceStartWaitMs: z.number().int().min(0).max(30_000).default(30_000),
    /** Chỉ hợp lệ trong MOCK. */
    speedMultiplier: z.number().min(1).max(200).default(1),
    /** Cho phép câu hỏi DEMO/hư cấu — chỉ hợp lệ trong MOCK. */
    allowDemoQuestions: z.boolean().default(false),
    seed: z.number().int().optional(),
    /** Bỏ comment có sourceTimestamp cũ hơn ngưỡng này so với lúc nhận (cách ly sự kiện trễ). */
    maxSourceLagMs: z.number().int().min(0).max(60_000).default(5_000),
    /** Ngưỡng cảnh báo comment đáp án bị từ chối trong cửa sổ trượt; chỉ cảnh báo, không xử phạt. */
    spamWarningThreshold: z.number().int().min(1).max(10_000).default(5),
    spamWarningWindowMs: z.number().int().min(1_000).max(600_000).default(30_000),
    /** Cụm comment để giành ghế trong LOBBY; chỉ dùng để hiển thị, không tạo đáp án. */
    lobbySeatKeyword: z.string().trim().min(1).max(80).default('free fire'),
    /** @username tài khoản TikTok đang phát LIVE — bắt buộc khi mode = TIKTOK. */
    /** Bộ mã nhân vật chibi để gán cho khán giả (Theme Pack sẽ cung cấp; mặc định chibi-01..12). */
    characterPool: z.array(z.string().min(1).max(64)).min(1).max(200).optional(),
    /** Xoay ghế mỗi N câu (0 = tắt). */
    audienceRotateEvery: z.number().int().min(0).max(20).default(2),
    /** Giữ cố định ghế của Top N (0–5). */
    audiencePinTop: z.number().int().min(0).max(5).default(3),
    tiktokUsername: z
      .string()
      .trim()
      .max(120)
      .regex(/^(https?:\/\/(www\.)?tiktok\.com\/)?@?[A-Za-z0-9._]{2,24}(\/live)?\/?$/, 'TikTok username không hợp lệ')
      .optional(),
  })
  .superRefine((c, ctx) => {
    if (c.mode !== 'MOCK' && c.speedMultiplier !== 1)
      ctx.addIssue({ code: 'custom', message: 'speedMultiplier chỉ dùng được trong MOCK' });
    if (c.mode !== 'MOCK' && c.allowDemoQuestions)
      ctx.addIssue({ code: 'custom', message: 'Câu hỏi DEMO không được vào LIVE thật' });
    if (c.mode === 'TIKTOK' && !c.tiktokUsername)
      ctx.addIssue({ code: 'custom', path: ['tiktokUsername'], message: 'Cần TikTok username của tài khoản đang LIVE' });
  });

export const QuestionReviewSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().trim().max(500).optional(),
  operatorId: z.string().trim().min(1).max(100).default('operator'),
});
export type QuestionReview = z.infer<typeof QuestionReviewSchema>;
type SessionConfigOutput = z.infer<typeof SessionConfigSchema>;
/** Các trường mới có schema default vẫn optional ở type đầu vào để giữ tương thích caller cũ. */
export type SessionConfig =
  Omit<
    SessionConfigOutput,
    'questionSelectionMode' | 'priorityTopicNames' | 'priorityShare' | 'difficultyTargets' | 'difficultyTolerance' | 'spamWarningThreshold' | 'spamWarningWindowMs' | 'mcVoiceStartWaitMs' | 'lobbySeatKeyword' | 'streamDelayMode' | 'streamDelayManualMs'
  > &
  Partial<
    Pick<
      SessionConfigOutput,
      'questionSelectionMode' | 'priorityTopicNames' | 'priorityShare' | 'difficultyTargets' | 'difficultyTolerance' | 'spamWarningThreshold' | 'spamWarningWindowMs' | 'mcVoiceStartWaitMs' | 'lobbySeatKeyword' | 'streamDelayMode' | 'streamDelayManualMs'
    >
  >;

/**
 * Vùng an toàn (px trên khung 1080×1920). GIÁ TRỊ MẶC ĐỊNH LÀ PRESET THỬ NGHIỆM BẢO THỦ,
 * KHÔNG PHẢI đặc tả chính thức của TikTok — phải tinh chỉnh theo thiết bị (Phase 5).
 */
export const SafeZonePresetSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().max(100),
  top: z.number().int().min(0).max(1920),
  bottom: z.number().int().min(0).max(1920),
  left: z.number().int().min(0).max(1080),
  right: z.number().int().min(0).max(1080),
  /**
   * Dải cấm bên phải chỉ áp dụng từ toạ độ y này trở xuống (thanh nút bên phải của TikTok LIVE nằm ở nửa dưới).
   * 0 = áp dụng toàn chiều cao. Là GIẢ ĐỊNH — phải đo trên điện thoại thật.
   */
  rightFromY: z.number().int().min(0).max(1920).default(0),
  commentRegion: z
    .object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() })
    .nullable()
    .default(null),
  official: z.literal(false).default(false),
});
export type SafeZonePreset = z.infer<typeof SafeZonePresetSchema>;
export const INITIAL_TEST_SAFE_ZONE: SafeZonePreset = {
  id: 'initial-conservative-test',
  label: 'Preset thử nghiệm ban đầu (chưa hiệu chỉnh, không phải số chính thức của TikTok)',
  top: 230,
  bottom: 690,
  left: 0,
  right: 130,
  rightFromY: 1000,
  commentRegion: null,
  official: false,
};

// ---------------------------------------------------------------------------
// Lệnh điều hành (mục 3, 12)
// ---------------------------------------------------------------------------

const reason = z.string().trim().min(3, 'Bắt buộc nêu lý do (≥ 3 ký tự)').max(500);
const optReason = z.string().trim().max(500).optional();

export const CommandBodySchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('OPEN_LOBBY'), reason: optReason }),
  z.object({
    type: z.literal('START_ROUND'),
    reason: optReason,
    questionCount: QuestionsPerRoundSchema.optional(),
    /** Chỉ dùng khi ngân hàng thiếu câu: operator CHỦ ĐỘNG cho phép lặp lại. */
    allowReuse: z.boolean().optional(),
    /** Operator bỏ qua thời gian chờ audio câu 1 đang được chuẩn bị. */
    startImmediately: z.boolean().optional(),
  }),
  z.object({ type: z.literal('PAUSE'), reason: optReason }),
  z.object({ type: z.literal('RESUME'), reason: optReason }),
  z.object({ type: z.literal('MANUAL_NEXT'), reason: optReason }),
  z.object({ type: z.literal('NEXT_ROUND'), reason: optReason }),
  z.object({ type: z.literal('SET_AUTO_MODE'), enabled: z.boolean(), reason: optReason }),
  z.object({ type: z.literal('SET_LOBBY_AUTO_START'), enabled: z.boolean(), reason: optReason }),
  // --- Hành động nguy hiểm: bắt buộc lý do ---
  z.object({ type: z.literal('SKIP_QUESTION'), reason }),
  z.object({ type: z.literal('VOID_QUESTION'), reason }),
  z.object({
    type: z.literal('RESTART_ROUND'),
    reason,
    questionCount: QuestionsPerRoundSchema.optional(),
    allowReuse: z.boolean().optional(),
  }),
  z.object({ type: z.literal('STOP'), reason }),
  z.object({
    type: z.literal('RESOLVE_RECOVERY'),
    decision: z.enum(['RESUME', 'VOID', 'STOP']),
    reason,
  }),
]);
export type CommandBody = z.infer<typeof CommandBodySchema>;
export type CommandType = CommandBody['type'];

export const DANGEROUS_COMMANDS: readonly CommandType[] = [
  'SKIP_QUESTION',
  'VOID_QUESTION',
  'RESTART_ROUND',
  'STOP',
  'RESOLVE_RECOVERY',
];

export const CommandEnvelopeSchema = z.object({
  /** Khoá idempotency — gửi lại cùng commandId không tạo thêm chuyển trạng thái. */
  commandId: z.string().min(8).max(100),
  expectedStateVersion: z.number().int().min(0),
  operatorId: z.string().min(1).max(100),
  requestedAtMs: z.number().finite(),
  command: CommandBodySchema,
});
export type CommandEnvelope = z.infer<typeof CommandEnvelopeSchema>;

export const CommandErrorCodeSchema = z.enum([
  'STALE_STATE_VERSION',
  'ILLEGAL_TRANSITION',
  'SESSION_CLOSED',
  'RECOVERY_PENDING',
  'CONNECTION_NOT_READY',
  'INSUFFICIENT_QUESTIONS',
  'NOT_ALLOWED_IN_MODE',
  'PREFLIGHT_FAILED',
  'VALIDATION_FAILED',
]);
export type CommandErrorCode = z.infer<typeof CommandErrorCodeSchema>;

export type CommandResult =
  | { ok: true; stateVersion: number; state: GameState; duplicate: boolean }
  | {
      ok: false;
      code: CommandErrorCode;
      message: string;
      stateVersion: number;
      duplicate: boolean;
      details?: unknown;
    };

// ---------------------------------------------------------------------------
// Bảng xếp hạng (mục 5)
// ---------------------------------------------------------------------------

export type LeaderboardEntry = {
  /** Hạng dùng chung khi hoà tuyệt đối (1,1,3…). */
  rank: number;
  tied: boolean;
  playerId: string;
  displayName: string;
  score: number;
  correctCount: number;
  /** Nhân vật chibi đã gán cho người chơi trong vòng (V3 §11: Victory dùng đúng nhân vật, không random lại). */
  characterId?: string;
  /** Số lần LIÊN TIẾP gần nhất đứng hạng 1 sau mỗi câu (≥ 2 → huy hiệu vàng x2, x3…). Chỉ có ở người đang hạng 1. */
  top1Streak?: number;
};

/** Public DTO: opaque id theo phiên, tên chỉ được phát trong safeDisplayName. */
export type PublicPlayerDTO = {
  /** Mã ngẫu nhiên theo phiên, không phải TikTok userId hoặc playerId nội bộ. */
  playerId: string;
  safeDisplayName: string;
  score: number;
  rank: number;
  correctCount: number;
  tied: boolean;
  characterId?: string;
  top1Streak?: number;
};
export type PublicLeaderboardEntry = PublicPlayerDTO;
export type PublicPodiumSlot = { place: 1 | 2 | 3; rank: number; tied: boolean; entries: PublicLeaderboardEntry[] };
export type PublicPodium = { slots: PublicPodiumSlot[]; tieAcrossCutoff: boolean };

// ---------------------------------------------------------------------------
// Kiểm duyệt tên: chỉ DTO quản trị mới được mang rawDisplayName.
// ---------------------------------------------------------------------------

export const NameFilterRiskSchema = z.enum(['NONE', 'REVIEW', 'PARTIAL', 'HIGH', 'MANUAL_HIDE']);
export type NameFilterRisk = z.infer<typeof NameFilterRiskSchema>;

export const NameFilterRuleGroupSchema = z.enum([
  'PROFANITY', 'NSFW_SEXUAL', 'HATE_SPEECH', 'ILLEGAL_HARMFUL', 'IMPERSONATION',
]);
export type NameFilterRuleGroup = z.infer<typeof NameFilterRuleGroupSchema>;

export const NameFilterDisplayActionSchema = z.enum(['SAFE_NAME', 'ALIAS', 'PARTIAL_MASK']);
export type NameFilterDisplayAction = z.infer<typeof NameFilterDisplayActionSchema>;

/**
 * Rule shape returned inside admin settings. `id` is the ruleId, `term` is the
 * match sample, and `severity` is the PARTIAL/HIGH action level. Current
 * settings include operator-added rules only; compiled SYSTEM defaults are
 * not returned. There is no `enabled` flag: custom rules are active while
 * present and may be removed from the rules array via PUT.
 */
export const NameModerationRuleSchema = z.object({
  id: z.string().min(2).max(80),
  term: z.string().min(1).max(64),
  aliases: z.array(z.string().min(1).max(64)),
  match: z.enum(['word', 'substring']),
  group: NameFilterRuleGroupSchema,
  severity: z.enum(['PARTIAL', 'HIGH']),
  source: z.enum(['SYSTEM', 'CUSTOM']),
  separatorInsensitive: z.boolean().optional(),
}).strict();
export type NameModerationRule = z.infer<typeof NameModerationRuleSchema>;

/** Current whitelist response has no entry id; identify it by value + ruleIds. */
export const NameModerationWhitelistSchema = z.object({
  value: z.string().min(1).max(80),
  ruleIds: z.array(z.string().min(2).max(80)).min(1).max(100),
}).strict();
export type NameModerationWhitelist = z.infer<typeof NameModerationWhitelistSchema>;

export const NameModerationProtectedEntitySchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(80),
  aliases: z.array(z.string().min(1).max(80)),
  kind: z.enum(['BRAND', 'ORGANIZATION', 'ROLE']),
  source: z.enum(['SYSTEM', 'OPERATOR']),
  scope: z.literal('PLAYER_DISPLAY_NAME'),
  rule: z.literal('REVIEW_OR_HIGH_CONTEXT'),
}).strict();
export type NameModerationProtectedEntity = z.infer<typeof NameModerationProtectedEntitySchema>;

export const NameModerationVerifiedAccountSchema = z.object({
  source: z.enum(['TIKTOK', 'MOCK']),
  stableUserId: z.string().min(1).max(200),
  entityId: z.string().min(1).max(80),
}).strict();
export type NameModerationVerifiedAccount = z.infer<typeof NameModerationVerifiedAccountSchema>;

export const NameModerationSettingsSchema = z.object({
  rules: z.array(NameModerationRuleSchema),
  whitelist: z.array(NameModerationWhitelistSchema),
  version: z.number().int().nonnegative(),
  protectedEntities: z.array(NameModerationProtectedEntitySchema),
  playerNameSpeech: z.literal('UNSUPPORTED'),
  hiddenPlayerIds: z.array(z.string()),
  allowedReviewPlayerIds: z.array(z.string()),
  verifiedOfficialAccounts: z.array(NameModerationVerifiedAccountSchema),
}).strict();
export type NameModerationSettings = z.infer<typeof NameModerationSettingsSchema>;

/** GET and successful PUT return the full admin settings object. */
export const NameModerationSettingsResponseSchema = NameModerationSettingsSchema;
export type NameModerationSettingsResponse = z.infer<typeof NameModerationSettingsResponseSchema>;

/** POST mutation routes return the stored config only (without protectedEntities or playerNameSpeech). */
export const NameModerationConfigMutationResponseSchema = z.object({
  rules: z.array(NameModerationRuleSchema),
  whitelist: z.array(NameModerationWhitelistSchema),
  hiddenPlayerIds: z.array(z.string()),
  allowedReviewPlayerIds: z.array(z.string()),
  verifiedOfficialAccounts: z.array(NameModerationVerifiedAccountSchema),
  version: z.number().int().nonnegative(),
}).strict();
export type NameModerationConfigMutationResponse = z.infer<typeof NameModerationConfigMutationResponseSchema>;

/** Rules POST returns the updated config with the generated rule in `rules`; it does not return a standalone rule object. */
export const NameModerationRuleMutationResponseSchema = NameModerationConfigMutationResponseSchema;
export type NameModerationRuleMutationResponse = z.infer<typeof NameModerationRuleMutationResponseSchema>;
/** Exceptions POST returns the updated config; whitelist entries have no id, and use value + ruleIds. */
export const NameModerationExceptionMutationResponseSchema = NameModerationConfigMutationResponseSchema;
export type NameModerationExceptionMutationResponse = z.infer<typeof NameModerationExceptionMutationResponseSchema>;
export const NameModerationVisibilityResponseSchema = NameModerationConfigMutationResponseSchema;
export type NameModerationVisibilityResponse = z.infer<typeof NameModerationVisibilityResponseSchema>;
export const NameModerationReviewResponseSchema = NameModerationConfigMutationResponseSchema;
export type NameModerationReviewResponse = z.infer<typeof NameModerationReviewResponseSchema>;
export const NameModerationOfficialAccountResponseSchema = NameModerationConfigMutationResponseSchema;
export type NameModerationOfficialAccountResponse = z.infer<typeof NameModerationOfficialAccountResponseSchema>;

export const NameModerationPlayerSchema = z.object({
  /** ID nội bộ; chỉ gửi qua API quản trị có Bearer token. */
  playerId: z.string().min(1),
  rawDisplayName: z.string(),
  safeDisplayName: z.string(),
  risk: NameFilterRiskSchema,
  displayAction: NameFilterDisplayActionSchema,
  matchedRuleIds: z.array(z.string()),
  matchedRuleGroups: z.array(NameFilterRuleGroupSchema),
  requiresReview: z.boolean(),
  hidden: z.boolean(),
  reviewAllowed: z.boolean(),
  policyVersion: z.number().int().nonnegative(),
  checkedAt: z.number().finite(),
  /** null khi không ở Top 10 hiện tại. */
  rank: z.number().int().positive().nullable(),
  /** null khi đang chờ ghế hoặc không có trong khán đài. */
  seat: z.object({ slotId: z.string(), rowIndex: z.number().int().nonnegative(), seatIndex: z.number().int().nonnegative() }).strict().nullable(),
  score: z.number().finite(),
}).strict();
export type NameModerationPlayer = z.infer<typeof NameModerationPlayerSchema>;

export const NameModerationRosterSchema = z.object({
  players: z.array(NameModerationPlayerSchema),
  policyVersion: z.number().int().nonnegative(),
  playerNameSpeech: z.literal('UNSUPPORTED'),
}).strict();
export type NameModerationRoster = z.infer<typeof NameModerationRosterSchema>;

export const NameModerationAuditEntrySchema = z.object({
  id: z.string().min(1),
  at: z.number().finite(),
  actor: z.string(),
  action: z.string(),
  policyVersion: z.number().int().nonnegative(),
  targetCount: z.number().int().nonnegative(),
  ruleId: z.string().optional(),
}).strict();
export type NameModerationAuditEntry = z.infer<typeof NameModerationAuditEntrySchema>;

/** GET /api/admin/name-filter/audit accepts `limit` 1–1000, default 100. */
export const NameModerationAuditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(1_000).optional(),
}).strict();
export type NameModerationAuditQuery = z.infer<typeof NameModerationAuditQuerySchema>;

/** Response is newest-first entries; no page cursor or total count is provided. */
export const NameModerationAuditResponseSchema = z.object({
  entries: z.array(NameModerationAuditEntrySchema),
}).strict();
export type NameModerationAuditResponse = z.infer<typeof NameModerationAuditResponseSchema>;

export const NameModerationVisibilityRequestSchema = z.object({
  playerIds: z.array(z.string().min(1)).min(1).max(500),
  hidden: z.boolean(),
}).strict();
export type NameModerationVisibilityRequest = z.infer<typeof NameModerationVisibilityRequestSchema>;

export const NameModerationReviewRequestSchema = z.object({
  playerIds: z.array(z.string().min(1)).min(1).max(500),
  allowed: z.boolean(),
}).strict();
export type NameModerationReviewRequest = z.infer<typeof NameModerationReviewRequestSchema>;

export const NameModerationRuleRequestSchema = z.object({
  term: z.string().trim().min(1).max(64),
  aliases: z.array(z.string().trim().min(1).max(64)).max(20).default([]),
  match: z.enum(['word', 'substring']),
  group: NameFilterRuleGroupSchema,
  severity: z.enum(['PARTIAL', 'HIGH']),
  separatorInsensitive: z.boolean().optional(),
}).strict();
export type NameModerationRuleRequest = z.infer<typeof NameModerationRuleRequestSchema>;

export const NameModerationExceptionRequestSchema = z.object({
  value: z.string().trim().min(1).max(80),
  ruleIds: z.array(z.string().min(1)).min(1).max(100),
}).strict();
export type NameModerationExceptionRequest = z.infer<typeof NameModerationExceptionRequestSchema>;

export const NameModerationRecheckResponseSchema = z.object({
  policyVersion: z.number().int().nonnegative(),
  checked: z.number().int().nonnegative(),
  changed: z.number().int().nonnegative(),
  flagged: z.number().int().nonnegative(),
}).strict();
export type NameModerationRecheckResponse = z.infer<typeof NameModerationRecheckResponseSchema>;

export type PodiumSlot = { place: 1 | 2 | 3; rank: number; tied: boolean; entries: LeaderboardEntry[] };
export type Podium = {
  /** Tối đa 3 vị trí; KHÔNG bịa người chơi nếu thiếu. */
  slots: PodiumSlot[];
  /** true nếu nhóm đồng hạng vắt qua ngưỡng bục (cần hiển thị ĐỒNG HẠNG). */
  tieAcrossCutoff: boolean;
};

// ---------------------------------------------------------------------------
// Snapshot & thông điệp WebSocket (mục 11)
// ---------------------------------------------------------------------------

export type TimerView = {
  durationMs: number;
  remainingMs: number;
  running: boolean;
};

export type RevealView = {
  questionInstanceId: string;
  correctOptionId: OptionId;
  optionCounts: Record<OptionId, number>;
  explanation: string;
};

/** Phạm vi của một bảng xếp hạng V5. */
export type RankingScope = 'QUESTION' | 'STAGE' | 'ROUND';

/** Dòng xếp hạng công khai; playerId luôn là ID opaque do runtime phát hành. */
export type RankedEntry = {
  playerId: string;
  safeDisplayName: string;
  rank: number;
  metricValue: number;
  metricUnit: 'ms' | 'points' | 'questions' | 'places' | 'percent';
  tied: boolean;
  /** Nhân vật cố định của người chơi trong vòng; server không chọn ảnh thay thế khi thiếu. */
  characterId?: string;
};

/** Mốc câu hỏi của một chặng, đánh số câu từ 1. */
export type StageDefinition = {
  stageId: string;
  stageIndex: number;
  firstQuestionIndex: number;
  lastQuestionIndex: number;
};

/** Payload được lưu trong entries_json của ranking_snapshots. */
export type RankingSnapshotEntries = {
  metricKey: string;
  entries: RankedEntry[];
  totalQualified: number;
  tiedOverflowCount: number;
  /** Chỉ có ở danh hiệu cộng đồng; entries vẫn rỗng, không tạo Top giả. */
  aggregateCount?: number;
  /** ID nhận thưởng nội bộ để đồng hạng qua ngưỡng cũng idempotent; không đưa vào PublicSnapshot. */
  awardPlayerIds?: string[];
  /** Compact full tie awards; public ranking entries remain capped to Top N. */
  awardGroups?: { rank: number; metricValue: number; tied: boolean; playerIds: string[] }[];
};

/** Bản public đã opaque playerId và lọc tên; snapshot cũ không cần trường này. */
export type PublicAchievementSnapshot = {
  achievementId: AchievementId;
  scope: 'STAGE' | 'ROUND';
  scopeId: string;
  metricKey: string;
  entries: RankedEntry[];
  totalQualified: number;
  tiedOverflowCount: number;
  aggregateCount?: number;
  revision: number;
  /** Trình bày đã gộp event > theme > application fallback; không ảnh hưởng metric. */
  presentation?: AchievementThemePresentation;
};

/** Snapshot bền vững; revision tăng khi nội dung bảng thay đổi sau void/regrade. */
export type RankingSnapshot = RankingSnapshotEntries & {
  roundId: string;
  scope: RankingScope;
  scopeId: string;
  achievementId: string;
  finalizedAtMs: number;
  revision: number;
};

export type QuestionTop3View = {
  questionInstanceId: string;
  entries: RankedEntry[];
  totalQualified: number;
  tiedOverflowCount: number;
  revision: number;
};

export type StageTop3View = {
  stage: StageDefinition;
  entries: RankedEntry[];
  totalQualified: number;
  tiedOverflowCount: number;
  revision: number;
};

/** Public-safe winner of one question; `publicPlayerId` is opaque and `seatId` matches AudienceSeatView.slotId. */
export type FastestCorrectAnswer = {
  questionInstanceId: string;
  publicPlayerId: string;
  seatId: string | null;
  safeDisplayName: string;
  responseMs: number;
};

export type ConnectionStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'BLOCKED';

/** Một ghế khán giả trên overlay (V3 §6). KHÔNG chứa playerId/userId — chỉ dữ liệu hiển thị. */
export type AudienceSeatView = {
  slotId: string;
  rowIndex: number;
  seatIndex: number;
  /** Toạ độ chân nhân vật trên khung 1080×1920. */
  x: number;
  y: number;
  scale: number;
  depth: number;
  occupant: {
    safeDisplayName: string;
    characterId: string;
    pinned: boolean;
    /** Chỉ có sau khi công bố đáp án: người ngồi ghế trả lời đúng / sai / không trả lời câu này. */
    result: 'correct' | 'wrong' | 'none' | null;
  } | null;
};
export type AudienceView = {
  rotationId: number;
  seats: AudienceSeatView[];
  /** Người đã tham gia nhưng chưa có ghế (vẫn được chấm điểm bình thường). */
  queued: number;
  total: number;
};

/** Chủ ngai dùng cùng playerId opaque như PublicLeaderboardEntry. */
export type ThroneHolderView = {
  playerId: string;
  safeDisplayName: string;
  characterId: string;
  score: number;
  /** Chuỗi trả lời đúng hiện tại tại mốc chốt gần nhất. */
  streak: number;
};
export type ThroneView =
  | { state: 'LOCKED'; unlockAfterQuestion: 5 }
  | { state: 'EMPTY'; unlockAfterQuestion: 5 }
  | { state: 'HELD'; unlockAfterQuestion: 5; holder: ThroneHolderView };

// ---------------------------------------------------------------------------
// Cinema Mode (P1 shell; poll remains disabled until Phase 2)
// ---------------------------------------------------------------------------

export const AppModeSchema = z.enum(['QUIZ', 'CINEMA']);
export type AppMode = z.infer<typeof AppModeSchema>;
export const CinemaMediaStateSchema = z.enum(['EMPTY', 'LOADING', 'READY', 'PLAYING', 'PAUSED', 'ENDED', 'ERROR']);
export type CinemaMediaState = z.infer<typeof CinemaMediaStateSchema>;
export const CinemaMediaBeatStatusSchema = z.enum(['NONE', 'ANALYZING', 'READY', 'LOW_CONFIDENCE', 'UNSUPPORTED', 'FAILED']);
export type CinemaMediaBeatStatus = z.infer<typeof CinemaMediaBeatStatusSchema>;
export const CinemaMediaKindSchema = z.enum(['LOCAL', 'YOUTUBE', 'DRIVE']);
export type CinemaMediaKind = z.infer<typeof CinemaMediaKindSchema>;
export const CinemaMediaUsageSchema = z.enum(['PLAYBACK', 'BACKGROUND']);
export type CinemaMediaUsage = z.infer<typeof CinemaMediaUsageSchema>;
export const CinemaLightingSchema = z.enum(['PLAYING', 'WAITING', 'RESULT']);
export type CinemaLighting = z.infer<typeof CinemaLightingSchema>;
export const CINEMA_WAITING_MUSIC_TRACKS = [
  { id: 'cinema-waiting-1', name: 'Disco funk', assetUrl: '/assets/audio/cinema-waiting-1.ogg' },
  { id: 'cinema-waiting-2', name: 'Aurora Ride', assetUrl: '/assets/audio/cinema-waiting-2.ogg' },
] as const;
export const CinemaWaitingMusicTrackIdSchema = z.enum(['cinema-waiting-1', 'cinema-waiting-2']);
export type CinemaWaitingMusicTrackId = z.infer<typeof CinemaWaitingMusicTrackIdSchema>;
export const CinemaWaitingMusicModeSchema = z.enum(['ROTATE', 'REPEAT_ONE']);
export type CinemaWaitingMusicMode = z.infer<typeof CinemaWaitingMusicModeSchema>;
export const CinemaAudioPlaybackSchema = z.object({
  state: z.enum(['PLAYING', 'PAUSED', 'STOPPED', 'UNAVAILABLE']),
  trackId: CinemaWaitingMusicTrackIdSchema.nullable(),
  positionMs: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative().nullable(),
  updatedAtMs: z.number().int().nonnegative(),
}).strict();
export type CinemaAudioPlayback = z.infer<typeof CinemaAudioPlaybackSchema>;
export const CinemaAudioStatusSchema = CinemaAudioPlaybackSchema.omit({ updatedAtMs: true });
export type CinemaAudioStatus = z.infer<typeof CinemaAudioStatusSchema>;
export const CinemaAudioCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('PREVIOUS') }).strict(),
  z.object({ type: z.literal('NEXT') }).strict(),
  z.object({ type: z.literal('SELECT'), trackId: CinemaWaitingMusicTrackIdSchema }).strict(),
  z.object({ type: z.literal('PAUSE') }).strict(),
  z.object({ type: z.literal('RESUME') }).strict(),
]);
export type CinemaAudioCommand = z.infer<typeof CinemaAudioCommandSchema>;
export const CinemaAudioCommandRequestSchema = z.discriminatedUnion('type', [
  z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), type: z.literal('PREVIOUS') }).strict(),
  z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), type: z.literal('NEXT') }).strict(),
  z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), type: z.literal('SELECT'), trackId: CinemaWaitingMusicTrackIdSchema }).strict(),
  z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), type: z.literal('PAUSE') }).strict(),
  z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), type: z.literal('RESUME') }).strict(),
]);
export type CinemaAudioCommandRequest = z.infer<typeof CinemaAudioCommandRequestSchema>;
export const CinemaAudioSequencedCommandSchema = z.discriminatedUnion('type', [
  z.object({ seq: z.number().int().positive(), type: z.literal('PREVIOUS') }).strict(),
  z.object({ seq: z.number().int().positive(), type: z.literal('NEXT') }).strict(),
  z.object({ seq: z.number().int().positive(), type: z.literal('SELECT'), trackId: CinemaWaitingMusicTrackIdSchema }).strict(),
  z.object({ seq: z.number().int().positive(), type: z.literal('PAUSE') }).strict(),
  z.object({ seq: z.number().int().positive(), type: z.literal('RESUME') }).strict(),
]);
export type CinemaAudioSequencedCommand = z.infer<typeof CinemaAudioSequencedCommandSchema>;
export const CinemaAudioSnapshotSchema = z.object({
  seq: z.number().int().nonnegative(),
  command: CinemaAudioSequencedCommandSchema.nullable(),
  playback: CinemaAudioPlaybackSchema.nullable(),
}).strict();
export type CinemaAudioSnapshot = z.infer<typeof CinemaAudioSnapshotSchema>;
export const CinemaCrowdVariantSchema = z.enum(['A', 'B', 'C']);
export type CinemaCrowdVariant = z.infer<typeof CinemaCrowdVariantSchema>;
export const CinemaLightTransitionSchema = z.enum(['FAST', 'NORMAL', 'SLOW']);
export type CinemaLightTransition = z.infer<typeof CinemaLightTransitionSchema>;
export const CinemaFxSettingsSchema = z.object({
  lightsMode: z.enum(['AUTO', 'MANUAL']),
  manualLightsOn: z.boolean(),
  dimPercent: z.number().int().min(0).max(60),
  transition: CinemaLightTransitionSchema,
  sparkleEnabled: z.boolean(),
  videoSpillEnabled: z.boolean(),
  mainVideoVolumePercent: z.number().int().min(0).max(100).default(100),
  waitingMusicEnabled: z.boolean().default(true),
  waitingMusicVolumePercent: z.number().int().min(0).max(100).default(25),
  waitingMusicMode: CinemaWaitingMusicModeSchema.default('ROTATE'),
}).strict();
export type CinemaFxSettings = z.infer<typeof CinemaFxSettingsSchema>;
export const DEFAULT_CINEMA_FX: CinemaFxSettings = {
  lightsMode: 'AUTO', manualLightsOn: true, dimPercent: 35, transition: 'NORMAL',
  sparkleEnabled: false, videoSpillEnabled: false,
  mainVideoVolumePercent: 100,
  waitingMusicEnabled: true, waitingMusicVolumePercent: 25, waitingMusicMode: 'ROTATE',
};
export const CinemaFxCommandSchema = CinemaFxSettingsSchema.partial().extend({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
}).strict();
export type CinemaFxCommand = z.infer<typeof CinemaFxCommandSchema>;

export const CinemaPollDisplaySchema = z.enum(['FULL', 'COMPACT']);
export type CinemaPollDisplay = z.infer<typeof CinemaPollDisplaySchema>;

const CinemaPollOptionSchema = z.object({
  index: z.number().int().nonnegative(),
  label: z.string().min(1),
}).strict();

export const CinemaPollTallyOptionSchema = z.object({
  index: z.number().int().nonnegative(),
  votes: z.number().int().nonnegative(),
  percent: z.number().finite().min(0).max(100),
}).strict();
export const CinemaPollTallySchema = z.object({
  options: z.array(CinemaPollTallyOptionSchema).min(2).max(6),
  validVotes: z.number().int().nonnegative(),
  otherCount: z.number().int().nonnegative(),
  otherPercent: z.number().finite().min(0).max(100),
}).strict();
export type CinemaPollTally = z.infer<typeof CinemaPollTallySchema>;

export const CinemaPollSchema = z.discriminatedUnion('state', [
  z.object({ state: z.literal('IDLE') }).strict(),
  z.object({
    state: z.literal('OPEN'),
    questionId: z.string().min(1),
    title: z.string().min(1),
    subtitle: z.string().nullable(),
    options: z.array(CinemaPollOptionSchema).min(2).max(6),
    openedAtMs: z.number().int().nonnegative(),
    closesAtMs: z.number().int().nonnegative(),
    display: CinemaPollDisplaySchema,
    tally: CinemaPollTallySchema.optional(),
  }).strict(),
  z.object({
    state: z.literal('RESULT'),
    questionId: z.string().min(1),
    title: z.string().min(1),
    options: z.array(CinemaPollOptionSchema.extend({
      votes: z.number().int().nonnegative(),
      percent: z.number().finite().min(0).max(100),
    }).strict()).min(2).max(6),
    validVotes: z.number().int().nonnegative(),
    otherCount: z.number().int().nonnegative(),
    otherPercent: z.number().finite().min(0).max(100),
    closedAtMs: z.number().int().nonnegative(),
  }).strict(),
]);
export type CinemaPoll = z.infer<typeof CinemaPollSchema>;

export const CinemaPollOpenRequestSchema = z.object({
  title: z.string().trim().min(1),
  subtitle: z.string().nullable().optional(),
  options: z.array(z.string().trim().min(1)).min(2).max(6),
  durationSec: z.number().int().min(10).max(600),
  allowChange: z.boolean(),
  display: CinemaPollDisplaySchema,
}).strict();
export type CinemaPollOpenRequest = z.infer<typeof CinemaPollOpenRequestSchema>;

export const CinemaPollDisplayRequestSchema = z.object({ display: CinemaPollDisplaySchema }).strict();
export type CinemaPollDisplayRequest = z.infer<typeof CinemaPollDisplayRequestSchema>;

export const CinemaBackgroundSchema = z.object({
  mediaId: z.string().trim().min(1).max(128).nullable(),
}).strict();
export type CinemaBackground = z.infer<typeof CinemaBackgroundSchema>;

export const CinemaHypeActionSchema = z.object({
  playerId: z.string().trim().min(1).max(128),
  kind: z.enum(['QUAY', 'DEN']),
  untilMs: z.number().int().nonnegative(),
}).strict();
export type CinemaHypeAction = z.infer<typeof CinemaHypeActionSchema>;

const CinemaHypeStateObjectSchema = z.object({
  enabled: z.boolean().default(false),
  energy: z.number().int().min(0).max(100).default(0),
  partyUntilMs: z.number().int().nonnegative().nullable().default(null),
  restUntilMs: z.number().int().nonnegative().nullable().default(null),
  actions: z.array(CinemaHypeActionSchema).max(48).default([]),
}).strict();
// Legacy in-memory states may not yet carry restUntilMs; the schema supplies null at API boundaries.
export type CinemaHypeState = Omit<z.output<typeof CinemaHypeStateObjectSchema>, 'restUntilMs'> & {
  restUntilMs?: z.output<typeof CinemaHypeStateObjectSchema>['restUntilMs'];
};
export const CinemaHypeStateSchema = CinemaHypeStateObjectSchema.transform((state): CinemaHypeState => state);

export const CinemaHypeCommandSchema = z.object({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
  enabled: z.boolean(),
}).strict();
export type CinemaHypeCommand = z.infer<typeof CinemaHypeCommandSchema>;

export const CinemaHypePartyCommandSchema = z.object({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
}).strict();
export type CinemaHypePartyCommand = z.infer<typeof CinemaHypePartyCommandSchema>;

export const CinemaHypeLedColorModeSchema = z.enum(['AUTO', 'SINGLE', 'DUAL', 'PER_PERSON']);
export const CinemaHypeLedPatternSchema = z.enum(['AUTO', 'STEADY', 'BLINK', 'ALT', 'WAVE', 'TWINKLE']);
export const CinemaHypeLedSpeedSchema = z.enum(['SLOW', 'NORMAL', 'FAST', 'TAP', 'MUSIC']);
export const CinemaHypeLedTapSchema = z.object({
  periodMs: z.number().int().min(400).max(1_500),
  anchorServerMs: z.number().int().nonnegative(),
}).strict();
export type CinemaHypeLedTap = z.infer<typeof CinemaHypeLedTapSchema>;

const CinemaHypeLedSettingsObjectSchema = z.object({
  colorMode: CinemaHypeLedColorModeSchema.default('AUTO'),
  colorA: z.string().regex(/^#[0-9a-f]{6}$/).default('#ff2f9a'),
  colorB: z.string().regex(/^#[0-9a-f]{6}$/).default('#12b8ff'),
  pattern: CinemaHypeLedPatternSchema.default('AUTO'),
  speed: CinemaHypeLedSpeedSchema.default('NORMAL'),
  brightnessPercent: z.number().int().min(40).max(100).default(100),
  tap: CinemaHypeLedTapSchema.nullable().default(null),
}).strict();
export const CinemaHypeLedSettingsSchema = CinemaHypeLedSettingsObjectSchema.superRefine((settings, context) => {
  if (settings.speed === 'TAP' && settings.tap === null) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['tap'], message: 'Tốc độ TAP cần có mốc nhịp.' });
  }
});
export type CinemaHypeLedSettings = z.infer<typeof CinemaHypeLedSettingsSchema>;
export const DEFAULT_CINEMA_HYPE_LED: CinemaHypeLedSettings = {
  colorMode: 'AUTO', colorA: '#ff2f9a', colorB: '#12b8ff', pattern: 'AUTO', speed: 'NORMAL',
  brightnessPercent: 100, tap: null,
};
export const CinemaHypeLedCommandSchema = CinemaHypeLedSettingsObjectSchema.partial().extend({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
}).strict();
export type CinemaHypeLedCommand = z.infer<typeof CinemaHypeLedCommandSchema>;

export const CinemaSnapshotSchema = z.object({
  revision: z.number().int().nonnegative(),
  loop: z.boolean().default(false),
  background: CinemaBackgroundSchema.default({ mediaId: null }),
  media: z.object({
    state: CinemaMediaStateSchema,
    mediaId: z.string().nullable(),
    kind: CinemaMediaKindSchema.nullable(),
    remoteId: z.string().trim().min(1).max(256).nullable().default(null),
    isLive: z.boolean().default(false),
    positionMs: z.number().int().nonnegative(),
    durationMs: z.number().int().nonnegative().nullable(),
    paused: z.boolean(),
    startsAtServerMs: z.number().int().nonnegative().nullable(),
    error: z.string().nullable(),
  }).strict(),
  poll: CinemaPollSchema,
  audience: z.object({
    variant: CinemaCrowdVariantSchema.default('A'),
    slots: z.array(z.object({
      slotId: z.string(), spriteId: z.string(), safeDisplayName: z.string().nullable(),
      /** Stable opaque key only; provider user IDs must never cross the public API. */
      playerId: z.string().min(1).max(128).optional(),
      likeCount: z.number().int().nonnegative().optional(),
      rank: z.number().int().positive().optional(),
      tier: z.enum(['top', 'vip', 'audience']).default('audience'),
    }).strict()),
  }).strict(),
  likeRules: z.object({ audienceThreshold: z.number().int().min(50).max(1000) }).strict().default({ audienceThreshold: 100 }),
  hype: CinemaHypeStateSchema.default({ enabled: false, energy: 0, partyUntilMs: null, restUntilMs: null, actions: [] }),
  hypeLed: CinemaHypeLedSettingsSchema.default(DEFAULT_CINEMA_HYPE_LED),
  mc: McDirectorStateSchema,
  lighting: CinemaLightingSchema,
  fx: CinemaFxSettingsSchema,
  audio: CinemaAudioSnapshotSchema.default({ seq: 0, command: null, playback: null }),
}).strict();
export type CinemaSnapshot = z.infer<typeof CinemaSnapshotSchema>;

export const ChangeAppModeSchema = z.object({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
  appMode: AppModeSchema,
}).strict();
export type ChangeAppMode = z.infer<typeof ChangeAppModeSchema>;

export const CinemaMediaCommandSchema = z.discriminatedUnion('type', [
  z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), type: z.literal('SELECT'), mediaId: z.string().trim().min(1).max(128) }).strict(),
  z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), type: z.literal('PLAY'), startsAtServerMs: z.number().int().nonnegative().optional() }).strict(),
  z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), type: z.literal('PAUSE'), positionMs: z.number().int().nonnegative().optional() }).strict(),
  z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), type: z.literal('SEEK'), positionMs: z.number().int().nonnegative() }).strict(),
  z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), type: z.literal('NEXT') }).strict(),
]);
export type CinemaMediaCommand = z.infer<typeof CinemaMediaCommandSchema>;

export const CinemaBackgroundCommandSchema = z.object({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
  mediaId: z.string().trim().min(1).max(128).nullable(),
}).strict();
export type CinemaBackgroundCommand = z.infer<typeof CinemaBackgroundCommandSchema>;

export const CinemaLoopCommandSchema = z.object({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
  loop: z.boolean(),
}).strict();
export type CinemaLoopCommand = z.infer<typeof CinemaLoopCommandSchema>;

export const CinemaAudienceSettingsSchema = z.object({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
  count: z.number().int().min(40).max(100),
}).strict();
export type CinemaAudienceSettings = z.infer<typeof CinemaAudienceSettingsSchema>;
export const CinemaCrowdSettingsSchema = z.object({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
  variant: CinemaCrowdVariantSchema,
}).strict();
export type CinemaCrowdSettings = z.infer<typeof CinemaCrowdSettingsSchema>;
export const CinemaLikeResetSchema = z.object({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
}).strict();
export type CinemaLikeReset = z.infer<typeof CinemaLikeResetSchema>;

export const CinemaMockLikesSchema = z.object({
  viewers: z.number().int().min(500).max(20_000),
  likesPerSecond: z.number().int().min(1).max(5_000),
  durationSec: z.number().int().min(1).max(600),
  seed: z.number().int().optional(),
}).strict();
export type CinemaMockLikes = z.infer<typeof CinemaMockLikesSchema>;

export const CinemaSeatPaceSchema = z.object({
  vipMaxSwaps: z.number().int().min(1).max(10),
  vipSwapWindowMs: z.number().int().min(5_000).max(60_000),
  audienceMaxChanges: z.number().int().min(1).max(10),
  audienceChangeWindowMs: z.number().int().min(5_000).max(60_000),
}).strict();
export type CinemaSeatPaceSettings = z.infer<typeof CinemaSeatPaceSchema>;
export const CinemaSeatPaceCommandSchema = CinemaSeatPaceSchema.extend({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
}).strict();
export type CinemaSeatPaceCommand = z.infer<typeof CinemaSeatPaceCommandSchema>;

const CinemaMediaRecordBaseSchema = z.object({
  id: z.string().trim().min(1).max(128),
  label: z.string().trim().min(1).max(255),
  usage: CinemaMediaUsageSchema,
  // Optional during rollout so records produced by older servers remain readable.
  beatStatus: CinemaMediaBeatStatusSchema.optional(),
  durationMs: z.number().int().nonnegative().nullable(),
  videoCodec: z.string().nullable(),
  audioCodec: z.string().nullable(),
  warning: z.string().nullable(),
  source: z.enum(['FILE', 'LINK']).optional(),
}).strict();
export const CinemaMediaRecordSchema = z.discriminatedUnion('kind', [
  CinemaMediaRecordBaseSchema.extend({
    kind: z.literal('LOCAL'),
    remoteId: z.null(),
    fileName: z.string().trim().min(1).max(255),
    mimeType: z.enum(['video/mp4', 'video/webm']),
    sizeBytes: z.number().int().nonnegative(),
  }),
  CinemaMediaRecordBaseSchema.extend({
    kind: z.literal('YOUTUBE'),
    isLive: z.boolean().default(false),
    remoteId: z.string().trim().min(1).max(256),
    fileName: z.null(),
    mimeType: z.null(),
    sizeBytes: z.literal(0),
    videoCodec: z.null(),
    audioCodec: z.null(),
    warning: z.null(),
    source: z.literal('LINK'),
  }),
  CinemaMediaRecordBaseSchema.extend({
    kind: z.literal('DRIVE'),
    remoteId: z.string().trim().min(1).max(256),
    fileName: z.null(),
    mimeType: z.null(),
    sizeBytes: z.literal(0),
    videoCodec: z.null(),
    audioCodec: z.null(),
    warning: z.null(),
    source: z.literal('LINK'),
  }),
]);
export type CinemaMediaRecord = z.infer<typeof CinemaMediaRecordSchema>;

/** Beat-analysis response for GET /api/cinema/media/:mediaId/beats. Beat arrays stay out of snapshots/WebSocket state. */
export const CinemaMediaBeatSectionSchema = z.object({
  startMs: z.number().int().nonnegative(),
  endMs: z.number().int().positive(),
  level: z.enum(['MID', 'HIGH']),
}).strict().superRefine((section, context) => {
  if (section.endMs <= section.startMs) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['endMs'], message: 'Đoạn nhịp phải có thời lượng dương.' });
  }
});
export type CinemaMediaBeatSection = z.infer<typeof CinemaMediaBeatSectionSchema>;

export const CinemaMediaBeatsResponseSchema = z.object({
  bpm: z.number().min(70).max(180).nullable(),
  confidence: z.number().min(0).max(1),
  beatsMs: z.array(z.number().nonnegative()),
  sections: z.array(CinemaMediaBeatSectionSchema),
}).strict();
export type CinemaMediaBeatsResponse = z.infer<typeof CinemaMediaBeatsResponseSchema>;

/** Remote source link is parsed by the server; the raw URL is never persisted or returned. */
export const CinemaRemoteMediaRequestSchema = z.object({
  url: z.string().trim().min(1).max(2_048),
  label: z.string().trim().min(1).max(255).optional(),
  live: z.boolean().optional(),
}).strict();
export type CinemaRemoteMediaRequest = z.infer<typeof CinemaRemoteMediaRequestSchema>;

/** Overlay reports metadata only after a remote player successfully initializes. */
export const CinemaRemoteMediaReadySchema = z.object({
  durationMs: z.number().int().min(1_000).max(43_200_000).nullable(),
}).strict();
export type CinemaRemoteMediaReady = z.infer<typeof CinemaRemoteMediaReadySchema>;

export const CinemaRemotePlayerErrorRequestSchema = z.object({
  code: z.number().int().min(0).max(150).optional(),
  positionMs: z.number().int().min(0).max(43_200_000).optional(),
  attemptCount: z.number().int().min(1).max(1_000_000).optional(),
}).strict();
export type CinemaRemotePlayerErrorRequest = z.infer<typeof CinemaRemotePlayerErrorRequestSchema>;

export const CinemaRemotePlayerRetryRequestSchema = z.object({
  code: z.number().int().min(0).max(150).optional(),
  attemptCount: z.number().int().min(1).max(1_000_000),
  event: z.enum(['ERROR', 'RECONNECT']),
}).strict();
export type CinemaRemotePlayerRetryRequest = z.infer<typeof CinemaRemotePlayerRetryRequestSchema>;

export const CinemaRemoteMediaErrorCodeSchema = z.enum([
  'CINEMA_REMOTE_URL_INVALID',
  'CINEMA_REMOTE_SOURCE_UNSUPPORTED',
  'CINEMA_DRIVE_FILE_NOT_SHARED',
  'CINEMA_REMOTE_UPSTREAM_FAILED',
  'CINEMA_REMOTE_RANGE_INVALID',
  'CINEMA_REMOTE_PLAYER_FAILED',
  'CINEMA_MEDIA_NOT_READY',
]);
export type CinemaRemoteMediaErrorCode = z.infer<typeof CinemaRemoteMediaErrorCodeSchema>;

/** Maximum size for Cinema videos fetched from a remote link (10 GiB). */
export const MAX_REMOTE_DOWNLOAD_BYTES = 10 * 1024 ** 3;
/** @deprecated Prefer MAX_REMOTE_DOWNLOAD_BYTES; local uploads are limited by free disk space. */
export const MAX_CINEMA_MEDIA_BYTES = MAX_REMOTE_DOWNLOAD_BYTES;

/** Successful DELETE /api/cinema/media/:id response. */
export const CinemaMediaDeleteResponseSchema = z.object({
  ok: z.literal(true),
  mediaId: z.string().trim().min(1).max(128),
}).strict();
export type CinemaMediaDeleteResponse = z.infer<typeof CinemaMediaDeleteResponseSchema>;

/** Error response used by Cinema media deletion and other media operations. */
export const CinemaMediaErrorResponseSchema = z.object({
  ok: z.literal(false),
  code: z.string().trim().min(1).max(128),
  message: z.string().trim().min(1).max(500),
}).strict();
export type CinemaMediaErrorResponse = z.infer<typeof CinemaMediaErrorResponseSchema>;

export const CinemaMediaJobSchema = z.object({
  id: z.string().min(1).max(128),
  source: z.literal('LINK'),
  label: z.string().trim().min(1).max(255),
  fileName: z.string().trim().min(1).max(255),
  state: z.enum(['QUEUED', 'DOWNLOADING', 'PROBING', 'FAILED']),
  receivedBytes: z.number().int().nonnegative(),
  totalBytes: z.number().int().nonnegative().nullable(),
  error: z.string().nullable(),
  createdAtMs: z.number().int().nonnegative(),
}).strict();
export type CinemaMediaJob = z.infer<typeof CinemaMediaJobSchema>;

/** Trạng thái bơm likes giả lập hiển thị trong khu vực admin Cinema. */
export const CinemaMockLikesStateSchema = z.object({
  active: z.boolean(),
  totalEmitted: z.number().int().nonnegative(),
  viewers: z.number().int().positive().nullable(),
  likesPerSecond: z.number().int().positive().nullable(),
  durationSec: z.number().int().positive().nullable(),
  startedAtMs: z.number().int().nonnegative().nullable(),
  endsAtMs: z.number().int().nonnegative().nullable(),
  stoppedAtMs: z.number().int().nonnegative().nullable(),
  stopReason: z.string().nullable(),
}).strict();
export type CinemaMockLikesState = z.infer<typeof CinemaMockLikesStateSchema>;

export const CinemaLiveConnectionSchema = z.object({
  status: z.enum(['DISCONNECTED', 'CONNECTING', 'CONNECTED', 'RECONNECTING', 'BLOCKED']),
  username: z.string().nullable(),
}).strict();
export type CinemaLiveConnection = z.infer<typeof CinemaLiveConnectionSchema>;

/** Phần dữ liệu công khai của GET /api/cinema/state; revision và serverTimeMs ở payload WS bên ngoài. */
export const CinemaStateViewSchema = z.object({
  appMode: AppModeSchema,
  modeEpoch: z.number().int().nonnegative(),
  modeSwitchDisabledReason: z.string().nullable(),
  cinema: CinemaSnapshotSchema,
  seatPace: CinemaSeatPaceSchema,
  mockLikes: CinemaMockLikesStateSchema,
  liveConnection: CinemaLiveConnectionSchema.optional(),
}).strict();
export type CinemaStateView = z.infer<typeof CinemaStateViewSchema>;

/** Payload mới trên envelope WsMessage chuẩn; chỉ schema contract, không đổi HTTP fallback. */
export const CinemaStatePushPayloadSchema = z.object({
  revision: z.number().int().nonnegative(),
  serverTimeMs: z.number().int().nonnegative(),
  state: CinemaStateViewSchema,
}).strict();
export type CinemaStatePushPayload = z.infer<typeof CinemaStatePushPayloadSchema>;

export const CinemaLikeLeaderSchema = z.object({
  rank: z.number().int().positive(),
  safeDisplayName: z.string(),
  likeCount: z.number().int().nonnegative(),
  score: z.number().finite().nonnegative(),
  countedLikes: z.number().int().nonnegative(),
  seatLabel: z.enum(['Chờ', 'VIP', 'Khán giả']),
}).strict();
export type CinemaLikeLeader = z.infer<typeof CinemaLikeLeaderSchema>;

/** Dữ liệu admin Cinema; role gate nằm ở server WebSocket, payload không gửi cho overlay. */
export const CinemaAdminPushPayloadSchema = z.object({
  revision: z.number().int().nonnegative(),
  media: z.array(CinemaMediaRecordSchema),
  jobs: z.array(CinemaMediaJobSchema),
  likes: z.object({
    leaders: z.array(CinemaLikeLeaderSchema).max(100),
    approximate: z.boolean(),
  }).strict(),
}).strict();
export type CinemaAdminPushPayload = z.infer<typeof CinemaAdminPushPayloadSchema>;

/** Load levels shared with the operator load board. The server keeps the controller disabled until P5 benchmarks pass. */
export const LoadLevelSchema = z.enum(['L0', 'L1', 'L2', 'L3']);
export type LoadLevel = z.infer<typeof LoadLevelSchema>;

/** Latest real level transition; retained in LOAD_BOARD so a reconnecting admin can inspect it. */
export const LoadBoardLevelTransitionSchema = z.object({
  atMs: z.number().int().nonnegative(),
  level: LoadLevelSchema,
  p99: z.number().finite().nonnegative().nullable(),
  max: z.number().finite().nonnegative().nullable(),
  queueLag: z.number().finite().nonnegative().nullable(),
  rss: z.number().finite().nonnegative(),
  reason: z.string().trim().min(1).max(240),
}).strict();
export type LoadBoardLevelTransition = z.infer<typeof LoadBoardLevelTransitionSchema>;

/** Admin có thể ép một mức cụ thể hoặc gửi null để quay lại chế độ tự động. */
export const LoadLevelOverrideRequestSchema = z.object({
  forcedLevel: LoadLevelSchema.nullable(),
}).strict();

/** One 5-second sample retained by the admin load board for its rolling five-minute history. */
export const LoadBoardHistoryPointSchema = z.object({
  atMs: z.number().int().nonnegative(),
  viewers: z.number().finite().nonnegative().nullable(),
  commentsPerSec: z.number().finite().nonnegative(),
  likesPerSec: z.number().finite().nonnegative(),
  eventLoopP99Ms: z.number().finite().nonnegative().nullable(),
  commentQueueLagMs: z.number().finite().nonnegative().nullable(),
  rssMb: z.number().finite().nonnegative(),
  level: LoadLevelSchema,
}).strict();
export type LoadBoardHistoryPoint = z.infer<typeof LoadBoardHistoryPointSchema>;

/** Admin-only load measurements; history is sampled every 5 seconds and capped at 60 points. */
export const LoadBoardSnapshotSchema = z.object({
  viewers: z.number().int().nonnegative().nullable(),
  commentsPerSec: z.number().finite().nonnegative(),
  likesPerSec: z.number().finite().nonnegative(),
  eventLoopP99Ms: z.number().finite().nonnegative().nullable(),
  commentQueueLagMs: z.number().finite().nonnegative().nullable(),
  rssMb: z.number().finite().nonnegative(),
  level: LoadLevelSchema,
  forcedLevel: LoadLevelSchema.nullable(),
  levelTransition: LoadBoardLevelTransitionSchema.nullable(),
  history: z.array(LoadBoardHistoryPointSchema).max(60),
}).strict();
export type LoadBoardSnapshot = z.infer<typeof LoadBoardSnapshotSchema>;

export const CinemaMediaLinkRequestSchema = z.object({
  url: z.string().trim().min(1).max(8_192),
  label: z.string().trim().min(1).max(255).optional(),
  usage: CinemaMediaUsageSchema.default('PLAYBACK'),
}).strict().superRefine((value, ctx) => {
  try {
    const url = new URL(value.url);
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname || url.username || url.password)
      ctx.addIssue({ code: 'custom', path: ['url'], message: 'Chỉ chấp nhận liên kết HTTP/HTTPS không có thông tin đăng nhập.' });
  } catch {
    ctx.addIssue({ code: 'custom', path: ['url'], message: 'Liên kết video không hợp lệ.' });
  }
});
/** API input accepts an omitted usage and defaults it to PLAYBACK. */
export type CinemaMediaLinkRequest = z.input<typeof CinemaMediaLinkRequestSchema>;

export type PublicSnapshot = {
  contractVersion: number;
  /** Missing means QUIZ for clients/snapshots created before Cinema Mode. */
  appMode?: AppMode;
  modeEpoch?: number;
  cinema?: CinemaSnapshot | null;
  /** Feature switches exposed on the existing state snapshot. Missing means disabled. */
  features?: { cinema: boolean };
  /** Phiên bản nội dung HUD; server gắn vào snapshot WS để overlay nạp lại cấu hình khi đổi. */
  hudVersion?: number;
  /** Phiên bản theme; thay đổi khi nạp lại hoặc chọn gói khác. */
  themeVersion?: number;
  sessionId: string;
  stateVersion: number;
  state: GameState;
  scene: Scene;
  paused: boolean;
  mode: LiveSource;
  timer: TimerView | null;
  round: { roundNumber: number; questionIndex: number; questionCount: number } | null;
  /** Vòng kế tiếp ở sảnh; vắng khi đang ở trong vòng. */
  lobbyRoundNumber?: number;
  question: PublicQuestion | null;
  answerCount: number;
  participantCount: number;
  /** Số người đã trả lời trong tối đa ba câu gần nhất, hoặc số ghế đang có người ở sảnh. */
  playingCount?: number;
  /** Present only while publishing a question result or its following leaderboard. */
  fastestCorrectAnswer: FastestCorrectAnswer | null;
  /** Tối đa ba đáp án đúng nhanh nhất, chỉ hiện ở REVEAL/LEADERBOARD của câu. */
  questionTop3: QuestionTop3View | null;
  /** Tối đa ba người dẫn đầu chặng, chỉ hiện tại INTERIM_TOP10. */
  stageTop3: StageTop3View | null;
  /** Kết quả danh hiệu đã chốt; optional để client phiên bản cũ giữ nguyên hành vi. */
  achievementSnapshots?: PublicAchievementSnapshot[];
  /** Cue chỉ được gắn vào snapshot WS phát một lần; snapshot phục hồi luôn trả null. */
  mcVoiceCue?: McVoiceCue | null;
  /** Bubble chữ-only của operator; âm thanh dùng mcVoiceCue cùng mốc phát. */
  mcChatBubble?: { chatId: string; text: string; startsAtServerMs: number; endsAtServerMs: number } | null;
  /** Thông báo sảnh khi runtime đang chờ chuẩn bị audio câu đầu tiên. */
  lobbyMessage?: string;
  /** Đếm ngược tự bắt đầu LOBBY; null khi chưa đủ điều kiện hoặc đã huỷ. */
  lobbyCountdown?: { durationMs: number; remainingMs: number } | null;
  /** Lịch countdown bền theo câu; snapshot reconnect chỉ tự phát các mốc còn ở tương lai. */
  mcVoiceCountdownSchedule?: McVoiceCountdownSchedule | null;
  reveal: RevealView | null;
  leaderboard: { kind: 'COMPACT' | 'FULL'; entries: PublicLeaderboardEntry[] } | null;
  podium: PublicPodium | null;
  mc: McView;
  /** null khi chưa có vòng. */
  audience: AudienceView | null;
  /** Ngai chỉ mở sau khi câu 5 được chốt; server là nguồn sự thật duy nhất. */
  throne: ThroneView;
  connection: ConnectionStatus;
  safeZone: SafeZonePreset;
};

export type AdminSnapshot = {
  public: PublicSnapshot;
  /** Tên gốc flagged chỉ gửi trên kênh admin; không nằm trong PublicSnapshot hay DB. */
  flaggedPlayers: {
    playerId: string;
    rawDisplayName: string;
    safeDisplayName: string;
    flagged: true;
    risk: Exclude<NameFilterRisk, 'NONE'>;
    displayAction: NameFilterDisplayAction;
    matchedRuleIds: string[];
    matchedRuleGroups: NameFilterRuleGroup[];
    requiresReview: boolean;
    policyVersion: number;
    checkedAt: number;
  }[];
  sessionStatus: 'OPEN' | 'CLOSED';
  autoMode: boolean;
  /** Operator bật tự bắt đầu khi đủ ghế; mặc định tắt độc lập với autoMode cũ. */
  autoStartWhenAudienceFull: boolean;
  recoveryPending: boolean;
  suspendedFrom: GameState | null;
  config: SessionConfig;
  /** Chỉ trong ADMIN_SNAPSHOT; delay kế tiếp và delay đang đóng băng cho câu mở. */
  /** Có ở snapshot do server mới; optional để fixture/client cũ vẫn tương thích. */
  streamDelay?: {
    mode: StreamDelayMode;
    nextQuestionDelayMs: number;
    activeQuestionDelayMs: number | null;
    manualDelayMs: number;
  };
  current: {
    questionInstanceId: string;
    correctOptionId: OptionId;
    optionCounts: Record<OptionId, number>;
    voided: boolean;
  } | null;
  /** Có mặt khi worker lưu bình luận đã chậm ACK liên tục ít nhất 5 giây. */
  persistenceWarning?: { pendingRows: number } | null;
  metrics: IngestMetrics;
  recentRejections: { atMs: number; reason: RejectReason }[];
  /** Tương thích với snapshot cũ; SessionRuntime luôn trả mảng. */
  spamWarnings?: {
    playerId: string;
    safeDisplayName: string;
    count: number;
    primaryReason: SpamWarningReason;
    lastAtMs: number;
  }[];
  /** Thời gian còn lại trước khi bắt đầu vòng với fallback nếu audio câu 1 chưa sẵn sàng. */
  roundStartWait?: { durationMs: number; remainingMs: number } | null;
  /** Hàng chờ chat MC chỉ trả trên snapshot admin. */
  mcChatQueue?: McChatQueueItem[];
  pool: { eligible: number; unusedInSession: number; requiredNextRound: number; lowPoolWarning: boolean };
  simulator: { running: boolean; players: number } | null;
  error: { code: string; message: string } | null;
  /** Tình trạng nguồn comment (V3.1 mục C). */
  live: LiveSourceHealth;
  /** Overlay đang kết nối WS và phiên bản trạng thái overlay đã báo hiển thị (không khẳng định OBS/LIVE Studio đang phát). */
  overlay: { clients: number; lastAckStateVersion: number | null; lastAckAtMs: number | null };
};

export type LiveSourceHealth = {
  source: LiveSource;
  status: ConnectionStatus;
  transport: 'WEBSOCKET' | 'POLLING' | 'UNKNOWN';
  connectedSinceMs: number | null;
  /** Comment gần nhất nhận được từ nguồn (mọi nội dung, không chỉ đáp án). */
  lastCommentAtMs: number | null;
  commentsReceived: number;
  reconnects: number;
  reconnectsThisRound: number;
  downtimeMsThisRound: number;
  commentsPerSecondTotal: number;
  commentsPerSecondQuestion: number;
  sourceLatencyP50Ms: number | null;
  sourceLatencyP95Ms: number | null;
  rejectedThisRound: Record<RejectReason, number>;
  rawRecordingEnabled: boolean;
  detail: string | null;
  /** Có mặt trong thời gian cooldown của dịch vụ ký TikTok. */
  retryAtMs?: number | null;
};

// ---------------------------------------------------------------------------
// Kiểm tra hệ thống (V3.1 mục E)
// ---------------------------------------------------------------------------

export const CheckStatusSchema = z.enum(['PASS', 'FAIL', 'WARN', 'NOT_TESTED']);
export type CheckStatus = z.infer<typeof CheckStatusSchema>;
export const SYSTEM_CHECK_IDS = [
  'backend',
  'database',
  'theme',
  'overlay',
  'mockComment',
  'tiktokConnector',
  'testComment',
  'engineRecorded',
  'overlayUpdated',
] as const;
export type SystemCheckId = (typeof SYSTEM_CHECK_IDS)[number];
export type SystemCheck = { id: SystemCheckId; label: string; status: CheckStatus; detail: string; checkedAtMs: number };

export const WS_MESSAGE_TYPES = [
  'STATE_SNAPSHOT',
  'SCENE_CHANGED',
  'TIMER_SYNC',
  'QUESTION_OPENED_PUBLIC',
  'ANSWER_COUNTS',
  'ANSWER_REVEALED',
  'LEADERBOARD_UPDATED',
  'VICTORY_STARTED',
  'CONNECTION_STATUS',
  'ERROR_PUBLIC',
  'AUDIENCE_UPDATED',
  'app-state',
  // Cinema chỉ đẩy public state cho mọi client; admin payload role-gated ở server.
  'CINEMA_STATE',
  'CINEMA_ADMIN',
  'LOAD_BOARD',
  // chỉ gửi tới kênh admin đã xác thực
  'ADMIN_SNAPSHOT',
] as const;
export type WsMessageType = (typeof WS_MESSAGE_TYPES)[number];

export type WsPayloads = {
  STATE_SNAPSHOT: PublicSnapshot;
  SCENE_CHANGED: { scene: Scene; state: GameState };
  TIMER_SYNC: TimerView | null;
  QUESTION_OPENED_PUBLIC: PublicQuestion;
  ANSWER_COUNTS: { questionInstanceId: string; answerCount: number; participantCount: number };
  ANSWER_REVEALED: RevealView;
  LEADERBOARD_UPDATED: { kind: 'COMPACT' | 'FULL'; entries: PublicLeaderboardEntry[] };
  VICTORY_STARTED: { podium: PublicPodium };
  CONNECTION_STATUS: { status: ConnectionStatus };
  ERROR_PUBLIC: { code: string; message: string };
  AUDIENCE_UPDATED: AudienceView;
  'app-state': { appMode: AppMode; modeEpoch: number; features: { cinema: boolean; liveConnected: boolean } };
  CINEMA_STATE: CinemaStatePushPayload;
  CINEMA_ADMIN: CinemaAdminPushPayload;
  LOAD_BOARD: LoadBoardSnapshot;
  ADMIN_SNAPSHOT: AdminSnapshot;
};

export type WsMessage<T extends WsMessageType = WsMessageType> = {
  [K in T]: {
    v: number;
    type: K;
    /** Tăng đơn điệu theo từng thông điệp trong một lần chạy server; client thấy hụt số → xin snapshot. */
    seq: number;
    sessionId: string;
    stateVersion: number;
    serverTimeMs: number;
    payload: WsPayloads[K];
  };
}[T];

export const ClientHelloSchema = z.object({
  type: z.literal('HELLO'),
  role: z.enum(['overlay', 'admin']),
  /** Chỉ admin; không bao giờ đặt token trong URL. */
  token: z.string().max(200).optional(),
  lastStateVersion: z.number().int().optional(),
});
export type ClientHello = z.infer<typeof ClientHelloSchema>;

/** Overlay báo đã render tới stateVersion nào (dùng cho Connection Test bước 9). */
export const OverlayAudioStateSchema = z.enum(['disabled', 'running', 'suspended', 'unavailable']);
export type OverlayAudioState = z.infer<typeof OverlayAudioStateSchema>;

export const ClientAckSchema = z.object({
  type: z.literal('ACK'),
  stateVersion: z.number().int().min(0),
  seq: z.number().int().min(0).optional(),
  /** Nguồn overlay đã render; client cũ không gửi role được xem là preview. */
  role: z.enum(['program', 'preview']).default('preview'),
  /** Trạng thái Web Audio của phiên overlay; client cũ không gửi field này vẫn hợp lệ. */
  audioState: OverlayAudioStateSchema.optional(),
});
export type ClientAck = z.infer<typeof ClientAckSchema>;

export const CreateSessionRequestSchema = z.object({
  name: z.string().trim().min(1).max(100).default('Phiên LIVE'),
  config: SessionConfigSchema.default({}),
});
type CreateSessionRequestOutput = z.infer<typeof CreateSessionRequestSchema>;
export type CreateSessionRequest = Omit<CreateSessionRequestOutput, 'config'> & { config: SessionConfig };

export const SimulatorRequestSchema = z.object({
  action: z.enum(['START', 'STOP']),
  players: z.number().int().min(1).max(20_000).default(100),
  accuracy: z.number().min(0).max(1).default(0.6),
  participation: z.number().min(0).max(1).default(0.9),
  spamRate: z.number().min(0).max(1).default(0.15),
  noiseRate: z.number().min(0).max(1).default(0.1),
  lateRate: z.number().min(0).max(1).optional(),
  /** Gom toàn bộ đáp án đúng hạn vào cửa sổ burst để thử tải dồn. */
  answerBurstWindowMs: z.number().int().min(1).max(60_000).optional(),
  seed: z.number().int().default(20261111),
});
export type SimulatorRequest = z.infer<typeof SimulatorRequestSchema>;
