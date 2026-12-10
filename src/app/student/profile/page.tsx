import { requireAuth } from "@/lib/auth";
import { PageHeader } from "@/components/ui/empty-state";
import { StudentProfileForm } from "@/components/student/profile-form";

export default async function StudentProfilePage() {
  const { profile } = await requireAuth();

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="Manage your account details and authentication security."
      />
      <StudentProfileForm profile={profile} />
    </div>
  );
}
