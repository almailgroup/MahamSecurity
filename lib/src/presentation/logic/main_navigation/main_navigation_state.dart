import 'package:equatable/equatable.dart';
import 'package:geolocator/geolocator.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/utils/enum.dart';

class MainNavigationState extends Equatable {
  final MainNavDestination destination;
  final ProgressStatus<bool> logoutStatus;
  final ProgressStatus<bool> permissionStatus;
  final Position? position;
  final int? notificationCount;

  const MainNavigationState({
    required this.destination,
    this.logoutStatus = const ProgressStatus.initial(),
    this.permissionStatus = const ProgressStatus.initial(),
    this.position,
    this.notificationCount,
  });

  @override
  List<Object?> get props => [destination, logoutStatus, position, notificationCount, permissionStatus];

  MainNavigationState copyWith({
    MainNavDestination? destination,
    ProgressStatus<bool>? logoutStatus,
    ProgressStatus<bool>? permissionStatus,
    Position? position,
    int? notificationCount,
  }) {
    return MainNavigationState(
      destination: destination ?? this.destination,
      logoutStatus: logoutStatus ?? this.logoutStatus,
      position: position ?? this.position,
      permissionStatus: permissionStatus ?? this.permissionStatus,
      notificationCount: notificationCount ?? this.notificationCount,
    );
  }
}
