import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/presentation/presentation.dart';

class ProfileState extends Equatable {
  final bool isNotification;
  final List<DrawerOptionEnum> drawerOptionsList;
  final ProgressStatus<bool> logoutStatus;
  final ProgressStatus<bool> deActiveAccountStatus;

  @override
  List<Object?> get props => [isNotification, drawerOptionsList, logoutStatus, deActiveAccountStatus];

  const ProfileState({
    this.isNotification = false,
    this.drawerOptionsList = const [],
    this.logoutStatus = const ProgressStatus.initial(),
    this.deActiveAccountStatus = const ProgressStatus.initial(),
  });

  ProfileState copyWith({
    bool? isNotification,
    List<DrawerOptionEnum>? drawerOptionsList,
    ProgressStatus<bool>? logoutStatus,
    ProgressStatus<bool>? deActiveAccountStatus,
  }) {
    return ProfileState(
      isNotification: isNotification ?? this.isNotification,
      drawerOptionsList: drawerOptionsList ?? this.drawerOptionsList,
      logoutStatus: logoutStatus ?? this.logoutStatus,
      deActiveAccountStatus: deActiveAccountStatus ?? this.deActiveAccountStatus,
    );
  }
}
