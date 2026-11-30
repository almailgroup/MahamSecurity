import 'package:equatable/equatable.dart';

sealed class NotificationState extends Equatable {
  const NotificationState();

  @override
  List<Object?> get props => [];
}

class NotificationInitialState extends NotificationState {
  const NotificationInitialState();
}

class PushNotificationData extends Equatable {
  const PushNotificationData({required this.title, required this.body, this.imageUrl});

  final String? title;
  final String? body;
  final String? imageUrl;

  @override
  List<Object?> get props => [title, body, imageUrl];
}
