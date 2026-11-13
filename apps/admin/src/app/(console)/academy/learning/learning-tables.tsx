"use client";

import { DataTable, type DataTableColumn } from "@/components/ui";
import { RateBar } from "@/components/rate-bar";
import type { LessonInsight, QuestionInsight } from "@/lib/types";

export function LessonsTable({ lessons, hasWindowData }: { lessons: LessonInsight[]; hasWindowData: boolean }) {
  const columns: DataTableColumn<LessonInsight>[] = [
    {
      key: "lesson",
      header: "Lesson",
      render: (l) => (
        <div>
          <div className="font-medium">{l.position}. {l.title}</div>
          <div className="text-xs text-text-secondary">{l.module_title}</div>
        </div>
      ),
    },
    { key: "started", header: "Started", num: true, render: (l) => l.learners_started },
    { key: "completion", header: "Completion", render: (l) => <RateBar value={l.completion_rate} label={`${l.title} completion`} /> },
    { key: "median", header: "Median time", num: true, render: (l) => (l.median_minutes_to_complete === null ? "—" : `${l.median_minutes_to_complete} min`) },
    { key: "attempted", header: "Quiz takers", num: true, render: (l) => l.learners_attempted },
    { key: "pass", header: "Pass rate", render: (l) => <RateBar value={l.pass_rate} label={`${l.title} pass rate`} /> },
  ];
  return (
    <DataTable
      caption="Per-lesson completion and quiz pass rate"
      columns={columns}
      data={lessons}
      keyExtractor={(l) => l.lesson_slug}
      emptyTitle="No lessons"
      emptyDescription="This course has no lessons yet."
      emptyPill={{ label: "Empty", variant: "mute" }}
      hasActiveFilters={!hasWindowData}
    />
  );
}

export function QuestionsTable({ items }: { items: QuestionInsight[] }) {
  const columns: DataTableColumn<QuestionInsight>[] = [
    { key: "question", header: "Question", render: (q) => <span className="block max-w-xl text-sm">{q.prompt_excerpt}</span> },
    { key: "lesson", header: "Lesson", render: (q) => <span className="text-xs">{q.lesson_title} · Q{q.question_position}</span> },
    { key: "answered", header: "Answers", num: true, render: (q) => q.answered },
    { key: "wrong", header: "Missed", render: (q) => <RateBar value={q.wrong_rate} label={`Question ${q.question_position} in ${q.lesson_title} missed`} /> },
  ];
  return (
    <DataTable
      caption="Most-missed questions"
      columns={columns}
      data={items}
      keyExtractor={(q) => `${q.lesson_slug}:${q.question_position}`}
      emptyTitle="No missed questions yet"
      emptyDescription="Questions appear here once learners have taken the quizzes."
      emptyPill={{ label: "Empty", variant: "mute" }}
    />
  );
}
