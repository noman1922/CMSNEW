"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Save, ShieldCheck } from "lucide-react";
import { updateSystemSettingAction } from "@/lib/actions/users";
import type { Profile, UserRole } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";

interface SettingsFormProps {
  viewerRole: UserRole;
  settings: Record<string, Record<string, unknown>>;
  admins: Pick<Profile, "id" | "full_name" | "email" | "role" | "is_active">[];
}

export function SettingsForm({
  viewerRole,
  settings,
  admins,
}: SettingsFormProps) {
  const router = useRouter();
  const isSuperAdmin = viewerRole === "super_admin";

  const platform = settings.platform ?? {};
  const registration = settings.registration ?? {};
  const videoHosting = settings.video_hosting ?? {};

  const [platformName, setPlatformName] = React.useState(
    String(platform.name ?? "ACI Learning & Assessment")
  );
  const [organization, setOrganization] = React.useState(
    String(platform.organization ?? "ACI Limited")
  );
  const [supportEmail, setSupportEmail] = React.useState(
    String(platform.supportEmail ?? "")
  );

  const [allowSelfReg, setAllowSelfReg] = React.useState(
    Boolean(registration.allowSelfRegistration ?? true)
  );
  const [allowGoogle, setAllowGoogle] = React.useState(
    Boolean(registration.allowGoogleOAuth ?? true)
  );

  const [privateServerUrl, setPrivateServerUrl] = React.useState(
    String(videoHosting.privateServerBaseUrl ?? "")
  );
  const [signedTtl, setSignedTtl] = React.useState(
    Number(videoHosting.signedUrlTtlSeconds ?? 3600)
  );

  const [saving, setSaving] = React.useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSaving(true);

    const results = await Promise.all([
      updateSystemSettingAction("platform", {
        name: platformName,
        organization,
        supportEmail,
      }),
      updateSystemSettingAction("registration", {
        allowSelfRegistration: allowSelfReg,
        allowGoogleOAuth: allowGoogle,
      }),
      updateSystemSettingAction("video_hosting", {
        defaultProvider: "supabase_storage",
        privateServerBaseUrl: privateServerUrl,
        signedUrlTtlSeconds: Number(signedTtl || 3600),
      }),
    ]);

    setSaving(false);
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      toast.error(failed.error);
      return;
    }

    toast.success("System settings saved.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {!isSuperAdmin && (
        <div className="rounded-md border border-amber-400/35 bg-amber-500/12 p-4 text-sm text-amber-200">
          You are signed in as an Admin. Viewing system settings is permitted,
          but modifying system configuration and administrator roles requires
          Super Admin privileges.
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Platform Configuration</CardTitle>
            <CardDescription>
              Organization identity and learner support contact details.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="platformName">Platform Name</Label>
              <Input
                id="platformName"
                value={platformName}
                onChange={(e) => setPlatformName(e.target.value)}
                disabled={!isSuperAdmin}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="organization">Organization</Label>
              <Input
                id="organization"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                disabled={!isSuperAdmin}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="supportEmail">Support Email</Label>
              <Input
                id="supportEmail"
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                disabled={!isSuperAdmin}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Authentication &amp; Registration</CardTitle>
            <CardDescription>
              Control learner self-registration and Google OAuth options.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={allowSelfReg}
                onChange={(e) => setAllowSelfReg(e.target.checked)}
                disabled={!isSuperAdmin}
                className="h-4 w-4 rounded border-[#254457] text-primary"
              />
              <span className="text-sm text-[#D4DEE5]">
                Allow public learner self-registration (always assigns Student
                role)
              </span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={allowGoogle}
                onChange={(e) => setAllowGoogle(e.target.checked)}
                disabled={!isSuperAdmin}
                className="h-4 w-4 rounded border-[#254457] text-primary"
              />
              <span className="text-sm text-[#D4DEE5]">
                Enable Sign in with Google (OAuth 2.0)
              </span>
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recorded Video Hosting &amp; Internal Stream Server</CardTitle>
            <CardDescription>
              Configure private video server integration for internally hosted
              corporate lectures.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="privateServerUrl">
                Internal / Private Video Server Base URL
              </Label>
              <Input
                id="privateServerUrl"
                placeholder="https://video.internal.aci.local"
                value={privateServerUrl}
                onChange={(e) => setPrivateServerUrl(e.target.value)}
                disabled={!isSuperAdmin}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="signedTtl">Signed Stream TTL (seconds)</Label>
              <Input
                id="signedTtl"
                type="number"
                min={300}
                value={signedTtl}
                onChange={(e) => setSignedTtl(Number(e.target.value))}
                disabled={!isSuperAdmin}
              />
            </div>
          </CardContent>
        </Card>

        {isSuperAdmin && (
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save System Settings
            </Button>
          </div>
        )}
      </form>

      {/* Administrators Roster */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              System Administrators ({admins.length})
            </CardTitle>
            <CardDescription>
              Manage admin privileges via individual user profiles in User
              Management.
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" asChild>
            <Link href="/admin/users">Manage Roles</Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-[#1C3849]">
            {admins.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-medium text-white">
                    {a.full_name || a.email}
                  </p>
                  <p className="text-xs text-[#8FA2B0]">{a.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={a.role === "super_admin" ? "info" : "secondary"}
                  >
                    {a.role === "super_admin" ? "Super Admin" : "Admin"}
                  </Badge>
                  <Button size="sm" variant="ghost" asChild>
                    <Link href={`/admin/users/${a.id}`}>View</Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
