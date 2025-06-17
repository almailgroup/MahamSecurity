import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_event.dart';

base class TaskListBloc extends PaginationListBloc<TaskResponseData> {
  TaskListBloc(super.initialState, {required this.taskRepository, required this.loadingHandler}) {
    on<DeleteTaskList>(onDeleteTask);
  }

  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;

  Future<void> onDeleteTask(DeleteTaskList event, Emitter<PaginationListState<TaskResponseData>> emit) async {
    try {
      final result = await processRequest(() {
        return taskRepository.deleteTask(taskId: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        deleteData(emit, event.id);
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  @override
  Future<List<TaskResponseData>> fetchListData(int page) async {
    return await taskRepository.getTaskList(page: page);
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<TaskResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }
}
