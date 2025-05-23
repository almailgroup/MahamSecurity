import 'package:flutter/foundation.dart';

@immutable
sealed class GuardListEvent {
  const GuardListEvent();
}

class FetchGuardList extends GuardListEvent {
  const FetchGuardList();
}

class LoadMoreGuardList extends GuardListEvent {
  const LoadMoreGuardList();
}

class RefreshGuardList extends GuardListEvent {
  const RefreshGuardList();
}

class MarkGuardAsRead extends GuardListEvent {
  final String notificationId;

  const MarkGuardAsRead(this.notificationId);
}