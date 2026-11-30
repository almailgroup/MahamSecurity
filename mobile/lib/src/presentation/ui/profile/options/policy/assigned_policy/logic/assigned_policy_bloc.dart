import 'dart:async';

import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/policy_repository.dart';
import 'package:security_saas/src/data/services/network/response/policy_response.dart';

import 'assigned_policy_event.dart';
import 'assigned_policy_state.dart';

base class AssignedPolicyBloc extends PaginationListBloc<PolicyResponse> with HydratedMixin {
  AssignedPolicyBloc(
    super.initialState, {
    required this.policyRepository,
  }) {
    hydrate();
    on<SearchAssignedPolicyEvent>(_onSearch);
    on<DebouncedSearchAssignedPolicyEvent>(_performSearch);
  }

  final PolicyRepository policyRepository;
  String? search;
  Timer? _debounce;

  @override
  Future<List<PolicyResponse>> fetchListData(int page) =>
      policyRepository.getPolicies(page: page, search: search, type: 'assigned');

  FutureOr<void> _onSearch(
    SearchAssignedPolicyEvent event,
    Emitter<PaginationListState<PolicyResponse>> emit,
  ) {
    search = event.query.trim();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(
      const Duration(milliseconds: 500),
      () => add(const DebouncedSearchAssignedPolicyEvent()),
    );
  }

  Future<void> _performSearch(
    DebouncedSearchAssignedPolicyEvent event,
    Emitter<PaginationListState<PolicyResponse>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await policyRepository.getPolicies(page: 1, search: search, type: 'assigned');
      emit(AssignedPolicyState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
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
        return AssignedPolicyState(data: data, loading: false);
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
