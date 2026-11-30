import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/asset_category_model.dart';
import 'package:security_saas/src/data/repository/asset_repository.dart';
import 'package:security_saas/src/data/services/network/request/asset_request.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_category/logic/asset_category_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class AssetCategoryListBloc extends PaginationListBloc<AssetCategoryModel> {
  AssetCategoryListBloc(
    super.initialState, {
    required AssetRepository repository,
    required this.loadingHandler,
  }) : _repository = repository {
    on<SearchAssetCategoryList>(_onSearch);
    on<DebouncedSearchAssetCategoryList>(_performSearch);
    on<ChangeAssetCategoryStatusFilter>(_onChangeStatus);
    on<ClearAssetCategoryFilters>(_onClearFilters);
    on<ToggleAssetCategoryStatus>(_onToggleStatus);
  }

  final AssetRepository _repository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;

  bool get isFilterApplied => selectStatus != null && selectStatus != ActiveStatus.all;

  @override
  Future<List<AssetCategoryModel>> fetchListData(int page) {
    return _repository.getAssetCategoryList(
      page: page,
      limit: pageSize,
      search: search,
      isActive: selectStatus?.value,
    );
  }

  void _onSearch(SearchAssetCategoryList event, Emitter<PaginationListState<AssetCategoryModel>> emit) {
    search = event.query.trim();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchAssetCategoryList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchAssetCategoryList event,
    Emitter<PaginationListState<AssetCategoryModel>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, data: [], error: null));
      final result = await fetchListData(1);
      emit(PaginationListState<AssetCategoryModel>(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(loading: false, error: error));
    }
  }

  void _onChangeStatus(
    ChangeAssetCategoryStatusFilter event,
    Emitter<PaginationListState<AssetCategoryModel>> emit,
  ) {
    if (event.selectStatus == null || event.selectStatus!.isEmpty) return;
    selectStatus =
        ActiveStatus.values.firstWhereOrNull(
          (element) => element.getLocalizedValue() == event.selectStatus,
        ) ??
        ActiveStatus.all;
    add(const DebouncedSearchAssetCategoryList());
  }

  void _onClearFilters(
    ClearAssetCategoryFilters event,
    Emitter<PaginationListState<AssetCategoryModel>> emit,
  ) {
    selectStatus = ActiveStatus.all;
    add(const DebouncedSearchAssetCategoryList());
  }

  Future<void> _onToggleStatus(
    ToggleAssetCategoryStatus event,
    Emitter<PaginationListState<AssetCategoryModel>> emit,
  ) async {
    try {
      await processRequest(
        () => _repository.toggleAssetCategoryStatus(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final list = List<AssetCategoryModel>.from(state.data);
      final item = list[event.index];
      list[event.index] = item.copyWith(
        isActive: item.isActive == ActiveStatus.active.value
            ? ActiveStatus.inactive.value
            : ActiveStatus.active.value,
      );
      emit(state.copyWith(data: list));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<bool> saveCategory({required String title, String? id}) async {
    try {
      await processRequest(
        () {
          final request = CreateAssetCategoryRequest(title: title, id: id);
          if (id != null && id.isNotEmpty) {
            return _repository.updateAssetCategory(request: request);
          }
          return _repository.createAssetCategory(request: request);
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
