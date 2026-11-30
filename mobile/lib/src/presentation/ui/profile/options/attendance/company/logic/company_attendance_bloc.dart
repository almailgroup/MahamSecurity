import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/attendance_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';

import '../../../../../../../core/core.dart';
import '../../../../../../../localization/generated/l10n.dart';
import '../../../../../../../utils/enum.dart';
import 'company_attendance_event.dart';

base class CompanyAttendanceBloc extends PaginationListBloc<AttendanceResponse> {
  CompanyAttendanceBloc(
    super.initialState, {
    required this.attendanceRepository,
    required this.companyRepository,
    required this.loadingHandler,
    required this.guardRepository,
    required this.userRepository,
    this.filterByAssigneeType = false,
    this.employeesOnly = false,
    this.initialSite,
  }) {
    on<DebouncedSearchAttendanceList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<GetSiteList>(_getSiteList);
    on<GetGuardList>(_getGuardList);
    on<ClearAttendanceFilters>(_onClearFilters);
    on<ChangeAttendanceWorkforce>(_onChangeWorkforce);
    on<ExportAttendanceListEvent>(_exportAttendanceList);
    selectSite = initialSite;
    assigneeUserType = UserType.guard.value;
  }

  final CompanyRepository companyRepository;
  final AttendanceRepository attendanceRepository;
  final GuardRepository guardRepository;
  final UserRepository userRepository;
  final LoadingHandler loadingHandler;
  final SiteData? initialSite;
  final bool filterByAssigneeType;
  final bool employeesOnly;
  int assigneeUserType = UserType.guard.value;
  String? fromDate;
  String? toDate;
  List<SiteData>? siteList;
  SiteData? selectSite;
  List<GuardResponseData>? guardList;
  GuardResponseData? selectGuard;
  String? selectStatusFilter;

  /// fetch attendance  list
  @override
  Future<List<AttendanceResponse>> fetchListData(int page) => _getList(page);

  Future<List<AttendanceResponse>> _getList(int page) async {
    int? statusParam;
    String? checkInTimingParam;

    if (selectStatusFilter != null && selectStatusFilter != AppLocalizations.current.all) {
      if (selectStatusFilter == AppLocalizations.current.attendanceApprovalAbsent) {
        statusParam = 2;
      } else if (selectStatusFilter == AppLocalizations.current.leave) {
        statusParam = 3;
      } else if (selectStatusFilter == AppLocalizations.current.onTimeGuards) {
        checkInTimingParam = 'onTime';
      } else if (selectStatusFilter == AppLocalizations.current.lateCheckins) {
        checkInTimingParam = 'late';
      }
    }

    return attendanceRepository.companyAttendanceList(
      request: CommonQueryParams(
        limit: pageSize,
        page: page,
        siteId: selectSite?.id,
        fromDate: fromDate,
        toDate: toDate,
        guardId: selectGuard?.id,
        status: statusParam,
        checkInTiming: checkInTimingParam,
        assigneeUserType: filterByAssigneeType ? assigneeUserType : null,
      ),
    );
  }

  bool get isFilterApplied {
    return fromDate != null ||
        toDate != null ||
        (selectSite != null && selectSite?.id != initialSite?.id) ||
        selectGuard != null ||
        (selectStatusFilter != null && selectStatusFilter != AppLocalizations.current.all);
  }

  FutureOr<void> _onClearFilters(ClearAttendanceFilters event, Emitter<PaginationListState<AttendanceResponse>> emit) {
    fromDate = null;
    toDate = null;
    selectSite = initialSite;
    selectGuard = null;
    selectStatusFilter = null;
    add(const DebouncedSearchAttendanceList());
  }

  void _onChangeWorkforce(ChangeAttendanceWorkforce event, Emitter<PaginationListState<AttendanceResponse>> emit) {
    if (!filterByAssigneeType || assigneeUserType == event.assigneeUserType) return;
    assigneeUserType = event.assigneeUserType;
    selectGuard = null;
    add(const DebouncedSearchAttendanceList());
  }

  Future<void> _getSiteList(GetSiteList event, Emitter<PaginationListState<AttendanceResponse>> emit) async {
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

  Future<void> _getGuardList(GetGuardList event, Emitter<PaginationListState<AttendanceResponse>> emit) async {
    try {
      final result = await processRequest(() => guardRepository.getGuardList(page: 0));
      if (result != null) {
        guardList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _performSearch(
    DebouncedSearchAttendanceList event,
    Emitter<PaginationListState<AttendanceResponse>> emit,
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

  FutureOr<void> _onApplyFilterEvent(OnApplyFilterEvent event, Emitter<PaginationListState<AttendanceResponse>> emit) {
    selectSite = event.selectSite;
    selectGuard = event.selectGuard;
    if (event.fromDate != null) {
      if (event.fromDate!.isEmpty) {
        fromDate = null;
      } else {
        fromDate = event.fromDate;
      }
    }
    if (event.toDate != null) {
      if (event.toDate!.isEmpty) {
        toDate = null;
      } else {
        toDate = event.toDate;
      }
    }
    final status = event.selectStatus?.trim();
    if (status == null || status.isEmpty || status == AppLocalizations.current.all) {
      selectStatusFilter = null;
    } else {
      selectStatusFilter = status;
    }

    add(const DebouncedSearchAttendanceList());
  }

  Future<void> _exportAttendanceList(
    ExportAttendanceListEvent event,
    Emitter<PaginationListState<AttendanceResponse>> emit,
  ) async {
    event.onStart();
    try {
      int? statusParam;
      String? checkInTimingParam;

      if (selectStatusFilter != null && selectStatusFilter != AppLocalizations.current.all) {
        if (selectStatusFilter == AppLocalizations.current.attendanceApprovalAbsent) {
          statusParam = 2;
        } else if (selectStatusFilter == AppLocalizations.current.leave) {
          statusParam = 3;
        } else if (selectStatusFilter == AppLocalizations.current.onTimeGuards) {
          checkInTimingParam = 'onTime';
        } else if (selectStatusFilter == AppLocalizations.current.lateCheckins) {
          checkInTimingParam = 'late';
        }
      }

      final queryParams = {
        if (selectSite != null) 'siteId': selectSite?.id,
        if (fromDate != null) 'fromDate': fromDate,
        if (toDate != null) 'toDate': toDate,
        if (selectGuard != null) 'guardId': selectGuard?.id,
        if (filterByAssigneeType) 'assigneeUserType': assigneeUserType,
        'status': ?statusParam,
        'checkInTiming': ?checkInTimingParam,
        'exportType': event.exportType,
      };

      final exportService = DependencyHelper.instance<ExportService>();
      final type = event.exportType == 1 ? ExportType.excel : ExportType.pdf;

      final filePath = await exportService.downloadFile(
        endpoint: '/attendance/daily-attendance/export-list',
        queryParameters: queryParams,
        fileNamePrefix: 'attendance-list-report',
        exportType: type,
      );
      event.onStop();
      event.onSuccess(filePath);
    } catch (error, stackTrace) {
      event.onStop();
      handleError(error, stackTrace);
    }
  }
}
