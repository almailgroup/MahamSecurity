import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/logic/incident_report_details_state.dart';

base class IncidentReportDetailsCubit extends BaseCubit<IncidentReportDetailsState> {
  IncidentReportDetailsCubit({
    required TaskRepository taskRepository,
    required IncidentReportResponseData args,
    this.reportType,
  }) : _taskRepository = taskRepository,
       _args = args,
       super(IncidentReportDetailsState(report: args)) {
    fetchIncidentReportDetails();
  }

  final TaskRepository _taskRepository;
  final IncidentReportResponseData _args;
  final int? reportType;

  Future<void> fetchIncidentReportDetails() async {
    final incidentReportId = _args.id;
    if (incidentReportId == null || incidentReportId.isEmpty) {
      emit(state.copyWith(loading: false));
      return;
    }

    emit(state.copyWith(loading: true));
    try {
      final result = await processRequest(
        () => _taskRepository.getIncidentReportDetails(
          incidentReportId: incidentReportId,
          reportType: reportType,
        ),
      );
      if (result != null) {
        emit(state.copyWith(loading: false, report: result));
      } else {
        emit(state.copyWith(loading: false));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(loading: false));
      handleError(error, stackTrace);
    }
  }
}
