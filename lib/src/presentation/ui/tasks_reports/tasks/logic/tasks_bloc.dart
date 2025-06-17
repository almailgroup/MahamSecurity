import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/presentation/ui/tasks_reports/tasks/logic/tasks_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class TasksBloc extends PaginationListBloc<ScheduleTaskResponse> {
  TasksBloc(super.initialState, {required this.taskRepository, required this.loadingHandler}) {
    on<ChangeStatusValue>(_changeStatusValue);
  }

  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<ScheduleTaskResponse>> fetchListData(int page) async {
    return await taskRepository.getScheduledTaskList(page: page);
  }

  Future<void> _changeStatusValue(
    ChangeStatusValue event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) async {
    try {
      await processRequest(
        () => taskRepository.updateScheduleTaskStatus(taskId: event.taskId, status: event.value.value ?? 0),
        loadingHandler: loadingHandler.handleLoading,
      );
      changeStatusLocally(emit, event.taskId, event.value);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void changeStatusLocally(Emitter<PaginationListState> emit, String id, TasksStatus value) {
    final List<ScheduleTaskResponse> list = List.from(state.data);
    final index = list.indexWhere((element) => element.id == id);

    if (index != -1) {
      list[index] = list[index].copyWith(status: value);
    }

    emit(state.copyWith(data: list));
  }
}
