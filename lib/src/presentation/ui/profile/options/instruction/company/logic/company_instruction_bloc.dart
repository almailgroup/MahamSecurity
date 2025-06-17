import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/instruction_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/logic/company_instruction_event.dart';

base class CompanyInstructionBloc extends PaginationListBloc<InstructionResponse> {
  CompanyInstructionBloc(super.initialState, {required this.instructionRepository, required this.loadingHandler}) {
    on<DeleteInstructionList>(onDeleteInstruction);
  }

  final InstructionRepository instructionRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<InstructionResponse>> fetchListData(int page) async {
    return await instructionRepository.getInstruction(limit: pageSize, page: page);
  }

  Future<void> onDeleteInstruction(
    DeleteInstructionList event,
    Emitter<PaginationListState<InstructionResponse>> emit,
  ) async {
    try {
      await processRequest(() {
        return instructionRepository.deleteInstruction(instructionId: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<InstructionResponse> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }
}
