import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

base class CreateGuardTypeState extends PaginationListState<GuardType> {
  const CreateGuardTypeState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.currentIndex = 0,
    this.status = const ProgressStatus.initial(),
    this.name = const UserNameInput.pure(),
  });

  final int currentIndex;
  final ProgressStatus<bool> status;
  final UserNameInput name;

  @override
  List<Object?> get props => super.props..add([currentIndex, status, name,data,error]);

  @override
  CreateGuardTypeState copyWith({
    bool? loading,
    List<GuardType>? data,
    bool? reachAtEnd,
    Object? error,
    int? currentIndex,
    ProgressStatus<bool>? status,
    UserNameInput? name,
  }) {
    return CreateGuardTypeState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
      name: name ?? this.name,
    );
  }
}
