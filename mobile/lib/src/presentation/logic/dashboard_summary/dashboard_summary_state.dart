import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';

class DashboardSummaryState {
  const DashboardSummaryState({
    this.status = const ProgressStatus.initial(),
    this.summary,
  });

  final ProgressStatus<bool> status;
  final DashboardSummaryModel? summary;

  DashboardSummaryState copyWith({
    ProgressStatus<bool>? status,
    DashboardSummaryModel? summary,
  }) {
    return DashboardSummaryState(
      status: status ?? this.status,
      summary: summary ?? this.summary,
    );
  }
}
