"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AppShell } from "@/components/aza/app-shell";
import { BackLink, btn } from "@/components/aza/kit";
import { PageHeader } from "@/components/aza/ui";
import { updateProfile } from "@/lib/actions/profile";
import DefaultAvatar from "@/components/default-avatar";

export default function EditProfileForm({
  currentName,
  currentAvatarUrl,
  email,
}: {
  currentName: string;
  currentAvatarUrl: string | null;
  email: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(currentName);
  const [preview, setPreview] = useState<string | null>(currentAvatarUrl);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A short "Saved" beat shown on the button before navigating back, so
  // the save has a visible checkpoint rather than the toast and the
  // redirect firing in the same instant — easy to miss as confirmation
  // when they happen together. The toast can still arrive a moment late
  // (it's a separate, slower UI layer); this doesn't depend on it.
  const [justSaved, setJustSaved] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRemoveAvatar(false);
    setPreviewFailed(false);
    setPreview(URL.createObjectURL(file));
  }

  function handleRemovePhoto() {
    setPreview(null);
    setPreviewFailed(false);
    setRemoveAvatar(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    if (removeAvatar) formData.set("remove_avatar", "1");
    startTransition(async () => {
      try {
        await updateProfile(formData);
        toast.success("Profile updated");
        // Hold on the "Saved" state for a moment before navigating away —
        // a visible checkpoint the save genuinely completed, rather than
        // jumping straight to /profile in the same instant the request
        // resolves (which reads as "did that even save?" since there's
        // nothing to actually look at in between).
        // The 600ms artificial hold here previously made the redirect
        // itself feel slow — exactly the opposite of what it was meant to
        // fix. Navigate immediately; "Saved ✓" still flashes on the button
        // for the one render before the route changes, and the toast is
        // the real confirmation regardless of exactly when it lands.
        setJustSaved(true);
        router.push("/profile");
      } catch (err) {
        if (err instanceof Error && err.message === "Not authenticated") {
          router.push("/login?next=/profile/edit");
          return;
        }
        const message = err instanceof Error ? err.message : "Something went wrong. Try again.";
        setError(message);
        toast.error(message);
      }
    });
  }

  return (
    <AppShell>
      <BackLink to="/profile" label="Profile" />
      <PageHeader title="Edit profile" />

      <form action={handleSubmit} className="space-y-5">
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            {preview && !previewFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview}
                alt="Profile avatar"
                className="h-24 w-24 rounded-full object-cover"
                onError={() => setPreviewFailed(true)}
              />
            ) : (
              <DefaultAvatar className="h-24 w-24" />
            )}
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-sm font-semibold text-primary"
            >
              {preview ? "Change photo" : "Add photo"}
            </button>
            {preview && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="text-sm font-semibold text-muted-foreground"
              >
                Remove photo
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            name="avatar"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <label className="block text-sm">
          <span className="font-medium">
            Full name<span className="text-destructive"> *</span>
          </span>
          <input
            name="full_name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium">Email</span>
          <input
            value={email}
            disabled
            className="mt-1.5 h-11 w-full rounded-md border border-input bg-muted px-3 text-sm text-muted-foreground"
          />
          <span className="mt-1 block text-xs text-muted-foreground">
            Email can&apos;t be changed here.
          </span>
        </label>

        {error && <p className="rounded-md bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p>}

        <div className="flex gap-2.5">
          <button type="button" onClick={() => router.back()} className={`flex-1 ${btn.secondary}`}>
            Cancel
          </button>
          <button type="submit" disabled={isPending || justSaved} className={`flex-1 ${btn.primary}`}>
            {justSaved ? "Saved ✓" : isPending ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </AppShell>
  );
}
