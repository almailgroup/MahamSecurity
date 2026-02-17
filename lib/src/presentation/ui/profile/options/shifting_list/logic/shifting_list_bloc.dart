import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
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
    on<SearchShiftingList>(_onSearchShiftingList);
    on<DebouncedSearchShiftingList>(_performSearch);
    on<ChangeStatusEvent>(_changeStatusEvent);
  }

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;

  @override
  Future<List<ShiftingModel>> fetchListData(int page) => _getList(page);

  Future<List<ShiftingModel>> _getList(int page) async {
    return companyRepository.getShiftingList(
      limit: pageSize,
      page: page,
      search: search,
      isActive: selectStatus?.value,
    );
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
      isActive: list[index].isActive == ActiveStatus.active.value
          ? ActiveStatus.inactive.value
          : ActiveStatus.active.value,
    );
    emit(state.copyWith(data: list));
  }

  void _onSearchShiftingList(SearchShiftingList event, Emitter<PaginationListState<ShiftingModel>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchShiftingList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchShiftingList event,
    Emitter<PaginationListState<ShiftingModel>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _changeStatusEvent(ChangeStatusEvent event, Emitter<PaginationListState<ShiftingModel>> emit) {
    if (!event.selectStatus.isNullOrEmpty) {
      selectStatus =
          ActiveStatus.values.firstWhereOrNull((element) {
            return element.title ==
                ActiveStatus.values.firstWhere((element) => element.getLocalizedValue() == event.selectStatus).title;
          }) ??
          ActiveStatus.all;
      add(const DebouncedSearchShiftingList());
    }
  }
}
