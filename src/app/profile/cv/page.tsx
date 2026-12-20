"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/aza/app-shell";
import { BackLink, btn, Progress, Section } from "@/components/aza/kit";
import { PageHeader, Tag } from "@/components/aza/ui";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { asJsonEntryArray, type EducationEntry, type ExperienceEntry } from "@/lib/cv-types";
import { Skeleton } from "@/components/skeleton/skeleton";

export default function CvPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [name, setName] = useState("User");
  const [role, setRole] = useState("");
  const [location, setLocation] = useState("");
  const [summary, setSummary] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [education, setEducation] = useState<EducationEntry[]>([]);
  const [experience, setExperience] = useState<ExperienceEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/profile/cv");
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const [{ data: p }, { data: cv }] = await Promise.all([
          supabase.from("profiles").select("full_name, job_title, exact_location, region").eq("id", user.id).maybeSingle(),
          supabase.from("cv_profiles").select("*").eq("user_id", user.id).maybeSingle(),
        ]);

        setName(p?.full_name || user.email?.split("@")[0] || "User");
        setRole(p?.job_title || "");
        setLocation(p?.exact_location || p?.region || "");
        setSummary(cv?.summary ?? "");
        setSkills(cv?.skills ?? []);
        setEducation(asJsonEntryArray<EducationEntry>(cv?.education));
        setExperience(asJsonEntryArray<ExperienceEntry>(cv?.experience));
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading || !user) {
    return (
      <AppShell>
        <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-full" />
        <div>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-1.5 h-3 w-44" />
        </div>
      </div>

      <div className="mt-7 space-y-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="rounded-lg border bg-card p-4 shadow-[var(--shadow-card)]">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="mt-3 h-3 w-full" />
            <Skeleton className="mt-2 h-3 w-[70%]" />
          </div>
        ))}
      </div>

      <Skeleton className="mt-6 h-12 w-full rounded-full" />
      </AppShell>
    );
  }

  const sections = [!!summary.trim(), skills.length > 0, education.length > 0, experience.length > 0];
  const completion = Math.round((sections.filter(Boolean).length / sections.length) * 100);

  return (
    <AppShell>
      <BackLink to="/profile" label="Profile" />
      <PageHeader
        title="Your CV"
        action={
          <Link href="/profile/cv/edit" className={btn.primary}>
            Edit CV
          </Link>
        }
      />
      <div className="mb-8 max-w-2xl rounded-lg border bg-primary-soft p-4">
        <p className="mb-2 text-sm font-bold text-primary-strong">{completion}% complete</p>
        <Progress value={completion} />
      </div>
      <article className="max-w-2xl rounded-lg border bg-card p-6 shadow-[var(--shadow-lift)]">
        <h2 className="text-2xl font-display font-bold text-foreground">{name}</h2>
        {(role || location) && (
          <p className="mb-6 text-sm text-muted-foreground">
            {[role, location].filter(Boolean).join(" · ")}
          </p>
        )}

        <Section title="Summary">
          {summary ? (
            <p className="text-sm leading-relaxed text-foreground">{summary}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Not added yet</p>
          )}
        </Section>

        <Section title="Experience">
          {experience.length > 0 ? (
            <div className="space-y-3">
              {experience.map((e) => (
                <p key={e.id} className="text-sm text-foreground">
                  <b>{e.role}, {e.organization}</b> · {e.start_date ?? ""} – {e.is_current ? "now" : e.end_date ?? ""}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Not added yet</p>
          )}
        </Section>

        <Section title="Skills">
          {skills.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {skills.map((s) => (
                <Tag key={s}>{s}</Tag>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Not added yet</p>
          )}
        </Section>

        <Section title="Education" className="mb-0">
          {education.length > 0 ? (
            <div className="space-y-3">
              {education.map((e) => (
                <p key={e.id} className="text-sm text-foreground">
                  <b>{e.qualification}, {e.institution}</b>
                  {e.end_year ? ` · ${e.end_year}` : ""}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Not added yet</p>
          )}
        </Section>
      </article>
    </AppShell>
  );
}
