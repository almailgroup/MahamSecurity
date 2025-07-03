import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_event.dart';

base class ComplaintListBloc extends PaginationListBloc<ComplaintResponseData> {
  ComplaintListBloc(super.initialState, {required this.taskRepository, required this.loadingHandler}) {
    on<DeleteComplaintList>(onDeleteComplain);
  }

  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;

  Future<void> onDeleteComplain(
    DeleteComplaintList event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return taskRepository.deleteComplain(complainId: event.id);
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
  Future<List<ComplaintResponseData>> fetchListData(int page) async {
    return await taskRepository.getComplaintList(page: page);
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<ComplaintResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }
}
