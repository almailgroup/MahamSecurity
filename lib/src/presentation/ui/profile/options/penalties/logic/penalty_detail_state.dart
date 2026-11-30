import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/penalty_model.dart';

class PenaltyDetailState extends Equatable {
  const PenaltyDetailState({
    this.loading = true,
    this.error,
    this.detail,
    this.actionStatus = const ProgressStatus.initial(),
  });

  final bool loading;
  final Object? error;
  final PenaltyModel? detail;
  final ProgressStatus<bool> actionStatus;

  PenaltyDetailState copyWith({
    bool? loading,
    Object? error,
    PenaltyModel? detail,
    ProgressStatus<bool>? actionStatus,
  }) {
    return PenaltyDetailState(
      loading: loading ?? this.loading,
      error: error,
      detail: detail ?? this.detail,
      actionStatus: actionStatus ?? this.actionStatus,
    );
  }

  @override
  List<Object?> get props => [loading, error, detail, actionStatus];
}
