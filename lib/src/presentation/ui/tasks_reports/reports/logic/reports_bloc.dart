import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';

base class ReportsBloc extends PaginationListBloc<ScheduleTaskResponse> {
  ReportsBloc(super.initialState, {required this.taskRepository, required this.loadingHandler});
  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<ScheduleTaskResponse>> fetchListData(int page) async {
    return await taskRepository.getReportsList(page: page);
  }
}