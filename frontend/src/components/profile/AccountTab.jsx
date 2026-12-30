// Profile > Account Settings. Same logic as before (avatar pick/upload, validation, save, cancel); editorial markup.

import { useEffect, useRef, useState } from "react";
import { Camera, Pencil, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";

import api from "@/utils/config";
import { errorMessage } from "@/utils/session";

import { AccountInfo, Input, PHONE_PATTERN, TabHeader, formatShortDate, getAvatar } from "./shared";

export default function AccountTab({ user, setUser }) {
  const [editing, setEditing] = useState(false);

  const [name, setName] = useState(user?.name || "");

  const [phone, setPhone] = useState(user?.phone || "");

  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || "");

  const [avatarFile, setAvatarFile] = useState(null);

  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    setName(user?.name || "");

    setPhone(user?.phone || "");

    setAvatarPreview(user?.avatar || "");
  }, [user?.name, user?.phone, user?.avatar]);

  useEffect(() => {
    return () => {
      if (avatarPreview?.startsWith("blob:")) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const pickAvatar = (file) => {
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Please select a JPG, PNG or WebP image");
      return;
    }

    if (file.size > 1 * 1024 * 1024) {
      toast.error("Image must be smaller than 1MB");
      return;
    }

    if (avatarPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(avatarPreview);
    }

    setAvatarFile(file);

    setAvatarPreview(URL.createObjectURL(file));
  };

  const save = async () => {
    const trimmedName = name.trim();

    if (!trimmedName) {
      toast.error("Name is required");
      return;
    }

    if (phone.trim() && !PHONE_PATTERN.test(phone.trim())) {
      toast.error("Enter a valid phone number");
      return;
    }

    try {
      setSaving(true);

      let avatarUrl = user?.avatar || "";

      if (avatarFile) {
        const formData = new FormData();

        formData.append("file", avatarFile);

        const uploadResponse = await api.post("/upload/image", formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        });

        avatarUrl = uploadResponse.data?.url || avatarUrl;
      }

      const payload = {};

      if (trimmedName !== (user?.name || "")) {
        payload.name = trimmedName;
      }

      if (phone.trim() !== (user?.phone || "")) {
        payload.phone = phone.trim();
      }

      if (avatarUrl !== (user?.avatar || "")) {
        payload.avatar = avatarUrl;
      }

      if (!Object.keys(payload).length) {
        toast("No changes made");
        setEditing(false);
        return;
      }

      const response = await api.put("/user/update", payload);

      const updatedUser = response.data?.user;

      if (updatedUser) {
        setUser(updatedUser);

        setAvatarPreview(updatedUser.avatar || "");
      }

      setAvatarFile(null);
      setEditing(false);

      toast.success("Profile updated successfully");
    } catch (err) {
      toast.error(errorMessage(err, "Failed to update profile"));
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    if (avatarPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(avatarPreview);
    }

    setName(user?.name || "");

    setPhone(user?.phone || "");

    setAvatarPreview(user?.avatar || "");

    setAvatarFile(null);
    setEditing(false);
  };

  return (
    <div>
      <TabHeader eyebrow="Personal" title="Account Settings" description="Manage your personal information.">
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="ed-btn h-11 gap-2 px-6">
            <Pencil size={15} />
            Edit profile
          </button>
        )}
      </TabHeader>

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* PROFILE IMAGE */}

        <div className="ed-panel ed-cut-p-tr p-6">
          <div className="flex flex-col items-center text-center">
            <div className="relative">
              <img
                src={avatarPreview || getAvatar(user)}
                alt={user?.name || "User"}
                className="ed-cut-br h-40 w-40 bg-[var(--ed-tan)] object-cover"
              />

              {editing && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Change photo"
                  className="absolute bottom-2 right-2 flex h-11 w-11 items-center justify-center bg-[var(--ed-orange)] text-white transition hover:bg-[var(--ed-brown)]"
                >
                  <Camera size={17} />
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => pickAvatar(event.target.files?.[0])}
            />

            <h3 className="ed-display mt-5 text-2xl">{user?.name}</h3>

            <p className="ed-muted mt-1 break-all text-[12px]">{user?.email}</p>

            {editing && (
              <p className="ed-muted mt-4 text-[11px] leading-[1.7]">
                JPG, PNG or WebP
                <br />
                Maximum 5MB
              </p>
            )}
          </div>
        </div>

        {/* FORM */}

        <div className="ed-panel-line min-w-0 p-6 sm:p-8">
          <div className="space-y-5">
            <Input
              label="Full name"
              value={name}
              disabled={!editing}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name"
            />

            <Input
              label="Phone number"
              value={phone}
              disabled={!editing}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="Phone number"
            />

            <Input label="Email address" value={user?.email || ""} disabled readOnly placeholder="Email" />

            <div className="grid gap-4 sm:grid-cols-2">
              <AccountInfo label="Account type" value={user?.provider === "google" ? "Google" : "Email"} />

              <AccountInfo label="Member since" value={formatShortDate(user?.createdAt)} />
            </div>

            {editing && (
              <div className="flex flex-col-reverse gap-3 pt-4 sm:flex-row sm:justify-end">
                <button type="button" disabled={saving} onClick={cancelEdit} className="ed-btn-line px-7">
                  Cancel
                </button>

                <button type="button" disabled={saving} onClick={save} className="ed-btn px-8">
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECURITY */}

      <div className="ed-cut-bl mt-6 bg-[var(--ed-brown)] p-6 text-[var(--ed-cream)] sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-orange)] text-white">
            <ShieldCheck size={19} />
          </div>

          <div>
            <h3 className="ed-display text-xl">Account security</h3>

            <p className="ed-mono mt-2 max-w-xl text-[12px] leading-[1.7] opacity-80">
              Keep your account information up to date and use a strong password for your account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
