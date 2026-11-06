import { z } from 'zod';
import { STAGES } from '../domain/capstone.js';

/**
 * The shape of authored content (ADR-0013, format documented in
 * content/academy/README.md). Everything is validated with Zod BEFORE anything
 * is written to the database: one invalid file fails the whole publish.
 *
 * `.strict()` rejects unknown keys so a typo like `outcomess:` is an error
 * instead of silently ignored content.
 */
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be lowercase-kebab-case');
const nonEmpty = z.string().trim().min(1);
const status = z.enum(['draft', 'in_review', 'published', 'retired']);
const reviewStatus = z.enum(['draft', 'in_review', 'approved']);
export const STAGE_KEYS = STAGES.map((s) => s.key) as [string, ...string[]];
const stageKey = z.enum(STAGE_KEYS);

export const pathSchema = z
  .object({
    slug,
    title: nonEmpty,
    summary: nonEmpty,
    outcome: nonEmpty,
    status,
    status_label: nonEmpty.optional(),
    owner: nonEmpty,
    reviewer: nonEmpty.optional(),
    review_status: reviewStatus,
    courses: z.array(z.object({ slug, optional: z.boolean().default(false) }).strict()).min(1),
  })
  .strict();

export const courseSchema = z
  .object({
    slug,
    title: nonEmpty,
    summary: nonEmpty,
    outcomes: z.array(nonEmpty).min(1).max(8),
    prerequisites_text: z.array(nonEmpty).default([]),
    /** Slugs of other courses that must be completed first. */
    requires_courses: z.array(slug).default([]),
    status,
    status_label: nonEmpty.optional(),
    owner: nonEmpty,
    reviewer: nonEmpty.optional(),
    review_status: reviewStatus,
    self_enrol: z.boolean().default(false),
    /** Capstone SDLC stages this course supports (docs 01 §10). */
    capstone_supports: z.array(stageKey).default([]),
    modules: z
      .array(
        z
          .object({
            slug,
            title: nonEmpty,
            summary: nonEmpty,
            lessons: z.array(slug).min(1),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();

const questionSchema = z
  .object({
    type: z.enum(['single_choice', 'multiple_select', 'true_false']),
    /** Inline Markdown. */
    prompt: nonEmpty,
    /** true_false: give `answer: true|false` instead of options. */
    answer: z.boolean().optional(),
    /** `why` = option-level explanation (the misconception), shown when this option is chosen wrongly (docs 03 §10). */
    options: z.array(z.object({ text: nonEmpty, correct: z.boolean().default(false), why: nonEmpty.optional() }).strict()).optional(),
    /** Hint or diagnostic question, shown after a wrong attempt BEFORE the answer is revealed. */
    hint: nonEmpty.optional(),
    /** true_false only: the misconception behind choosing True / False wrongly. */
    feedback_true: nonEmpty.optional(),
    feedback_false: nonEmpty.optional(),
    explanation: nonEmpty,
    /** Heading id in the lesson body that supports the answer. */
    section: nonEmpty,
    /** Zero-based indexes into the lesson `outcomes` this question checks. */
    outcomes: z.array(z.number().int().min(0)).min(1),
    points: z.number().int().min(1).max(10).default(1),
  })
  .strict()
  .superRefine((q, ctx) => {
    if (q.type === 'true_false') {
      if (typeof q.answer !== 'boolean') ctx.addIssue({ code: 'custom', message: 'true_false needs `answer: true|false`' });
      if (q.options) ctx.addIssue({ code: 'custom', message: 'true_false must not define options' });
      return;
    }
    if (q.feedback_true || q.feedback_false) ctx.addIssue({ code: 'custom', message: '`feedback_true`/`feedback_false` are only for true_false' });
    if (q.answer !== undefined) ctx.addIssue({ code: 'custom', message: '`answer` is only for true_false' });
    const options = q.options ?? [];
    if (options.length < 3 || options.length > 6) ctx.addIssue({ code: 'custom', message: 'needs 3 to 6 options' });
    const correct = options.filter((o) => o.correct).length;
    if (q.type === 'single_choice' && correct !== 1) ctx.addIssue({ code: 'custom', message: 'single_choice needs exactly 1 correct option' });
    if (q.type === 'multiple_select' && correct < 2) ctx.addIssue({ code: 'custom', message: 'multiple_select needs at least 2 correct options' });
    if (q.type === 'multiple_select' && correct === options.length) ctx.addIssue({ code: 'custom', message: 'multiple_select cannot have every option correct' });
  });

export const lessonFrontMatterSchema = z
  .object({
    slug,
    title: nonEmpty,
    estimated_minutes: z.number().int().min(1).max(240),
    outcomes: z.array(nonEmpty).min(1).max(5),
    prerequisites_text: z.array(nonEmpty).default([]),
    /** Slugs of lessons in the SAME course that must be completed first. */
    requires: z.array(slug).default([]),
    review_status: reviewStatus,
    /** Slug of a setup guide (content/academy/guides) linked from the prerequisites. */
    setup_guide: slug.optional(),
    /** Markdown: the author-written key takeaways. */
    summary: nonEmpty,
    /** Markdown: what to do next. */
    next_step: nonEmpty,
    quiz: z
      .object({
        pass_mark: z.number().int().min(0).max(100),
        attempts_allowed: z.number().int().min(1).optional(),
        shuffle: z.boolean().default(true),
        questions: z.array(questionSchema).min(1).max(10),
      })
      .strict()
      .optional(),
  })
  .strict();

export type PathDefinition = z.infer<typeof pathSchema>;
export type CourseDefinition = z.infer<typeof courseSchema>;
export type LessonFrontMatter = z.infer<typeof lessonFrontMatterSchema>;
export type QuestionDefinition = NonNullable<LessonFrontMatter['quiz']>['questions'][number];

export const guideSchema = z
  .object({
    slug,
    title: nonEmpty,
    summary: nonEmpty,
    owner: nonEmpty,
    reviewer: nonEmpty.optional(),
    review_status: reviewStatus,
    /** ISO date the steps were last run end to end; omit if never verified. */
    last_verified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    tested_versions: z.array(nonEmpty).default([]),
    /** Operating systems offered in the OS selector. Only `verified: true` platforms have steps. */
    platforms: z.array(z.object({ id: slug, label: nonEmpty, verified: z.boolean(), note: nonEmpty.optional() }).strict()).min(1),
  })
  .strict();
export type GuideFrontMatter = z.infer<typeof guideSchema>;
