import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';

class GuardLeavePolicyState extends Equatable {
  const GuardLeavePolicyState({
    this.leaveData,
    this.status = const ProgressStatus.initial(),
  });

  final LeaveData? leaveData;
  final ProgressStatus<bool> status;

  bool get isLoading => status is ProgressStatusProcessing<bool> || status is ProgressStatusInitial<bool>;

  GuardLeavePolicyState copyWith({
    LeaveData? leaveData,
    ProgressStatus<bool>? status,
  }) {
    return GuardLeavePolicyState(
      leaveData: leaveData ?? this.leaveData,
      status: status ?? this.status,
    );
  }

  @override
  List<Object?> get props => [leaveData, status];
}
