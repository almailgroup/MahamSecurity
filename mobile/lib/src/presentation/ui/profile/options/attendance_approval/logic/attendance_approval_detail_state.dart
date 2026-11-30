import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';

class AttendanceApprovalDetailState extends Equatable {
  const AttendanceApprovalDetailState({
    this.loading = true,
    this.error,
    this.detail,
    this.actionStatus = const ProgressStatus.initial(),
  });

  final bool loading;
  final Object? error;
  final AttendanceApprovalModel? detail;
  final ProgressStatus<bool> actionStatus;

  AttendanceApprovalDetailState copyWith({
    bool? loading,
    Object? error,
    AttendanceApprovalModel? detail,
    ProgressStatus<bool>? actionStatus,
  }) {
    return AttendanceApprovalDetailState(
      loading: loading ?? this.loading,
      error: error,
      detail: detail ?? this.detail,
      actionStatus: actionStatus ?? this.actionStatus,
    );
  }

  @override
  List<Object?> get props => [loading, error, detail, actionStatus];
}
