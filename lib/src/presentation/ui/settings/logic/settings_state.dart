import 'package:equatable/equatable.dart';

class SettingsState extends Equatable {
  const SettingsState({this.notificationStatus = true});

  final bool notificationStatus;

  @override
  List<Object?> get props => [notificationStatus];

  SettingsState copyWith({bool? notificationStatus}) {
    return SettingsState(notificationStatus: notificationStatus ?? this.notificationStatus);
  }
}
