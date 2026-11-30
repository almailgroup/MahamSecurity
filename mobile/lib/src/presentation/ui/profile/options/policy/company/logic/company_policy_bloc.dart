import 'dart:async';

import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/policy_repository.dart';
import 'package:security_saas/src/data/services/network/response/policy_response.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'company_policy_event.dart';
import 'company_policy_state.dart';

base class CompanyPolicyBloc extends PaginationListBloc<PolicyResponse> with HydratedMixin {
  CompanyPolicyBloc(
    super.initialState, {
    required this.policyRepository,
    required this.loadingHandler,
  }) {
    hydrate();
    on<DeletePolicyEvent>(_onDeletePolicy);
    on<TogglePolicyStatusEvent>(_onToggleStatus);
    on<SearchPolicyEvent>(_onSearchPolicy);
    on<DebouncedSearchPolicyEvent>(_performSearch);
    on<FilterPolicyEvent>(_onFilterPolicy);
    on<ClearPolicyFilters>(_onClearFilters);
  }

  final PolicyRepository policyRepository;
  final LoadingHandler loadingHandler;

  Timer? _debounce;
  String? search;
  int? targetTypeFilter;
  int? statusFilter;

  bool get isFilterApplied => targetTypeFilter != null || statusFilter != null;

  String get _statusParam => statusFilter == 1 ? '1' : (statusFilter == 0 ? '0' : 'all');

  @override
  Future<List<PolicyResponse>> fetchListData(int page) async {
    final result = await policyRepository.getPolicies(
      page: page,
      search: search,
      status: _statusParam,
      type: 'created',
      targetType: targetTypeFilter,
    );
    return _applyClientFilters(result);
  }

  List<PolicyResponse> _applyClientFilters(List<PolicyResponse> list) {
    var result = list;
    if (targetTypeFilter != null) {
      result = result.where((e) {
        if (targetTypeFilter == 5) {
          return e.targetType == 5 || e.targetType == 7;
        }
        if (targetTypeFilter == 3) {
          return e.targetType == 3 || e.targetType == 1;
        }
        if (targetTypeFilter == 6) {
          return e.targetType == 6;
        }
        if (targetTypeFilter == 8) {
          return e.targetType == 8 || e.targetType == 2;
        }
        return e.targetType == targetTypeFilter;
      }).toList();
    }
    if (statusFilter != null) {
      result = result.where((e) => e.status == statusFilter).toList();
    }
    return result;
  }

  Future<void> _onToggleStatus(
    TogglePolicyStatusEvent event,
    Emitter<PaginationListState<PolicyResponse>> emit,
  ) async {
    try {
      await processRequest(
        () => policyRepository.updatePolicyStatus(policyId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final list = List<PolicyResponse>.from(state.data);
      final index = list.indexWhere((element) => element.id == event.id);
      if (index < 0) return;
      final item = list[index];
      final nextStatus = item.status == ActiveStatus.active.value
          ? ActiveStatus.inactive.value
          : ActiveStatus.active.value;
      list[index] = item.copyWith(status: nextStatus);
      emit(state.copyWith(data: list));
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _onDeletePolicy(
    DeletePolicyEvent event,
    Emitter<PaginationListState<PolicyResponse>> emit,
  ) async {
    try {
      await processRequest(
        () => policyRepository.deletePolicy(policyId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final List<PolicyResponse> list = List.from(state.data);
      list.removeWhere((element) => element.id == event.id);
      emit(state.copyWith(data: list));
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _onSearchPolicy(
    SearchPolicyEvent event,
    Emitter<PaginationListState<PolicyResponse>> emit,
  ) {
    search = event.query.trim().toLowerCase();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchPolicyEvent());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchPolicyEvent event,
    Emitter<PaginationListState<PolicyResponse>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await policyRepository.getPolicies(
        page: 1,
        search: search,
        status: _statusParam,
        type: 'created',
        targetType: targetTypeFilter,
      );
      final filtered = _applyClientFilters(result);
      emit(CompanyPolicyState(
        data: filtered,
        reachAtEnd: result.length < pageSize,
        loading: false,
        targetTypeFilter: targetTypeFilter,
        statusFilter: statusFilter,
      ));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  Future<void> _onFilterPolicy(
    FilterPolicyEvent event,
    Emitter<PaginationListState<PolicyResponse>> emit,
  ) async {
    try {
      targetTypeFilter = event.targetType;
      statusFilter = event.status;
      emit(CompanyPolicyState(
        loading: true,
        targetTypeFilter: targetTypeFilter,
        statusFilter: statusFilter,
      ));
      final result = await policyRepository.getPolicies(
        page: 1,
        search: search,
        status: _statusParam,
        type: 'created',
        targetType: targetTypeFilter,
      );
      final filtered = _applyClientFilters(result);
      emit(CompanyPolicyState(
        data: filtered,
        reachAtEnd: result.length < pageSize,
        loading: false,
        targetTypeFilter: targetTypeFilter,
        statusFilter: statusFilter,
      ));
    } catch (e, st) {
      handleError(e, st);
      emit(CompanyPolicyState(
        loading: false,
        error: e,
        targetTypeFilter: targetTypeFilter,
        statusFilter: statusFilter,
      ));
    }
  }

  Future<void> _onClearFilters(
    ClearPolicyFilters event,
    Emitter<PaginationListState<PolicyResponse>> emit,
  ) async {
    try {
      targetTypeFilter = null;
      statusFilter = null;
      emit(const CompanyPolicyState(loading: true));
      final result = await policyRepository.getPolicies(
        page: 1,
        search: search,
        status: 'all',
        type: 'created',
      );
      emit(CompanyPolicyState(
        data: result,
        reachAtEnd: result.length < pageSize,
        loading: false,
      ));
    } catch (e, st) {
      handleError(e, st);
      emit(CompanyPolicyState(loading: false, error: e));
    }
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }

  // ── HydratedBloc Persistence ──────────────────────────────────────────────

  @override
  PaginationListState<PolicyResponse>? fromJson(Map<String, dynamic> json) {
    try {
      if (json['data'] != null) {
        final data = (json['data'] as List)
            .map((e) => PolicyResponse.fromJson(e as Map<String, dynamic>))
            .toList();
        return CompanyPolicyState(data: data, loading: false);
      }
    } catch (_) {}
    return null;
  }

  @override
  Map<String, dynamic>? toJson(PaginationListState<PolicyResponse> state) {
    if (search != null && search!.isNotEmpty) {
      clear();
      return null;
    }
    return {'data': state.data.map((e) => e.toJson()).toList()};
  }
}
