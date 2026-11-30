import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';

class ManualEntryDetailState extends Equatable {
  const ManualEntryDetailState({
    this.loading = false,
    this.detail,
    this.error,
    this.actionStatus = const ProgressStatus.initial(),
  });

  final bool loading;
  final AttendanceApprovalModel? detail;
  final Object? error;
  final ProgressStatus<bool> actionStatus;

  ManualEntryDetailState copyWith({
    bool? loading,
    AttendanceApprovalModel? detail,
    Object? error,
    ProgressStatus<bool>? actionStatus,
  }) {
    return ManualEntryDetailState(
      loading: loading ?? this.loading,
      detail: detail ?? this.detail,
      error: error ?? this.error,
      actionStatus: actionStatus ?? this.actionStatus,
    );
  }

  @override
  List<Object?> get props => [loading, detail, error, actionStatus];
}
