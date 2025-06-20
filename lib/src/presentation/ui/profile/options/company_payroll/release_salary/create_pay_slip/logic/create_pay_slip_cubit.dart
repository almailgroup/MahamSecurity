import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/create_pay_slip/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import 'create_pay_slip_state.dart';

base class CreatePaySlipCubit extends BaseCubit<CreatePaySlipState> {
  CreatePaySlipCubit({
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
    this.args,
  }) : _userRepository = userRepository,
       _loadingHandler = loadingHandler,
       super(CreatePaySlipState(args: args)) {
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      getMonthlyPayroll();
    });
  }

  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;
  final CreatePaySlipArgs? args;

  Future<void> getMonthlyPayroll() async {
    try {
      final result = await processRequest(
        () => _userRepository.monthlyPayrollSummary(guardId: args?.guardId, year: args?.year, month: args?.month),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(monthlyPayrollSummaryData: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> releasePayroll() async {
    emit(state.copyWith(status: const ProgressStatus.processing()));

    try {
      final result = await processRequest(
        () => _userRepository.releasePayroll(
          month: args?.month ?? 0,
          year: args?.year ?? 0,
          bonus: state.bonus.value.toInt(),
          notes: '',
          overtimeMinutes: state.overTimeMinutes.value.toInt(),
          guardId: args?.guardId ?? '',
          accountNumber: state.accountNumber.value,
          accountHolderName: state.accountHolderName.value,
          bankName: state.bankName.value,
          swiftCode: state.swiftCode.value,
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

  void accountNumberOnChange(String value) {
    emit(state.copyWith(accountNumber: ExtraInput.dirty(value, minLength: 16)));
  }

  void bonusOnChange(String value) {
    emit(state.copyWith(bonus: ExtraInput.dirty(value)));
  }

  void overTimeOnChange(String value) {
    emit(state.copyWith(overTimeMinutes: ExtraInput.dirty(value)));
  }

  void accountHolderOnChange(String value) {
    emit(state.copyWith(accountHolderName: ExtraInput.dirty(value)));
  }

  void bankOnChange(String value) {
    emit(state.copyWith(bankName: ExtraInput.dirty(value)));
  }

  void swiftCodeOnChange(String value) {
    emit(state.copyWith(swiftCode: ExtraInput.dirty(value, minLength: 8)));
  }
}
