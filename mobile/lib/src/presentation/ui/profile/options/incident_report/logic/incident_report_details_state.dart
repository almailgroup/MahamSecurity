import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';

class IncidentReportDetailsState extends Equatable {
  const IncidentReportDetailsState({
    this.report = const IncidentReportResponseData(),
    this.loading = false,
  });

  final IncidentReportResponseData report;
  final bool loading;

  IncidentReportDetailsState copyWith({
    IncidentReportResponseData? report,
    bool? loading,
  }) {
    return IncidentReportDetailsState(
      report: report ?? this.report,
      loading: loading ?? this.loading,
    );
  }

  @override
  List<Object?> get props => [report, loading];
}
