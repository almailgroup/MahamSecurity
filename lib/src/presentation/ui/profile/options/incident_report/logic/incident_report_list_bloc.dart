import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/logic/incident_report_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class IncidentReportListBloc extends PaginationListBloc<IncidentReportResponseData> {
  IncidentReportListBloc(
    super.initialState, {
    required this.taskRepository,
    required this.loadingHandler,
    required this.userRepository,
    required this.companyRepository,
    required this.guardRepository,
    this.initialSite,
  }) {
    on<DeleteIncidentReport>(_onDeleteIncidentReport);
    on<ChangeIncidentReportType>(_onChangeIncidentReportType);
    on<SearchIncidentReportList>(_onSearchIncidentReportList);
    on<DebouncedSearchIncidentReportList>(_performSearch);
    on<OnApplyIncidentReportFilterEvent>(_onApplyFilterEvent);
    on<GetIncidentReportSiteList>(_getSiteList);
    on<GetIncidentReportGuardList>(_getGuardList);
    on<ClearIncidentReportFilters>(_onClearFilters);
    on<ExportIncidentReportListEvent>(_exportIncidentReportList);

    selectSite = initialSite;
  }

  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;
  final UserRepository userRepository;
  final CompanyRepository companyRepository;
  final GuardRepository guardRepository;
  final SiteData? initialSite;

  Timer? _debounce;
  int? reportType;
  String? search;
  String? selectStatus;
  List<SiteData>? siteList;
  SiteData? selectSite;
  List<GuardResponseData>? guardList;
  GuardResponseData? selectGuard;
  String? startDate;
  String? endDate;

  bool get isCompanyUser {
    final userData = userRepository.getCurrentUser();
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    return userType == UserType.company;
  }

  bool get isCompanyView {
    final userData = userRepository.getCurrentUser();
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    return userType == UserType.company || userType == UserType.companyRole;
  }

  bool get isSiteUser {
    final userData = userRepository.getCurrentUser();
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    return userType == UserType.siteSupervisor;
  }

  int get effectiveReportType {
    if (reportType != null) return reportType!;
    return isSiteUser ? UserType.siteSupervisor.value : UserType.siteManagement.value;
  }

  bool get isFilterApplied {
    return search?.isNotEmpty == true ||
        selectStatus != null ||
        (selectSite != null && selectSite?.id != initialSite?.id) ||
        selectGuard != null ||
        startDate != null ||
        endDate != null;
  }

  @override
  Future<List<IncidentReportResponseData>> fetchListData(int page) => _getList(page);

  Future<List<IncidentReportResponseData>> _getList(int page) async {
    final userData = userRepository.getCurrentUser();
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final requestReportType = switch (userType) {
      UserType.guard => null,
      UserType.company || UserType.companyRole || UserType.siteSupervisor => effectiveReportType,
      _ => null,
    };
    final isEmployeeTab = requestReportType == UserType.guard.value;
    if (userType == UserType.company || userType == UserType.companyRole || userType == UserType.siteSupervisor) {
      return taskRepository.getIncidentReportList(
        page: page,
        reportType: requestReportType,
        search: search,
        status: selectStatus,
        siteId: (!isEmployeeTab || initialSite != null) ? selectSite?.id : null,
        guardId: isEmployeeTab ? selectGuard?.id : null,
        fromDate: startDate,
        toDate: endDate,
      );
    }

    return taskRepository.getIncidentReportList(
      page: page,
      reportType: requestReportType,
      siteId: initialSite != null ? selectSite?.id : null,
    );
  }
  //   return taskRepository.getIncidentReportList(
  //     page: page,
  //     reportType: requestReportType,
  //     search: search,
  //     status: selectStatus,
  //     siteId: initialSite != null ? selectSite?.id : null,
  //     guardId: isSiteTab ? null : selectGuard?.id,
  //     fromDate: startDate,
  //     toDate: endDate,
  //   );
  // }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final list = List<IncidentReportResponseData>.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  Future<void> _onDeleteIncidentReport(
    DeleteIncidentReport event,
    Emitter<PaginationListState<IncidentReportResponseData>> emit,
  ) async {
    try {
      final result = await processRequest(
        () => taskRepository.deleteIncidentReport(incidentReportId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (result ?? false) {
        deleteData(emit, event.id);
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _onChangeIncidentReportType(
    ChangeIncidentReportType event,
    Emitter<PaginationListState<IncidentReportResponseData>> emit,
  ) {
    if (reportType != event.reportType) {
      reportType = event.reportType;
      if (reportType == UserType.guard.value) {
        if (initialSite == null) {
          selectSite = null;
        }
      } else {
        selectGuard = null;
      }
      if (isCompanyView || userRepository.getCurrentUser()?.userType == UserType.siteSupervisor.value) {
        add(const DebouncedSearchIncidentReportList());
      } else {
        add(const RefreshPaginationList());
      }
    }
  }

  void _onSearchIncidentReportList(
    SearchIncidentReportList event,
    Emitter<PaginationListState<IncidentReportResponseData>> emit,
  ) {
    search = event.query.trim();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchIncidentReportList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchIncidentReportList event,
    Emitter<PaginationListState<IncidentReportResponseData>> emit,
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
    OnApplyIncidentReportFilterEvent event,
    Emitter<PaginationListState<IncidentReportResponseData>> emit,
  ) {
    selectStatus = event.selectStatus.isNullOrEmpty ? null : event.selectStatus;
    selectSite = event.selectSite.isNullOrEmpty
        ? null
        : siteList?.firstWhereOrNull((e) => e.nameWithEmail == event.selectSite || e.name == event.selectSite);
    selectGuard = event.selectGuard.isNullOrEmpty
        ? null
        : guardList?.firstWhereOrNull((e) => e.nameWithEmail == event.selectGuard || e.name == event.selectGuard);
    startDate = event.fromDate;
    endDate = event.toDate;
    add(const DebouncedSearchIncidentReportList());
  }

  FutureOr<void> _onClearFilters(
    ClearIncidentReportFilters event,
    Emitter<PaginationListState<IncidentReportResponseData>> emit,
  ) {
    search = null;
    selectStatus = null;
    selectSite = initialSite;
    selectGuard = null;
    startDate = null;
    endDate = null;
    add(const DebouncedSearchIncidentReportList());
  }

  Future<void> _getSiteList(
    GetIncidentReportSiteList event,
    Emitter<PaginationListState<IncidentReportResponseData>> emit,
  ) async {
    if (!isCompanyView) return;
    try {
      final result = await processRequest(() => companyRepository.getSiteList(page: 0, limit: 0));
      if (result != null) {
        siteList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _getGuardList(
    GetIncidentReportGuardList event,
    Emitter<PaginationListState<IncidentReportResponseData>> emit,
  ) async {
    if (!isCompanyView && !isSiteUser) return;
    try {
      final result = await processRequest(() => guardRepository.getGuardList(page: 0));
      if (result != null) {
        guardList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _exportIncidentReportList(
    ExportIncidentReportListEvent event,
    Emitter<PaginationListState<IncidentReportResponseData>> emit,
  ) async {
    event.onStart();
    try {
      final requestReportType = effectiveReportType;
      final isEmployeeTab = requestReportType == UserType.guard.value;

      final Map<String, dynamic> queryParams = {
        'reportType': requestReportType,
        if (search?.isNotEmpty == true) 'search': search,
        if (selectStatus != null) 'status': selectStatus,
        if ((!isEmployeeTab || initialSite != null) && selectSite?.id != null) 'siteId': selectSite!.id,
        if (isEmployeeTab && selectGuard?.id != null) 'guardId': selectGuard!.id,
        if (startDate != null) 'fromDate': startDate,
        if (endDate != null) 'toDate': endDate,
        'exportType': event.exportType,
      };
      final exportService = DependencyHelper.instance<ExportService>();
      final filePath = await exportService.downloadFile(
        endpoint: '/incident-report/export-incident-reports',
        queryParameters: queryParams,
        fileNamePrefix: 'incident-report-list',
        exportType: ExportType.values.firstWhere((element) => element.value == event.exportType),
      );
      event.onSuccess(filePath);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {
      event.onStop();
    }
  }
}
