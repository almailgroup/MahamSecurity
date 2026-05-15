import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/foundation.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/instruction_repository.dart';
import 'package:security_saas/src/data/repository/shifting_repository.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

import 'assign_guard_state.dart';

base class AssignGuardCubit extends BaseCubit<AssignGuardState> {
  AssignGuardCubit({
    this.args,
    required GuardRepository guardRepository,
    required CompanyRepository companyRepository,
    required ShiftingRepository shiftingRepository,
    required InstructionRepository instructionRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _guardRepository = guardRepository,
       _companyRepository = companyRepository,
       _shiftingRepository = shiftingRepository,
       _instructionRepository = instructionRepository,
       _commonRepository = commonRepository,
       super(AssignGuardState(args: args));

  final ScheduleResponseData? args;
  final GuardRepository _guardRepository;
  final CompanyRepository _companyRepository;
  final ShiftingRepository _shiftingRepository;
  final InstructionRepository _instructionRepository;
  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;

  void setData({
    required String site,
    required String shift,
    required String guard,
    required String fromDate,
    required String toDate,
    required List<InstructionResponse> instructionList,
  }) {
    String instructionString = instructionList.map((e) => e.title).toList().join(', ');
    List<String> selectedInstructionList = instructionList.map((e) => e.id).toList();

    emit(
      state.copyWith(
        site: ExtraInput.pure(site),
        shift: ExtraInput.pure(shift),
        guard: ExtraInput.pure(guard),
        instruction: ExtraInput.pure(instructionString),
        instructionList: instructionList,
        fromDate: ExtraInput.pure(fromDate),
        toDate: ExtraInput.pure(toDate),
        selectedInstructionList: selectedInstructionList,
      ),
    );
  }

  Future<void> getGuardList() async {
    try {
      final result = await _guardRepository.getGuardList(page: 1);
      emit(state.copyWith(guardList: result));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getSiteList() async {
    try {
      final result = await processRequest(
        _companyRepository.getSiteList,
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(siteList: result));
        if (state.args?.moduleType == FormActionType.edit.value && (state.site.value).isNotEmpty) {
          await getShiftList(siteId: state.args?.site?.id ?? '');
          await getInstructionList(siteId: state.args?.site?.id ?? '');
        }
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getInstructionList({required String siteId}) async {
    try {
      final result = await processRequest(
        () => _instructionRepository.getInstruction(page: 1, siteId: siteId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      emit(state.copyWith(instructionList: result));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getShiftList({required String siteId}) async {
    try {
      final result = await processRequest(
        () => _shiftingRepository.getShiftList(page: 1, siteId: siteId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(shiftList: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> onSiteChanged(String value, String siteId) async {
    emit(state.copyWith(site: ExtraInput.dirty(value)));
    await getShiftList(siteId: siteId);
    await getInstructionList(siteId: siteId);
    if (state.shift.value.isNotEmpty) {
      emit(state.copyWith(shift: const ExtraInput.pure(null)));
    }
  }

  void onGuardChanged(String value) {
    emit(state.copyWith(guard: ExtraInput.dirty(value)));
  }

  void onShiftChanged(String value) {
    emit(state.copyWith(shift: ExtraInput.dirty(value)));
  }

  void onFromDateChanged(String value) {
    final currentToDate = state.toDate.value;

    // If To Date exists and is before new From Date, clear it
    if (currentToDate.isNotEmpty) {
      try {
        final from = DateFormat('yyyy-MM-dd').parse(value);
        final to = DateFormat('yyyy-MM-dd').parse(currentToDate);
        if (from.isAfter(to)) {
          emit(state.copyWith(fromDate: ExtraInput.dirty(value), toDate: const ExtraInput.dirty('')));
          return;
        }
      } catch (_) {}
    }
    emit(state.copyWith(fromDate: ExtraInput.dirty(value)));
  }

  void onToDateChanged(String value) {
    emit(state.copyWith(toDate: ExtraInput.dirty(value)));
  }

  void onInstructionChanged(String value) {
    emit(state.copyWith(instruction: ExtraInput.dirty(value)));
  }

  void onInstructionListChanged(List<String> value, List<InstructionResponse> instructionList) {
    final selectedInstructionList = value
        .map(
          (title) => instructionList
              .firstWhere(
                (instruction) => instruction.title == title,
                orElse: () => const InstructionResponse(id: '', title: ''),
              )
              .id,
        )
        .where((id) => id.isNotEmpty)
        .toList();
    emit(
      state.copyWith(selectedInstructionList: selectedInstructionList, instruction: ExtraInput.dirty(value.join(','))),
    );
  }

  bool isScheduleEdited() {
    final timezone = _commonRepository.getCompanyTimeZone();

    final original = state.args;

    final siteChanged = original?.site?.name != state.site.value;

    final shiftChanged = original?.shift?.shiftName != state.shift.value;

    final guardChanged = original?.guard?.name != state.guard.value;

    final fromDateChanged = original?.fromDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') != state.fromDate.value;

    final toDateChanged = original?.toDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') != state.toDate.value;

    final originalInstructionsIdList = original?.instructions?.map((e) => e.id).toList() ?? [];
    final currentInstructionsIdList = state.selectedInstructionList;

    final instructionsChanged = !listEquals(originalInstructionsIdList, currentInstructionsIdList);

    return siteChanged || shiftChanged || guardChanged || fromDateChanged || toDateChanged || instructionsChanged;
  }

  Future<void> addSchedule() async {
    final siteId = state.siteList.firstWhere((e) => e.name == state.site.value).id;

    final guardId = state.guardList.firstWhere((e) => e.name == state.guard.value).id;

    final shiftId = state.shiftList.firstWhere((e) => e.shiftName == state.shift.value).id;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _companyRepository.addSchedule(
          siteId: siteId,
          shiftId: shiftId,
          guardId: guardId ?? '',
          fromDate: state.fromDate.value,
          toDate: state.toDate.value,
          instructions: state.selectedInstructionList,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> updateSchedule() async {
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (!isScheduleEdited()) {
      emit(state.copyWith(status: const ProgressStatus.success(true)));
    } else {
      final siteId = state.siteList.firstWhere((e) => e.name == state.site.value).id;

      final guardId = state.guardList.firstWhere((e) => e.name == state.guard.value).id;

      final shiftId = state.shiftList.firstWhere((e) => e.shiftName == state.shift.value).id;
      try {
        final result = await processRequest(
          () => _companyRepository.updateSchedule(
            schedulingId: state.args?.id ?? '',
            siteId: siteId,
            shiftId: shiftId,
            guardId: guardId ?? '',
            fromDate: state.fromDate.value,
            toDate: state.toDate.value,
            instructions: state.selectedInstructionList,
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (result != null) {
          emit(state.copyWith(status: const ProgressStatus.success(true)));
        }
      } catch (error, stackTrace) {
        emit(state.copyWith(status: ProgressStatus.failed(error)));
        handleError(error, stackTrace);
      }
    }
  }
}
