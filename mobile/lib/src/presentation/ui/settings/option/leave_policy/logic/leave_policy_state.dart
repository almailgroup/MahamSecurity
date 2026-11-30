import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/leave_policy_model.dart';

base class LeavePolicyState extends PaginationListState<CustomLeavePolicy> {
  const LeavePolicyState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.search = '',
    this.leaveYearType,
  });

  final String search;
  final String? leaveYearType;

  @override
  List<Object?> get props => [...super.props, search, leaveYearType];

  @override
  LeavePolicyState copyWith({
    bool? loading,
    List<CustomLeavePolicy>? data,
    bool? reachAtEnd,
    Object? error,
    String? search,
    String? leaveYearType,
    bool clearLeaveYearType = false,
  }) {
    return LeavePolicyState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      search: search ?? this.search,
      leaveYearType: clearLeaveYearType ? null : (leaveYearType ?? this.leaveYearType),
    );
  }
}
