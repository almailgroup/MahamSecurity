import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/delivery_model.dart';
import 'package:security_saas/src/data/repository/delivery_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/types/logic/delivery_type_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class DeliveryTypeListBloc extends PaginationListBloc<DeliveryTypeModel> {
  DeliveryTypeListBloc(
    super.initialState, {
    required DeliveryRepository repository,
    required this.loadingHandler,
  }) : _repository = repository {
    on<SearchDeliveryTypeList>(_onSearch);
    on<DebouncedSearchDeliveryTypeList>(_performSearch);
    on<ChangeDeliveryTypeStatusFilter>(_onChangeStatus);
    on<ClearDeliveryTypeFilters>(_onClearFilters);
    on<ToggleDeliveryTypeStatus>(_onToggleStatus);
  }

  final DeliveryRepository _repository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;

  bool get isFilterApplied => selectStatus != null && selectStatus != ActiveStatus.all;

  @override
  Future<List<DeliveryTypeModel>> fetchListData(int page) {
    return _repository.getDeliveryTypes(
      page: page,
      limit: pageSize,
      search: search,
      isActive: selectStatus?.value,
    );
  }

  void _onSearch(SearchDeliveryTypeList event, Emitter<PaginationListState<DeliveryTypeModel>> emit) {
    search = event.query.trim();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchDeliveryTypeList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchDeliveryTypeList event,
    Emitter<PaginationListState<DeliveryTypeModel>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, data: [], error: null));
      final result = await fetchListData(1);
      emit(PaginationListState<DeliveryTypeModel>(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(loading: false, error: error));
    }
  }

  void _onChangeStatus(ChangeDeliveryTypeStatusFilter event, Emitter<PaginationListState<DeliveryTypeModel>> emit) {
    if (event.selectStatus == null || event.selectStatus!.isEmpty) return;
    selectStatus =
        ActiveStatus.values.firstWhereOrNull((element) => element.getLocalizedValue() == event.selectStatus) ??
        ActiveStatus.all;
    add(const DebouncedSearchDeliveryTypeList());
  }

  void _onClearFilters(ClearDeliveryTypeFilters event, Emitter<PaginationListState<DeliveryTypeModel>> emit) {
    selectStatus = ActiveStatus.all;
    add(const DebouncedSearchDeliveryTypeList());
  }

  Future<void> _onToggleStatus(
    ToggleDeliveryTypeStatus event,
    Emitter<PaginationListState<DeliveryTypeModel>> emit,
  ) async {
    try {
      await processRequest(
        () => _repository.toggleDeliveryTypeStatus(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final list = List<DeliveryTypeModel>.from(state.data);
      final item = list[event.index];
      list[event.index] = item.copyWith(
        isActive: item.isActive == ActiveStatus.active.value ? ActiveStatus.inactive.value : ActiveStatus.active.value,
      );
      emit(state.copyWith(data: list));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<bool> saveType({required Map<String, String> title, String? id}) async {
    try {
      await processRequest(
        () {
          final trimmed = {for (final entry in title.entries) entry.key: entry.value.trim()};
          if (id != null && id.isNotEmpty) {
            return _repository.updateDeliveryType(id: id, title: trimmed);
          }
          return _repository.createDeliveryType(title: trimmed);
        },
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      add(const RefreshPaginationList());
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }
}
