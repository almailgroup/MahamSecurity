import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class ScheduleListBloc extends PaginationListBloc<ScheduleResponseData> {
  ScheduleListBloc(
    super.initialState, {
    required this.companyRepository,
    required this.loadingHandler,
    required this.guardRepository,
    required this.siteSupervisorRepository,
    required this.userRepository,
    this.initialSite,
    this.filterByAssigneeType = false,
  }) {
    on<DeleteScheduleList>(_onDeleteSchedule);
    on<CancelScheduleList>(_onCancelSchedule);
    on<SearchScheduleList>(_onSearchScheduleList);
    on<DebouncedSearchScheduleList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<ClearScheduleFilters>(_onClearFilters);
    on<GetSiteList>(_getSiteList);
    on<GetGuardList>(_getGuardList);
    on<GetSiteSupervisorFilterList>(_getSiteSupervisorFilterList);
    on<ChangeScheduleWorkforceTab>(_onChangeWorkforceTab);
    selectSite = _isSiteUser ? _siteUserSite : initialSite;
  }

  final CompanyRepository companyRepository;
  final GuardRepository guardRepository;
  final SiteSupervisorRepository siteSupervisorRepository;
  final UserRepository userRepository;
  final LoadingHandler loadingHandler;
  final SiteData? initialSite;
  final bool filterByAssigneeType;
  int assigneeUserType = UserType.guard.value;
  Timer? _debounce;
  String? search;
  CancelStatus? selectStatus = CancelStatus.all;
  List<SiteData>? siteList;
  SiteData? selectSite;
  List<GuardResponseData>? guardList;
  List<GuardResponseData> siteSupervisorFilterList = [];
  Map<String, List<String>> siteSupervisorSiteIds = {};
  GuardResponseData? selectGuard;
  String? fromDate;
  String? toDate;

  UserType? get _loggedInUserType => UserType.fromValue(userRepository.getCurrentUser()?.userType);

  bool get _isSiteUser => _loggedInUserType == UserType.siteSupervisor;

  SiteData? get _siteUserSite {
    if (!_isSiteUser) return null;
    final user = userRepository.getCurrentUser();
    if (user?.id == null) return null;
    return SiteData(id: user!.id!, name: user.name, email: user.email, isActive: user.isActive);
  }

  bool get isFilterApplied {
    return selectStatus != CancelStatus.all ||
        (!_isSiteUser && selectSite != null && selectSite?.id != initialSite?.id) ||
        selectGuard != null ||
        !fromDate.isNullOrEmpty ||
        !toDate.isNullOrEmpty;
  }

  Future<void> _getSiteList(GetSiteList event, Emitter<PaginationListState<ScheduleResponseData>> emit) async {
    final userType = UserType.fromValue(userRepository.getCurrentUser()?.userType);
    if (!(userType?.showsSiteFilterInLists ?? false)) return;

    try {
      final result = await processRequest(() => companyRepository.getSiteList(page: 0, limit: 0));
      if (result != null) {
        siteList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _onDeleteSchedule(
    DeleteScheduleList event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) async {
    try {
      await processRequest(
        () => companyRepository.deleteSchedule(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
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
        event.callback?.call();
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
  Future<List<ScheduleResponseData>> fetchListData(int page) => _getList(page);

  Future<List<ScheduleResponseData>> _getList(int page) async {
    final result = await companyRepository.getScheduleList(
      limit: pageSize,
      page: page,
      search: search,
      isCancel: selectStatus?.value,
      guardId: selectGuard?.id,
      siteId: _isSiteUser ? null : selectSite?.id,
      fromDate: fromDate,
      toDate: toDate,
      assigneeUserType: _isSiteUser ? UserType.guard.value : (filterByAssigneeType ? assigneeUserType : null),
      assignedSchedules: _isSiteUser,
    );
    if (!_isSiteUser) return result;
    return result
        .where((item) => item.assigneeUserType == null || item.assigneeUserType == UserType.guard.value)
        .toList();
  }

  void _onSearchScheduleList(SearchScheduleList event, Emitter<PaginationListState<ScheduleResponseData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchScheduleList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchScheduleList event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) async {
    try {
      emit(const PaginationListState.loading(loading: true));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(
    OnApplyFilterEvent event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) {
    if (event.selectStatus.isNullOrEmpty || event.selectStatus == CancelStatus.all.getLocalizedValue()) {
      selectStatus = CancelStatus.all;
    } else {
      selectStatus = CancelStatus.values.firstWhereOrNull((element) {
        return element.getLocalizedValue() == event.selectStatus;
      });
    }

    if (!_isSiteUser) {
      selectSite = event.selectSite;
    }
    selectGuard = event.selectGuard;

    fromDate = event.fromDate.isNullOrEmpty ? null : event.fromDate;
    toDate = event.toDate.isNullOrEmpty ? null : event.toDate;

    add(const DebouncedSearchScheduleList());
  }

  FutureOr<void> _onClearFilters(ClearScheduleFilters event, Emitter<PaginationListState<ScheduleResponseData>> emit) {
    selectStatus = CancelStatus.all;
    selectSite = _isSiteUser ? _siteUserSite : initialSite;
    selectGuard = null;
    fromDate = null;
    toDate = null;
    add(const DebouncedSearchScheduleList());
  }

  void _onChangeWorkforceTab(
    ChangeScheduleWorkforceTab event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) {
    if (assigneeUserType == event.assigneeUserType) return;
    assigneeUserType = event.assigneeUserType;
    selectGuard = null;
    add(const DebouncedSearchScheduleList());
  }

  Future<void> _getSiteSupervisorFilterList(
    GetSiteSupervisorFilterList event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) async {
    try {
      final result = await processRequest(
        () => siteSupervisorRepository.fetchList(
          page: 0,
          limit: 0,
          isActive: ActiveStatus.active.value,
          isPermission: true,
        ),
      );
      if (result == null) return;
      siteSupervisorFilterList = [
        for (final item in result)
          if (item.id.isNotEmpty)
            GuardResponseData(
              id: item.id,
              name: item.name,
              email: item.email,
              isActive: item.isActive,
              siteId: item.sites.isEmpty ? null : item.sites.first.id,
            ),
      ];
      siteSupervisorSiteIds = {
        for (final item in result)
          if (item.id.isNotEmpty) item.id: item.sites.map((site) => site.id).where((id) => id.isNotEmpty).toList(),
      };
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _getGuardList(GetGuardList event, Emitter<PaginationListState<ScheduleResponseData>> emit) async {
    try {
      final result = await processRequest(() => guardRepository.getGuardList(page: 0));
      if (result != null) {
        guardList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
