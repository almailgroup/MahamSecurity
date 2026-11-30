import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/policy_response.dart';

base class AssignedPolicyState extends PaginationListState<PolicyResponse> {
  const AssignedPolicyState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
  });

  @override
  AssignedPolicyState copyWith({
    bool? loading,
    List<PolicyResponse>? data,
    bool? reachAtEnd,
    Object? error,
  }) {
    return AssignedPolicyState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
    );
  }
}
