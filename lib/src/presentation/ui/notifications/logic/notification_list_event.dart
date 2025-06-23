import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/core.dart';

@immutable
sealed class NotificationListEvent {
  const NotificationListEvent();
}

class FetchNotificationList extends NotificationListEvent {
  const FetchNotificationList();
}

class LoadMoreNotificationList extends NotificationListEvent {
  const LoadMoreNotificationList();
}

class RefreshNotificationList extends NotificationListEvent {
  const RefreshNotificationList();
}

class MarkNotificationAsRead extends NotificationListEvent {
  final String notificationId;

  const MarkNotificationAsRead(this.notificationId);
}

class ReadSingleNotificationEvent extends PaginationListEvent {
  const ReadSingleNotificationEvent(this.id, this.callback, this.index);

  final String id;
  final VoidCallback callback;
  final int index;
}

class ReadAllNotificationEvent extends PaginationListEvent {
  const ReadAllNotificationEvent(this.callback);

  final VoidCallback callback;
}

class DeleteSingleNotificationEvent extends PaginationListEvent {
  const DeleteSingleNotificationEvent(this.callback, this.id);

  final VoidCallback callback;
  final String id;
}

class DeleteAllNotificationEvent extends PaginationListEvent {
  const DeleteAllNotificationEvent(this.callback);

  final VoidCallback callback;
}
