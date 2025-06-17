import 'dart:async';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'shifting_list_event.dart';

base class ShiftingListBloc extends PaginationListBloc<ShiftingModel> {
  ShiftingListBloc(super.initialState, {required this.companyRepository, required this.loadingHandler}) {
    on<DeleteShifting>(_deleteShiftingList);
    on<UpdateShifting>(_updateShiftingList);
  }

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<ShiftingModel>> fetchListData(int page) async {
    return await companyRepository.getShiftingList(limit: pageSize, page: page);
  }

  Future<void> _updateShiftingList(UpdateShifting event, Emitter<PaginationListState<ShiftingModel>> emit) async {
    try {
      final result = await processRequest(() {
        return companyRepository.activeInactiveShifting(shiftingId: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        updateShiftingList(emit, event.id);
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _deleteShiftingList(DeleteShifting event, Emitter<PaginationListState<ShiftingModel>> emit) async {
    try {
      final result = await processRequest(
        () => companyRepository.deleteShifting(shiftingId: event.id),
        throwOnError: true,
        loadingHandler: loadingHandler.handleLoading,
      );
      if (result ?? false) {
        deleteData(emit, event.id);
        event.onDelete.call();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<ShiftingModel> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  void updateShiftingList(Emitter<PaginationListState> emit, String id) {
    final List<ShiftingModel> list = List.from(state.data);
    int index = list.indexWhere((element) => element.id == id);
    list[index] = list[index].copyWith(
      isActive:
          list[index].isActive == ActiveStatus.active.value ? ActiveStatus.inactive.value : ActiveStatus.active.value,
    );
    emit(state.copyWith(data: list));
  }
}
