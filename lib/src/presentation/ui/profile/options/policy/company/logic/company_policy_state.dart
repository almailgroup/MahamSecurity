import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/policy_response.dart';

base class CompanyPolicyState extends PaginationListState<PolicyResponse> {
  const CompanyPolicyState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.targetTypeFilter,
    this.statusFilter,
  });

  /// null = all, 3 = company, 6 = site management, 8 = site supervisor, 5 = employee
  final int? targetTypeFilter;

  /// null = all, 1 = active, 0 = inactive
  final int? statusFilter;

  @override
  CompanyPolicyState copyWith({
    bool? loading,
    List<PolicyResponse>? data,
    bool? reachAtEnd,
    Object? error,
    int? targetTypeFilter,
    bool clearTargetTypeFilter = false,
    int? statusFilter,
    bool clearStatusFilter = false,
  }) {
    return CompanyPolicyState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      targetTypeFilter:
          clearTargetTypeFilter ? null : (targetTypeFilter ?? this.targetTypeFilter),
      statusFilter:
          clearStatusFilter ? null : (statusFilter ?? this.statusFilter),
    );
  }
}
