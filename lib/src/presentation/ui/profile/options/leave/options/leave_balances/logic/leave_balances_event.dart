import 'package:flutter/foundation.dart';

@immutable
sealed class LeaveBalanceEvent {
  const LeaveBalanceEvent();
}

class FetchLeaveBalance extends LeaveBalanceEvent {
  const FetchLeaveBalance();
}

class LoadMoreLeaveBalance extends LeaveBalanceEvent {
  const LoadMoreLeaveBalance();
}

class RefreshLeaveBalance extends LeaveBalanceEvent {
  const RefreshLeaveBalance();
}

class MarkNotificationAsRead extends LeaveBalanceEvent {
  final String notificationId;

  const MarkNotificationAsRead(this.notificationId);
}