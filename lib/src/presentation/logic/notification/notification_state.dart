import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';

sealed class NotificationState extends Equatable {
  const NotificationState();

  @override
  List<Object?> get props => [];
}

class InitialNotificationState extends NotificationState {
  const InitialNotificationState();
}

class UserSubscriptionNotification extends NotificationState {
  final ProgressStatus<bool> status;
  const UserSubscriptionNotification({required this.status});

  @override
  List<Object?> get props => [status];
}

class UserPointsPurchaseNotification extends NotificationState {
  final ProgressStatus<bool> status;
  const UserPointsPurchaseNotification({required this.status});

  @override
  List<Object?> get props => [status];
}

class PushNotificationData extends Equatable {
  const PushNotificationData({
    required this.title,
    required this.body,
    this.imageUrl,
  });

  final String? title;
  final String? body;
  final String? imageUrl;

  @override
  List<Object?> get props => [title, body, imageUrl];
}
