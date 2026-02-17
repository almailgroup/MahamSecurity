import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';

class ProfileState extends Equatable {
  final bool isNotification;
  final ProgressStatus<bool> logoutStatus;
  final ProgressStatus<bool> deActiveAccountStatus;

  @override
  List<Object?> get props => [isNotification, logoutStatus, deActiveAccountStatus];

  const ProfileState({
    this.isNotification = false,
    this.logoutStatus = const ProgressStatus.initial(),
    this.deActiveAccountStatus = const ProgressStatus.initial(),
  });

  ProfileState copyWith({
    bool? isNotification,
    ProgressStatus<bool>? logoutStatus,
    ProgressStatus<bool>? deActiveAccountStatus,
  }) {
    return ProfileState(
      isNotification: isNotification ?? this.isNotification,
      logoutStatus: logoutStatus ?? this.logoutStatus,
      deActiveAccountStatus: deActiveAccountStatus ?? this.deActiveAccountStatus,
    );
  }
}
