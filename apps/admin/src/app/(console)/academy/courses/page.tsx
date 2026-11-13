import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import { failureView } from "@/lib/page-errors";
import type { AcademyCoursesResponse } from "@/lib/types";
import { CoursesTables } from "./courses-table";

export const metadata: Metadata = { title: "Courses" };

export default async function CoursesPage() {
  const res = await apiGet<AcademyCoursesResponse>("/admin/academy/courses");
  return (
    <div className="flex flex-col gap-4 max-w-6xl w-full mx-auto">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">Courses</h1>
        <p className="m-0 text-sm text-text-secondary">What is published, which version is live and who has access. Content is edited in Git and published by CI.</p>
      </div>
      {res.ok ? <CoursesTables paths={res.data.paths} courses={res.data.courses} /> : failureView(res, "the course catalogue")}
    </div>
  );
}
