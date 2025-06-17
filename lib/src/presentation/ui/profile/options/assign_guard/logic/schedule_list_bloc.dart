import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_event.dart';

base class ScheduleListBloc extends PaginationListBloc<ScheduleResponseData> {
  ScheduleListBloc(super.initialState, {required this.companyRepository, required this.loadingHandler}) {
    on<DeleteScheduleList>(_onDeleteSchedule);
    on<CancelScheduleList>(_onCancelSchedule);
  }

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;

  Future<void> _onDeleteSchedule(
    DeleteScheduleList event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) async {
    try {
      await processRequest(
        () => companyRepository.deleteSchedule(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
      );
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _onCancelSchedule(
    CancelScheduleList event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) async {
    try {
      final value = await processRequest(
        () => companyRepository.cancelSchedule(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
      );
      if (value ?? false) {
        cancelData(emit, event.id);
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  /// delete locally from list
  void cancelData(Emitter<PaginationListState> emit, String id) {
    final List<ScheduleResponseData> list = List.from(state.data);
    int index = list.indexWhere((e) => e.id == id);
    list[index] = list[index].copyWith(isCancel: list[index].isCancel == 1 ? 2 : 1);
    emit(state.copyWith(data: list));
  }

  /// delete locally from list
  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<ScheduleResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  @override
  Future<List<ScheduleResponseData>> fetchListData(int page) async {
    return await companyRepository.getScheduleList(limit: pageSize, page: page);
  }
}
