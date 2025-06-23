import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';

enum MainNavDestination {
  home('Home'),
  tasks('Tasks/Logs'),
  shift('Shift'),
  shifting('Shifting'),
  instruction('Instruction'),
  setting('Setting');

  final String? value;

  const MainNavDestination(this.value);
}

class MainNavigationState extends Equatable {
  final MainNavDestination destination;
  final ProgressStatus<bool> logoutStatus;

  const MainNavigationState({required this.destination, this.logoutStatus = const ProgressStatus.initial()});

  @override
  List<Object?> get props => [destination, logoutStatus];

  MainNavigationState copyWith({MainNavDestination? destination, ProgressStatus<bool>? logoutStatus}) {
    return MainNavigationState(
      destination: destination ?? this.destination,

      logoutStatus: logoutStatus ?? this.logoutStatus,
    );
  }
}
