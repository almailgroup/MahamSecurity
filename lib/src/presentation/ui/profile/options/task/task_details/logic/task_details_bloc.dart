import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/logic/pagination_list/pagination_list_bloc.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/logic/task_details_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';

base class TaskDetailsBloc extends PaginationListBloc<ScheduleTaskResponse> {
  TaskDetailsBloc(
    super.initialState, {
    required this.taskRepository,
    required this.loadingHandler,
    required this.args,
  }) {
    on<DeleteScheduleTaskDetails>(onDeleteScheduleTask);
  }

  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;
  final TaskDetailsArgs? args;

  @override
  Future<List<ScheduleTaskResponse>> fetchListData(int page) async {
    return await taskRepository.getTaskDetailsList(page: page, taskId: args?.id ?? '');
  }

  Future<void> onDeleteScheduleTask(
    DeleteScheduleTaskDetails event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return taskRepository.deleteScheduleTask(taskId: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        deleteData(emit, event.id);
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<ScheduleTaskResponse> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }
}
