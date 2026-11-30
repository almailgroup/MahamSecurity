import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/selfie_reminder_setting_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/setting_repository.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_state.dart';
import 'package:security_saas/src/utils/enum.dart';

base class GuardListBloc extends PaginationListBloc<GuardResponseData> {
  GuardListBloc(
    super.initialState, {
    required this.guardRepository,
    required this.companyRepository,
    required this.settingRepository,
    required this.userRepository,
    required this.loadingHandler,
    this.initialSite,
  }) {
    on<DeleteGuardList>(onDeleteGuard);
    on<ActiveDeActiveGuardList>(activeInactiveGuard);
    on<SearchGuardList>(_onSearchGuardList);
    on<DebouncedSearchGuardList>(_performSearch);
    on<ChangeStatusEvent>(_changeStatusEvent);
    on<FilterGuardList>(_onFilterGuardList);
    on<ClearGuardFilters>(_onClearFilters);
    on<SendSelfieReminderEvent>(_onSendSelfieReminder);
    on<SendManualNotificationEvent>(_onSendManualNotification);
    on<GetFilterData>(_onGetFilterData);
    siteId = initialSite?.id;
  }

  final GuardRepository guardRepository;
  final CompanyRepository companyRepository;
  final SettingRepository settingRepository;
  final UserRepository userRepository;
  final LoadingHandler loadingHandler;
  final SiteData? initialSite;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;
  String? siteId;
  String? guardTypeId;
  List<SiteData> siteList = [];
  List<GuardType> guardTypeList = [];
  SelfieReminderSettingModel? selfieReminderSettings;
  bool isExpire = false;

  bool isSelfieVerificationEnabled(GuardResponseData data, [SelfieReminderSettingModel? settings]) {
    final resolved = settings ?? _settingsFromState ?? selfieReminderSettings;
    if (resolved == null) return false;
    final targetSiteId = data.effectiveSiteId;
    final override = resolved.siteOverrides?.firstWhereOrNull((s) => s.siteId == targetSiteId);
    final siteEnabled = override?.selfieReminderEnabled;
    if (siteEnabled != null) return siteEnabled;
    return resolved.selfieReminderEnabled ?? false;
  }

  SelfieReminderSettingModel? get _settingsFromState {
    final current = state;
    return current is GuardListState ? current.selfieReminderSettings : null;
  }

  bool get isFilterApplied {
    return selectStatus != ActiveStatus.all || siteId != initialSite?.id || guardTypeId != null || isExpire;
  }

  FutureOr<void> _onGetFilterData(GetFilterData event, Emitter<PaginationListState<GuardResponseData>> emit) async {
    await getFilterData();
    final current = state;
    if (current is GuardListState) {
      emit(current.copyWith(selfieReminderSettings: selfieReminderSettings));
      return;
    }
    emit(
      GuardListState(
        data: List<GuardResponseData>.from(current.data),
        loading: current.loading,
        reachAtEnd: current.reachAtEnd,
        error: current.error,
        selfieReminderSettings: selfieReminderSettings,
      ),
    );
  }

  UserType? get _loggedInUserType => UserType.fromValue(userRepository.getCurrentUser()?.userType);

  bool get _shouldFetchSiteList => _loggedInUserType?.showsSiteFilterInLists ?? false;

  bool get _shouldFetchSelfieReminderSettings => _loggedInUserType?.showsSelfieReminderSettings ?? false;

  bool get _selfieSettingSkipsPermission {
    final type = _loggedInUserType;
    if (type == UserType.company) return true;
    if (type != UserType.companyRole) return false;
    return userRepository.rolePermissionList.contains(RolePermissionEnum.employeeList.key);
  }

  Future<void> getFilterData() async {
    final shouldFetchSites = _shouldFetchSiteList;
    final shouldFetchSelfieSettings = _shouldFetchSelfieReminderSettings;
    final guardTypesLoaded = guardTypeList.isNotEmpty;
    final sitesLoaded = !shouldFetchSites || siteList.isNotEmpty;
    final selfieSettingsLoaded = !shouldFetchSelfieSettings || selfieReminderSettings != null;
    if (guardTypesLoaded && sitesLoaded && selfieSettingsLoaded) return;

    try {
      await processRequest(() async {
        if (!guardTypesLoaded) {
          guardTypeList = await guardRepository.getGuardType(page: 0, limit: 0);
        }
        if (shouldFetchSites && siteList.isEmpty) {
          siteList = await companyRepository.getSiteList(page: 0, limit: 0);
        }
        if (shouldFetchSelfieSettings && selfieReminderSettings == null) {
          selfieReminderSettings = await settingRepository.getSelfieReminderSetting(
            isPermission: _selfieSettingSkipsPermission,
          );
        }
      });
    } catch (e) {
      // ignore
    }
  }

  @override
  Future<List<GuardResponseData>> fetchListData(int page) => _getList(page);

  Future<List<GuardResponseData>> _getList(int page) async {
    final isSiteUser = _loggedInUserType == UserType.siteSupervisor;
    return guardRepository.getGuardList(
      limit: pageSize,
      page: page,
      search: search,
      isActive: selectStatus?.value,
      siteId: isSiteUser ? null : siteId,
      guardTypeId: guardTypeId,
      isExpire: isExpire ? 1 : null,
    );
  }

  Future<void> onDeleteGuard(DeleteGuardList event, Emitter<PaginationListState<GuardResponseData>> emit) async {
    try {
      await processRequest(
        () => guardRepository.deleteGuard(guardId: event.id).then((value) => RefreshIndicatorMode.refresh),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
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

  void _onSearchGuardList(SearchGuardList event, Emitter<PaginationListState<GuardResponseData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchGuardList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchGuardList event,
    Emitter<PaginationListState<GuardResponseData>> emit,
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

  FutureOr<void> _changeStatusEvent(ChangeStatusEvent event, Emitter<PaginationListState<GuardResponseData>> emit) {
    if (!event.selectStatus.isNullOrEmpty) {
      selectStatus =
          ActiveStatus.values.firstWhereOrNull(
            (element) =>
                element.title ==
                ActiveStatus.values.firstWhere((element) => element.getLocalizedValue() == event.selectStatus).title,
          ) ??
          ActiveStatus.all;
      add(const DebouncedSearchGuardList());
    }
  }

  FutureOr<void> _onFilterGuardList(FilterGuardList event, Emitter<PaginationListState<GuardResponseData>> emit) {
    siteId = event.siteId;
    guardTypeId = event.guardTypeId;
    isExpire = event.isExpire ?? false;
    if (event.selectStatus.isNullOrEmpty || event.selectStatus == ActiveStatus.all.getLocalizedValue()) {
      selectStatus = ActiveStatus.all;
    } else {
      selectStatus =
          ActiveStatus.values.firstWhereOrNull((element) => element.getLocalizedValue() == event.selectStatus) ??
          ActiveStatus.all;
    }
    add(const DebouncedSearchGuardList());
  }

  FutureOr<void> _onClearFilters(ClearGuardFilters event, Emitter<PaginationListState<GuardResponseData>> emit) {
    selectStatus = ActiveStatus.all;
    siteId = initialSite?.id;
    guardTypeId = null;
    isExpire = false;
    add(const DebouncedSearchGuardList());
  }

  FutureOr<void> _onSendSelfieReminder(SendSelfieReminderEvent event, Emitter<PaginationListState<GuardResponseData>> emit) async {
    try {
      await processRequest(
        () => guardRepository.sendSelfieReminder(guardId: event.guardId),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _onSendManualNotification(SendManualNotificationEvent event, Emitter<PaginationListState<GuardResponseData>> emit) async {
    try {
      await processRequest(
        () => guardRepository.sendManualNotification(guardId: event.guardId),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
