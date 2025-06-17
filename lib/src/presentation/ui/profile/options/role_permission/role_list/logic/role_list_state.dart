import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';

base class RoleListState extends PaginationListState<RoleListResponse> {
  const RoleListState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.status = const ProgressStatus.initial(),
  });

  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => super.props..add([status]);

  @override
  RoleListState copyWith({
    bool? loading,
    List<RoleListResponse>? data,
    bool? reachAtEnd,
    Object? error,
    ProgressStatus<bool>? status,
  }) {
    return RoleListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      status: status ?? this.status,
    );
  }
}
