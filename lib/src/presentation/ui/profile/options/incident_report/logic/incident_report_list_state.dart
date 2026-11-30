import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';

base class IncidentReportListState extends PaginationListState<IncidentReportResponseData> {
  const IncidentReportListState({super.data, super.error, super.loading, super.reachAtEnd});

  @override
  IncidentReportListState copyWith({
    bool? loading,
    List<IncidentReportResponseData>? data,
    bool? reachAtEnd,
    Object? error,
  }) {
    return IncidentReportListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
    );
  }
}
