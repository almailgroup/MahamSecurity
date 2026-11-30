import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'shifting_list_event.dart';

base class ShiftingListBloc extends PaginationListBloc<ShiftingModel> {
  ShiftingListBloc(
    super.initialState, {
    required this.companyRepository,
    required this.loadingHandler,
    required this.userRepository,
    SiteData? initialSite,
  }) {
    on<DeleteShifting>(_deleteShiftingList);
    on<UpdateShifting>(_updateShiftingList);
    on<SearchShiftingList>(_onSearchShiftingList);
    on<DebouncedSearchShiftingList>(_performSearch);
    on<ChangeStatusEvent>(_changeStatusEvent);
    on<ClearShiftingFilters>(_onClearFilters);
    on<GetShiftingFilterData>(_onGetFilterData);
    final userType = UserType.fromValue(userRepository.getCurrentUser()?.userType);
    this.initialSite = initialSite;
    siteId = userType == UserType.siteSupervisor ? userRepository.getCurrentUser()?.id : initialSite?.id;
  }

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;
  final UserRepository userRepository;
  Timer? _debounce;
  String? search;
  String? siteId;
  ActiveStatus? selectStatus = ActiveStatus.all;
  List<SiteData> siteList = [];
  SiteData? initialSite;

  bool get isFilterApplied => selectStatus != ActiveStatus.all || siteId != initialSite?.id;

  @override
  Future<List<ShiftingModel>> fetchListData(int page) => _getList(page);

  Future<List<ShiftingModel>> _getList(int page) async {
    return companyRepository.getShiftingList(
      limit: pageSize,
      page: page,
      search: search,
      isActive: selectStatus?.value,
      siteId: siteId,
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

  void _performSearch(DebouncedSearchShiftingList event, Emitter<PaginationListState<ShiftingModel>> emit) {
    emit(state.copyWith(loading: true, data: const [], reachAtEnd: false));
    add(const FetchPaginationList());
  }

  FutureOr<void> _changeStatusEvent(ChangeStatusEvent event, Emitter<PaginationListState<ShiftingModel>> emit) {
    if (event.selectStatus.isNullOrEmpty || event.selectStatus == ActiveStatus.all.getLocalizedValue()) {
      selectStatus = ActiveStatus.all;
    } else {
      selectStatus =
          ActiveStatus.values.firstWhereOrNull((element) => element.getLocalizedValue() == event.selectStatus) ??
          ActiveStatus.all;
    }
    
    if (event.selectSite != null) {
      if (event.selectSite!.isEmpty) {
        siteId = null;
      } else {
        siteId = siteList.firstWhereOrNull((element) => element.name == event.selectSite)?.id;
      }
    }

    add(const DebouncedSearchShiftingList());
  }

  FutureOr<void> _onClearFilters(ClearShiftingFilters event, Emitter<PaginationListState<ShiftingModel>> emit) {
    selectStatus = ActiveStatus.all;
    siteId = initialSite?.id;
    add(const DebouncedSearchShiftingList());
  }
  
  UserType? get _loggedInUserType => UserType.fromValue(userRepository.getCurrentUser()?.userType);
  bool get _shouldFetchSiteList => _loggedInUserType?.showsSiteFilterInLists ?? false;

  Future<void> getFilterData() async {
    final shouldFetchSites = _shouldFetchSiteList;
    final sitesLoaded = !shouldFetchSites || siteList.isNotEmpty;
    if (sitesLoaded) return;

    try {
      await processRequest(() async {
        if (shouldFetchSites && siteList.isEmpty) {
          siteList = await companyRepository.getSiteList(page: 0, limit: 0);
        }
      });
    } catch (e) {
      // ignore
    }
  }

  FutureOr<void> _onGetFilterData(GetShiftingFilterData event, Emitter<PaginationListState<ShiftingModel>> emit) async {
    await getFilterData();
    emit(state.copyWith(data: List.from(state.data)));
  }
}
