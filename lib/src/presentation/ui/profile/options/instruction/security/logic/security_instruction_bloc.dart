import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'security_instruction_event.dart';
import 'security_instruction_state.dart';

base class SecurityInstructionBloc extends BaseBloc<SecurityInstructionEvent, SecurityInstructionState> {
  SecurityInstructionBloc() : super(const SecurityInstructionState()) {
    on<SetInstructionList>(shiftList);
  }

  Future<void> shiftList(SetInstructionList event, Emitter<SecurityInstructionState> emit) async {
    emit(state.copyWith(loading: true));
    await Future<void>.delayed(const Duration(seconds: 2));

    final list = [
      InstructionModel(
        createdAt: DateTime.now(),
        subTitle: 'Always check ID, log visitor entries.',
        title: 'Gate Duty Protocol',
        isRead: false,
      ),
      InstructionModel(
        createdAt: DateTime.now(),
        subTitle: 'Follow route marked in evacuation map.',
        title: 'Fire Drill Procedure',
        isRead: false,
      ),
      InstructionModel(
        createdAt: DateTime.now().subtract(const Duration(days: 1)),
        subTitle: 'Close Gate B after 10 PM on weekends.',
        title: 'Weekend Gate Closure Timing',
        isRead: true,
      ),
      InstructionModel(
        createdAt: DateTime.now().subtract(const Duration(days: 1)),
        subTitle: 'Always check ID, log visitor entries.',
        title: 'Gate Duty Protocol',
        isRead: false,
      ),
      InstructionModel(
        createdAt: DateTime.now().subtract(const Duration(days: 3)),
        subTitle: 'Follow route marked in evacuation map.',
        title: 'Fire Drill Procedure',
        isRead: true,
      ),
      InstructionModel(
        createdAt: DateTime.now().subtract(const Duration(days: 20)),
        subTitle:
            'Close Gate B after 10 PM on weekends Close Gate B after 10 PM on weekends Close Gate B after 10 PM on weekends Close Gate B after 10 PM on weekends.',
        title: 'Weekend Gate Closure Timing',
        isRead: false,
      ),
    ];
    emit(state.copyWith(instructionList: list, loading: false));
  }
}
