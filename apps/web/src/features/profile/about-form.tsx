"use client";
import { useState } from "react";
import { fieldErrors, type FieldErrors } from "@/lib/field-errors";
import { apiSend } from "@/features/study/study-api";
import type { Profile, Situation } from "@/features/study/types";
import { Field, input, primaryBtn, SaveStatus } from "./ui";

const SITUATIONS: [Situation, string][] = [
  ["student", "Student"], ["employed_in_tech", "Working in tech"], ["employed_other", "Working in another field"],
  ["self_employed", "Self-employed"], ["looking_for_work", "Looking for work"], ["other", "Other"],
];

/** Section 1: display name, bio, learning goal, situation, location, links. Saves the name and the profile in one go. */
export function AboutForm({ profile }: { profile: Profile }) {
  const [name, setName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [goal, setGoal] = useState(profile.learningGoal);
  const [situation, setSituation] = useState<Situation | "">(profile.situation ?? "");
  const [location, setLocation] = useState(profile.location);
  const [github, setGithub] = useState(profile.links.github ?? "");
  const [linkedin, setLinkedin] = useState(profile.links.linkedin ?? "");
  const [website, setWebsite] = useState(profile.links.website ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMessage(""); setFailure(""); setErrors({});
    const merged: FieldErrors = {};
    let failed = "";
    if (name.trim() !== profile.displayName) {
      const r = await apiSend("PATCH", "/auth/me", { displayName: name });
      if (!r.ok) { if (r.status === 400) Object.assign(merged, fieldErrors(r.details)); else failed = r.message ?? "Could not save your name."; }
    }
    const p = await apiSend("PATCH", "/academy/me/profile", { bio, learningGoal: goal, situation: situation || null, location, links: { github, linkedin, website } });
    if (!p.ok) { if (p.status === 400) Object.assign(merged, fieldErrors(p.details)); else failed = failed || (p.message ?? "Could not save your profile."); }
    setSaving(false); setErrors(merged);
    if (Object.keys(merged).length > 0) setFailure("Check the fields marked above.");
    else if (failed) setFailure(failed);
    else setMessage("Saved.");
  }
  const bound = (id: string, key: string) => ({ id, "aria-invalid": errors[key] ? true : undefined, "aria-describedby": `${id}-err` }) as const;
  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4">
      <Field id="pf-name" label="Display name" error={errors.displayName}>
        <input {...bound("pf-name", "displayName")} className={input} value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field id="pf-email" label="Email" hint="Your email is how you sign in. Changing it is not available yet.">
        <input id="pf-email" className={`${input} opacity-70`} value={profile.email} readOnly aria-describedby="pf-email-hint" />
      </Field>
      <Field id="pf-bio" label="About you" counter={`${bio.length}/280`} error={errors.bio} hint="A sentence or two. Only you can see this.">
        <textarea {...bound("pf-bio", "bio")} className={`${input} min-h-24 py-2`} rows={3} maxLength={280} value={bio} onChange={(e) => setBio(e.target.value)} />
      </Field>
      <Field id="pf-goal" label="What do you want to be able to do?" counter={`${goal.length}/280`} error={errors.learningGoal}>
        <textarea {...bound("pf-goal", "learningGoal")} className={`${input} min-h-20 py-2`} rows={2} maxLength={280} value={goal} onChange={(e) => setGoal(e.target.value)} />
      </Field>
      <div className="grid gap-4 medium:grid-cols-2">
        <Field id="pf-sit" label="Current situation" error={errors.situation}>
          <select {...bound("pf-sit", "situation")} className={input} value={situation} onChange={(e) => setSituation(e.target.value as Situation | "")}>
            <option value="">Prefer not to say</option>
            {SITUATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field id="pf-loc" label="Location" counter={`${location.length}/80`} error={errors.location} hint="For example Nakuru, Kenya.">
          <input {...bound("pf-loc", "location")} className={input} value={location} maxLength={80} onChange={(e) => setLocation(e.target.value)} />
        </Field>
      </div>
      <div className="grid gap-4 medium:grid-cols-3">
        <Field id="pf-gh" label="GitHub" error={errors["links.github"]}><input {...bound("pf-gh", "links.github")} type="url" inputMode="url" placeholder="https://github.com/…" className={input} value={github} maxLength={200} onChange={(e) => setGithub(e.target.value)} /></Field>
        <Field id="pf-li" label="LinkedIn" error={errors["links.linkedin"]}><input {...bound("pf-li", "links.linkedin")} type="url" inputMode="url" placeholder="https://linkedin.com/in/…" className={input} value={linkedin} maxLength={200} onChange={(e) => setLinkedin(e.target.value)} /></Field>
        <Field id="pf-web" label="Website" error={errors["links.website"]}><input {...bound("pf-web", "links.website")} type="url" inputMode="url" placeholder="https://…" className={input} value={website} maxLength={200} onChange={(e) => setWebsite(e.target.value)} /></Field>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className={primaryBtn} disabled={saving}>Save about you</button>
        <SaveStatus saving={saving} message={message} error={failure} />
      </div>
    </form>
  );
}
