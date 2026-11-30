import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/leave_policy_model.dart';

final class LeavePolicyDetailsState extends Equatable {
  final List<LeaveTypeConfig> leaveTypes;
  final bool isLoading;
  final ProgressStatus<bool> updateStatus;

  const LeavePolicyDetailsState({
    this.leaveTypes = const [],
    this.isLoading = false,
    this.updateStatus = const ProgressStatus.initial(),
  });

  @override
  List<Object?> get props => [leaveTypes, isLoading, updateStatus];

  LeavePolicyDetailsState copyWith({
    List<LeaveTypeConfig>? leaveTypes,
    bool? isLoading,
    ProgressStatus<bool>? updateStatus,
  }) {
    return LeavePolicyDetailsState(
      leaveTypes: leaveTypes ?? this.leaveTypes,
      isLoading: isLoading ?? this.isLoading,
      updateStatus: updateStatus ?? this.updateStatus,
    );
  }
}
