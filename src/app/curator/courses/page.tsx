"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import CourseForm from "@/components/curator/course-form";
import DeleteCourseButton from "@/components/curator/delete-course-button";
import { SKILL_CATEGORY_LABEL } from "@/lib/skill-visuals";
import type { SkillCategory } from "@/lib/types";

export default function CuratorCoursesPage() {
  const [resources, setResources] = useState<any[] | null>(null);
  const [skills, setSkills] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      try {
        const [{ data: resources }, { data: skills }] = await Promise.all([
          supabase.from("skill_resources").select("*, skills(name, category)").order("created_at", { ascending: false }),
          supabase.from("skills").select("*").order("name"),
        ]);
        setResources(resources);
        setSkills(skills);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <p className="text-[13px] text-ink/50">Loading…</p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="mb-3 font-display text-[16px] font-bold text-ink">Add a course / resource</h2>
      <CourseForm skills={skills ?? []} />

      <h2 className="mb-2.5 mt-6 font-display text-[16px] font-bold text-ink">All courses</h2>
      <div className="space-y-2">
        {(resources ?? []).map((r) => {
          const skill = r.skills as unknown as { name: string; category: string } | null;
          const categoryLabel = skill ? SKILL_CATEGORY_LABEL[skill.category as SkillCategory] ?? skill.category : null;
          return (
            <div key={r.id} className="flex items-center justify-between rounded-card border border-line bg-surface px-3.5 py-2.5">
              <div>
                <p className="text-[13.5px] font-semibold text-ink">{r.title}</p>
                <p className="text-[11px] text-ink/45">
                  {categoryLabel && <span className="font-semibold text-ink/60">{categoryLabel}</span>}
                  {categoryLabel && " › "}
                  {skill?.name} · {r.resource_type} · {r.level} {r.curator_verified ? "· Verified" : ""}
                </p>
              </div>
              <DeleteCourseButton id={r.id} />
            </div>
          );
        })}
        {(resources ?? []).length === 0 && <p className="text-[13px] text-ink/50">No courses yet.</p>}
      </div>
    </div>
  );
}
