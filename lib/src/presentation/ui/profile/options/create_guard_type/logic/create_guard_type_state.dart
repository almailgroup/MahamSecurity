import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';

base class CreateGuardTypeState extends PaginationListState<GuardType> {
  const CreateGuardTypeState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.status = const ProgressStatus.initial(),
  });

  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => super.props..add([status, data, error]);

  @override
  CreateGuardTypeState copyWith({
    bool? loading,
    List<GuardType>? data,
    bool? reachAtEnd,
    Object? error,
    ProgressStatus<bool>? status,
  }) {
    return CreateGuardTypeState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      status: status ?? this.status,
    );
  }
}
