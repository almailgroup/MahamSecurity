import 'package:equatable/equatable.dart';
import 'package:security_saas/src/presentation/presentation.dart';

final class SecurityInstructionState extends Equatable {
  final List<InstructionModel>? instructionList;
  final bool loading;

  @override
  List<Object?> get props => [instructionList, loading];

  const SecurityInstructionState({this.instructionList, this.loading = false});

  SecurityInstructionState copyWith({List<InstructionModel>? instructionList, bool? loading}) {
    return SecurityInstructionState(
      instructionList: instructionList ?? this.instructionList,
      loading: loading ?? this.loading,
    );
  }
}
