import 'package:flutter/foundation.dart';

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