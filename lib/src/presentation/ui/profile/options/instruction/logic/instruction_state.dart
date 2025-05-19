import 'package:equatable/equatable.dart';
import 'package:security_saas/src/presentation/presentation.dart';

final class InstructionState extends Equatable {
  final List<InstructionModel>? instructionList;

  @override
  List<Object?> get props => [instructionList];

  const InstructionState({this.instructionList});

  InstructionState copyWith({List<InstructionModel>? instructionList}) {
    return InstructionState(instructionList: instructionList ?? this.instructionList);
  }
}
