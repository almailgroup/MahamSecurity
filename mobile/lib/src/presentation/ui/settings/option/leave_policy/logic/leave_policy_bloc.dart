import 'dart:async';

import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/leave_policy_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/services/network/response/leave_policy_response.dart';

import 'leave_policy_event.dart';
import 'leave_policy_state.dart';

base class LeavePolicyBloc extends PaginationListBloc<CustomLeavePolicy> with HydratedMixin {
  final CompanyRepository companyRepository;
  final LoadingHandler? loadingHandler;
  Timer? _debounce;

  LeavePolicyBloc({
    required this.companyRepository,
    this.loadingHandler,
  }) : super(const LeavePolicyState()) {
    hydrate();
    on<SearchPoliciesEvent>(_onSearchPolicies);
    on<FilterPoliciesEvent>(_onFilterPolicies);
  }

  @override
  Future<void> onRefreshPaginationList(
    RefreshPaginationList event,
    Emitter<PaginationListState<CustomLeavePolicy>> emit,
  ) async {
    final customState = state as LeavePolicyState;
    emit(LeavePolicyState(
      loading: true,
      search: customState.search,
      leaveYearType: customState.leaveYearType,
      reachAtEnd: false,
    ));
    add(const FetchPaginationList());
  }

  @override
  Future<List<CustomLeavePolicy>> fetchListData(int page) async {
    final customState = state as LeavePolicyState;
    final response = await companyRepository.getLeavePolicies(
      page: page,
      limit: pageSize,
      search: customState.search.trim().isEmpty ? null : customState.search.trim(),
      leaveYearType: customState.leaveYearType,
    );
    return response.map(CustomLeavePolicy.fromApi).toList();
  }

  void _onSearchPolicies(SearchPoliciesEvent event, Emitter<PaginationListState<CustomLeavePolicy>> emit) {
    final customState = state as LeavePolicyState;
    emit(customState.copyWith(search: event.query));
    if (_debounce?.isActive ?? false) _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const RefreshPaginationList());
    });
  }

  void _onFilterPolicies(FilterPoliciesEvent event, Emitter<PaginationListState<CustomLeavePolicy>> emit) {
    final customState = state as LeavePolicyState;
    emit(customState.copyWith(
      leaveYearType: event.leaveYearType,
      clearLeaveYearType: event.leaveYearType == null,
    ));
    add(const RefreshPaginationList());
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }

  @override
  PaginationListState<CustomLeavePolicy>? fromJson(Map<String, dynamic> json) {
    try {
      if (json['data'] != null) {
        final data = (json['data'] as List)
            .map((e) => CustomLeavePolicy.fromApi(LeavePolicyData.fromJson(e as Map<String, dynamic>)))
            .toList();
        return (state as LeavePolicyState).copyWith(data: data);
      }
    } catch (_) {}
    return null;
  }

  @override
  Map<String, dynamic>? toJson(PaginationListState<CustomLeavePolicy> state) {
    final customState = state as LeavePolicyState;
    if (customState.search.isNotEmpty || customState.leaveYearType != null) {
      clear();
      return null;
    }
    return {
      'data': state.data.map((e) => {
        '_id': e.id,
        'policyName': e.policyName,
        'leaveYearType': e.leaveYearType == 'Calendar year'
            ? 'calendar'
            : e.leaveYearType == 'Financial year'
                ? 'financial'
                : 'anniversary',
        'applicableFor': e.applicableFor,
        'financialYearStart': _getIsoStartDate(e.startDate),
        'leaveTypes': e.leaveTypes.map((t) => {
          '_id': t.id,
          'leaveName': t.name,
          'leaveCode': t.code,
          'leaveType': t.isPaid ? 1 : 0,
          'eligibleAfterDays': t.eligibleAfterDays,
          'numberOfDaysPerYear': t.totalLeaves,
          'carryForwardDays': t.carryForwardDays,
          'medicalDocumentRequired': t.requiresMedicalDocument,
          'advanceNoticeRequired': t.requiresAdvanceNotice,
          'status': t.isActive ? 1 : 0,
          'advanceNoticeDays': t.noticeRules.map((r) => {
            'leaveDays': r.leaveDays,
            'applyBeforeDays': r.applyBeforeDays,
          }).toList(),
        }).toList(),
      }).toList(),
    };
  }

  String? _getIsoStartDate(String? startDate) {
    if (startDate == null) return null;
    try {
      final parts = startDate.split('/');
      if (parts.length == 3) {
        final day = int.parse(parts[0]);
        final month = int.parse(parts[1]);
        final year = int.parse(parts[2]);
        return DateTime(year, month, day).toIso8601String();
      }
    } catch (_) {}
    return null;
  }
}
