import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'create_site_list_event.dart';

base class CreateSiteListBloc extends PaginationListBloc<SiteData> {
  CreateSiteListBloc(super.initialState, {required this.companyRepository, required this.loadingHandler}) {
    on<DeleteSiteList>(_deleteSiteList);
    on<ActiveDeActiveSiteList>(_activeInactiveSite);
    on<SearchSite>(_onSearchSiteData);
    on<DebouncedSearchSite>(_performSearch);
    on<ChangeStatusEvent>(_changeStatusEvent);
    on<ClearSiteFilters>(_onClearFilters);
  }

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;

  bool get isFilterApplied => selectStatus != ActiveStatus.all;

  @override
  Future<List<SiteData>> fetchListData(int page) => _getList(page);

  Future<List<SiteData>> _getList(int page) async {
    return companyRepository.getSiteList(limit: pageSize, page: page, search: search, isActive: selectStatus?.value);
  }

  Future<void> _activeInactiveSite(ActiveDeActiveSiteList event, Emitter<PaginationListState<SiteData>> emit) async {
    try {
      await processRequest(
        () => companyRepository.activeInactiveSite(siteId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      activeDeActiveSite(emit, event.id, event.index);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _deleteSiteList(DeleteSiteList event, Emitter<PaginationListState<SiteData>> emit) async {
    try {
      await processRequest(
        () => companyRepository.deleteSites(siteId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<SiteData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  void activeDeActiveSite(Emitter<PaginationListState> emit, String id, int index) {
    final List<SiteData> list = List.from(state.data);
    list[index] = list[index].copyWith(
      isActive:
          list[index].isActive == ActiveStatus.active.value ? ActiveStatus.inactive.value : ActiveStatus.active.value,
    );
    emit(state.copyWith(data: list));
  }

  void _onSearchSiteData(SearchSite event, Emitter<PaginationListState<SiteData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchSite());
    });
  }

  Future<void> _performSearch(DebouncedSearchSite event, Emitter<PaginationListState<SiteData>> emit) async {
    try {
      emit(const PaginationListState.loading(loading: true));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _changeStatusEvent(ChangeStatusEvent event, Emitter<PaginationListState<SiteData>> emit) {
    if (event.selectStatus.isNullOrEmpty || event.selectStatus == ActiveStatus.all.getLocalizedValue()) {
      selectStatus = ActiveStatus.all;
    } else {
      selectStatus =
          ActiveStatus.values.firstWhereOrNull((element) => element.getLocalizedValue() == event.selectStatus) ??
          ActiveStatus.all;
    }
    add(const DebouncedSearchSite());
  }

  FutureOr<void> _onClearFilters(ClearSiteFilters event, Emitter<PaginationListState<SiteData>> emit) {
    selectStatus = ActiveStatus.all;
    add(const DebouncedSearchSite());
  }
}
