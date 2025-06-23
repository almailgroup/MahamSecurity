import 'package:flutter/cupertino.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class GuardListBloc extends PaginationListBloc<GuardResponseData> {
  GuardListBloc(super.initialState, {required this.guardRepository, required this.loadingHandler}) {
    on<DeleteGuardList>(onDeleteGuard);
    on<ActiveDeActiveGuardList>(activeInactiveGuard);
  }

  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;

  Future<void> onDeleteGuard(DeleteGuardList event, Emitter<PaginationListState<GuardResponseData>> emit) async {
    try {
      await processRequest(() {
        return guardRepository.deleteGuard(guardId: event.id).then((value) => RefreshIndicatorMode.refresh);
      }, loadingHandler: loadingHandler.handleLoading);
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  @override
  Future<List<GuardResponseData>> fetchListData(int page) async {
    return await guardRepository.getGuardList(limit: pageSize, page: page);
  }

  Future<void> activeInactiveGuard(
    ActiveDeActiveGuardList event,
    Emitter<PaginationListState<GuardResponseData>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return guardRepository.activeInactiveGuard(guardId: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        activeDeActiveGuard(emit, event.id, event.index);
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<GuardResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  void activeDeActiveGuard(Emitter<PaginationListState> emit, String id, int index) {
    final List<GuardResponseData> list = List.from(state.data);
    list[index] = list[index].copyWith(
      isActive: list[index].isActive == 1 ? ActiveStatus.inactive.value : ActiveStatus.active.value,
    );
    emit(state.copyWith(data: list));
  }
}
