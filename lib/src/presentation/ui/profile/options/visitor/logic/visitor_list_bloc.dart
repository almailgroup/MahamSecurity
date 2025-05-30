import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/visitor.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_event.dart';

base class VisitorListBloc extends PaginationListBloc<VisitorData> {
  VisitorListBloc(super.initialState, {required this.guardRepository, required this.loadingHandler}) {
    on<DeleteVisitor>(_deleteVisitor);
  }

  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<VisitorData>> fetchListData(int page) async {
    return await guardRepository.getVisitorList(limit: pageSize, page: page);
  }

  Future<VisitorRunningScheduleData> getRunningSchedule() async {
    try {
      final result = await processRequest(
        guardRepository.getRunningSchedule,
        loadingHandler: loadingHandler.handleLoading,
      );
      if (result != null) {
        return result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
    return const VisitorRunningScheduleData(site: null);
  }

  Future<void> _deleteVisitor(DeleteVisitor event, Emitter<PaginationListState<VisitorData>> emit) async {
    try {
      await processRequest(
        () => guardRepository.deleteVisitor(visitorId: event.id),
        loadingHandler: loadingHandler.handleLoading,
      );
      deleteData(emit, event.id);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<VisitorData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }
}
