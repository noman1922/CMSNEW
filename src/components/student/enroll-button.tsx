"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, PlusCircle } from "lucide-react";
import { selfEnrollCourseAction } from "@/lib/actions/courses";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function SelfEnrollButton({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  const handleEnroll = async () => {
    setLoading(true);
    const res = await selfEnrollCourseAction(courseId);
    setLoading(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Successfully enrolled in course.");
    router.push(`/student/courses/${courseId}`);
    router.refresh();
  };

  return (
    <Button size="sm" className="w-full" onClick={handleEnroll} disabled={loading}>
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <PlusCircle className="h-4 w-4" />
      )}
      Enroll in Course
    </Button>
  );
}
