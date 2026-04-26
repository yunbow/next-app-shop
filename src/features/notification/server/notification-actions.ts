"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger, logSecurityEvent } from "@/lib/logger";
import type { ActionResult } from "@/lib/types/action-result";
import { ERROR_CODES } from "@/lib/types/error-codes";
import { checkRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  MarkNotificationReadSchema,
  CreateNotificationSchema,
  type MarkNotificationReadInput,
  type CreateNotificationInput,
} from "../schema/notification-schema";

export async function markNotificationRead(
  input: MarkNotificationReadInput
): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `notification:read:${session.user.id}`,
      RATE_LIMIT_PRESETS.STANDARD
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = MarkNotificationReadSchema.parse(input);

    const notification = await prisma.notification.findUnique({
      where: { id: validated.notificationId },
      select: { userId: true },
    });

    if (!notification) {
      return { success: false, error: "通知が見つかりません", code: ERROR_CODES.NOT_FOUND };
    }

    if (notification.userId !== session.user.id) {
      logSecurityEvent("IDOR_ATTEMPT", {
        userId: session.user.id,
        notificationId: validated.notificationId,
        action: "mark_notification_read",
      });
      return { success: false, error: "この通知を操作する権限がありません", code: ERROR_CODES.FORBIDDEN };
    }

    await prisma.notification.update({
      where: { id: validated.notificationId },
      data: { read: true },
    });

    logger.info({ notificationId: validated.notificationId }, "Notification marked as read");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to mark notification as read");
    return { success: false, error: "通知の既読化に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `notification:read-all:${session.user.id}`,
      RATE_LIMIT_PRESETS.STANDARD
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    await prisma.notification.updateMany({
      where: {
        userId: session.user.id,
        read: false,
      },
      data: { read: true },
    });

    logger.info({ userId: session.user.id }, "All notifications marked as read");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to mark all notifications as read");
    return { success: false, error: "通知の一括既読化に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

export async function getUserNotifications(limit: number = 20): Promise<ActionResult<any>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `notification:list:${session.user.id}`,
      RATE_LIMIT_PRESETS.RELAXED
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const notifications = await prisma.notification.findMany({
      where: { userId: session.user.id },
      take: limit,
      orderBy: { createdAt: "desc" },
    });

    return { success: true, data: notifications };
  } catch (error) {
    logger.error({ error }, "Failed to get notifications");
    return { success: false, error: "通知の取得に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

export async function getUnreadNotificationCount(): Promise<ActionResult<number>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `notification:count:${session.user.id}`,
      RATE_LIMIT_PRESETS.RELAXED
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const count = await prisma.notification.count({
      where: {
        userId: session.user.id,
        read: false,
      },
    });

    return { success: true, data: count };
  } catch (error) {
    logger.error({ error }, "Failed to get unread notification count");
    return { success: false, error: "未読通知数の取得に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * 通知を作成（内部用）
 */
export async function createNotification(
  input: CreateNotificationInput
): Promise<ActionResult> {
  try {
    const validated = CreateNotificationSchema.parse(input);

    await prisma.notification.create({
      data: validated,
    });

    logger.info({ userId: validated.userId, type: validated.type }, "Notification created");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to create notification");
    return { success: false, error: "通知の作成に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}
