import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/logic/create_guard_type_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class CreateGuardTypeBloc extends PaginationListBloc<GuardType> {
  CreateGuardTypeBloc(
    super.initialState, {
    required this.companyRepository,
    required this.loadingHandler,
    required this.guardRepository,
  }) {
    on<DeleteGuardTypeList>(_deleteGuardList);
    on<ActiveDeActiveGuardTypeList>(_activeInactiveGuardType);
    on<AddGuardType>(_addGuardType);
    on<UpdateGuardType>(_updateGuardType);
    on<SearchGuardType>(_onSearchGuardType);
    on<DebouncedSearchGuardType>(_performSearch);
    on<ChangeStatusEvent>(_changeStatusEvent);
    on<ClearGuardTypeFilters>(_onClearGuardTypeFilters);
  }

  bool get isFilterApplied => selectStatus != null && selectStatus != ActiveStatus.all;

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;
  final GuardRepository guardRepository;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;

  /// fetch guard type list
  @override
  Future<List<GuardType>> fetchListData(int page) => _getList(page);

  /// delete guard type from list
  Future<void> _deleteGuardList(DeleteGuardTypeList event, Emitter<PaginationListState<GuardType>> emit) async {
    try {
      await processRequest(
        () => companyRepository.deleteGuardType(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  /// delete locally from list
  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<GuardType> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  /// find the active guard type
  Future<void> _activeInactiveGuardType(
    ActiveDeActiveGuardTypeList event,
    Emitter<PaginationListState<GuardType>> emit,
  ) async {
    try {
      await processRequest(
        () => companyRepository.activeInactiveGuardType(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      activeDeActiveSite(emit, event.id, event.index);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  /// locally handle status
  void activeDeActiveSite(Emitter<PaginationListState> emit, String id, int index) {
    final List<GuardType> list = List.from(state.data);
    list[index] = list[index].copyWith(
      isActive: list[index].isActive == ActiveStatus.active.value
          ? ActiveStatus.inactive.value
          : ActiveStatus.active.value,
    );
    emit(state.copyWith(data: list));
  }

  /// add guard type event
  void _addGuardType(AddGuardType event, Emitter<PaginationListState<GuardType>> emit) {
    final List<GuardType> updatedList = List.from(state.data)..add(event.guardType);
    emit(state.copyWith(data: updatedList));
  }

  /// create new guard type
  Future<bool> onCreateGuardType({required String guardType}) async {
    try {
      final result = await processRequest(
        () => companyRepository.createGuardType(guardType: guardType),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if ((result ?? false)) {
        final newGuardType = GuardType(id: '', title: guardType, isActive: 1);
        add(AddGuardType(guardType: newGuardType, loadingStatus: const ProgressStatusSuccess(true)));
        return true;
      }
      return false;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  /// update guard data api
  Future<bool> onUpdateGuardType({required GuardType updatedType, required int index}) async {
    try {
      final result = await processRequest(
        () => companyRepository.updateGuardType(
          guardType: GuardType(id: updatedType.id, title: updatedType.title, isActive: updatedType.isActive),
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );

      if (result != null) {
        final updatedList = List<GuardType>.from(state.data);
        updatedList[index] = updatedType;
        add(UpdateGuardType(guardTypeList: updatedList));
        return true;
      }
      return false;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  /// calling update event
  void _updateGuardType(UpdateGuardType event, Emitter<PaginationListState<GuardType>> emit) {
    emit(state.copyWith(data: event.guardTypeList));
  }

  Future<List<GuardType>> _getList(int page) async {
    return guardRepository.getGuardType(limit: pageSize, page: page, search: search, isActive: selectStatus?.value);
  }

  void _onSearchGuardType(SearchGuardType event, Emitter<PaginationListState<GuardType>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchGuardType());
    });
  }

  Future<void> _performSearch(DebouncedSearchGuardType event, Emitter<PaginationListState<GuardType>> emit) async {
    try {
      emit(state.copyWith(loading: true, data: [], error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _changeStatusEvent(ChangeStatusEvent event, Emitter<PaginationListState<GuardType>> emit) {
    if (!event.selectStatus.isNullOrEmpty) {
      selectStatus =
          ActiveStatus.values.firstWhereOrNull(
            (element) => element.getLocalizedValue() == event.selectStatus,
          ) ??
          ActiveStatus.all;
      add(const DebouncedSearchGuardType());
    }
  }

  FutureOr<void> _onClearGuardTypeFilters(
    ClearGuardTypeFilters event,
    Emitter<PaginationListState<GuardType>> emit,
  ) {
    selectStatus = ActiveStatus.all;
    add(const DebouncedSearchGuardType());
  }
}
