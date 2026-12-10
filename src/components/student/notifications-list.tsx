"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/lib/actions/users";
import { formatDateTime } from "@/lib/utils";
import type { Notification } from "@/types/database";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "sonner";

export function NotificationsList({
  notifications,
}: {
  notifications: Notification[];
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkAll = async () => {
    setBusy(true);
    await markAllNotificationsReadAction();
    setBusy(false);
    toast.success("All notifications marked as read.");
    router.refresh();
  };

  const handleMarkOne = async (id: string) => {
    await markNotificationReadAction(id);
    router.refresh();
  };

  if (notifications.length === 0) {
    return (
      <EmptyState
        icon={<Bell className="h-5 w-5" />}
        title="No notifications yet"
        description="Updates about course enrollments, published modules, assessments, and evaluated results will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      {unreadCount > 0 && (
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="outline"
            onClick={handleMarkAll}
            disabled={busy}
          >
            <CheckCheck className="h-4 w-4" />
            Mark all as read ({unreadCount})
          </Button>
        </div>
      )}

      <div className="space-y-2.5">
        {notifications.map((n) => (
          <Card
            key={n.id}
            className={!n.is_read ? "border-primary/40 bg-[#58A6FF]/10" : ""}
          >
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.is_read && (
                    <span className="h-2 w-2 rounded-full bg-primary" />
                  )}
                  <p className="text-sm font-semibold text-white">
                    {n.title}
                  </p>
                  <Badge variant="secondary" className="text-[11px] capitalize">
                    {n.type.replace("_", " ")}
                  </Badge>
                </div>
                <p className="text-sm text-[#B8C4CC]">{n.message}</p>
                <p className="text-xs text-[#7E94A3]">
                  {formatDateTime(n.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.link && (
                  <Button size="sm" variant="outline" asChild>
                    <Link
                      href={n.link}
                      onClick={() => !n.is_read && void handleMarkOne(n.id)}
                    >
                      Open
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                )}
                {!n.is_read && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleMarkOne(n.id)}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
