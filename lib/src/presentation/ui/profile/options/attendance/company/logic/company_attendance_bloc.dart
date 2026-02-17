import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/attendance_repository.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';

import '../../../../../../../data/services/network/response/response.dart';
import 'company_attendance_event.dart';

base class CompanyAttendanceBloc extends PaginationListBloc<AttendanceResponse> {
  CompanyAttendanceBloc(
    super.initialState, {
    required this.attendanceRepository,
    required this.companyRepository,
    required this.loadingHandler,
    required this.guardRepository,
  }) {
    on<DebouncedSearchAttendanceList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<GetSiteList>(_getSiteList);
    on<GetGuardList>(_getGuardList);
    on<ClearAttendanceFilters>(_onClearFilters);
  }

  final CompanyRepository companyRepository;
  final AttendanceRepository attendanceRepository;
  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;
  String? fromDate;
  String? toDate;
  List<SiteData>? siteList;
  SiteData? selectSite;
  List<GuardResponseData>? guardList;
  GuardResponseData? selectGuard;

  /// fetch attendance  list
  @override
  Future<List<AttendanceResponse>> fetchListData(int page) => _getList(page);

  Future<List<AttendanceResponse>> _getList(int page) async {
    return attendanceRepository.companyAttendanceList(
      request: CommonQueryParams(
        limit: pageSize,
        page: page,
        siteId: selectSite?.id,
        fromDate: fromDate,
        toDate: toDate,
        guardId: selectGuard?.id,
      ),
    );
  }

  bool get isFilterApplied {
    return fromDate != null || toDate != null || selectSite != null || selectGuard != null;
  }

  FutureOr<void> _onClearFilters(ClearAttendanceFilters event, Emitter<PaginationListState<AttendanceResponse>> emit) {
    fromDate = null;
    toDate = null;
    selectSite = null;
    selectGuard = null;

    add(const DebouncedSearchAttendanceList());
  }

  Future<void> _getSiteList(GetSiteList event, Emitter<PaginationListState<AttendanceResponse>> emit) async {
    try {
      final result = await processRequest(companyRepository.getSiteList);
      if (result != null) {
        siteList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _getGuardList(GetGuardList event, Emitter<PaginationListState<AttendanceResponse>> emit) async {
    try {
      final result = await processRequest(guardRepository.getGuardList);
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
      emit(state.copyWith(loading: true, error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(OnApplyFilterEvent event, Emitter<PaginationListState<AttendanceResponse>> emit) {
    if (!event.selectSite.isNullOrEmpty) {
      selectSite = siteList?.firstWhereOrNull((element) => element.name == event.selectSite);
    }
    if (!event.selectGuard.isNullOrEmpty) {
      selectGuard = guardList?.firstWhereOrNull((element) => element.name == event.selectGuard);
    }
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

    add(const DebouncedSearchAttendanceList());
  }
}
