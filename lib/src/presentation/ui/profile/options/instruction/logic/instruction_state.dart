import 'package:equatable/equatable.dart';
import 'package:security_saas/src/presentation/presentation.dart';

final class InstructionState extends Equatable {
  final List<InstructionModel>? instructionList;
  final bool loading;

  @override
  List<Object?> get props => [instructionList,loading];

  const InstructionState({this.instructionList, this.loading = false});

  InstructionState copyWith({List<InstructionModel>? instructionList, bool? loading}) {
    return InstructionState(instructionList: instructionList ?? this.instructionList, loading: loading ?? this.loading);
  }
}
