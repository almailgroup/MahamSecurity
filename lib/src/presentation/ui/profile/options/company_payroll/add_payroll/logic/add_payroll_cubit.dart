import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/add_payroll/logic/add_payroll_state.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

base class AddPayrollCubit extends BaseCubit<AddPayrollState> {
  AddPayrollCubit({
    this.args,
    required GuardRepository guardRepository,
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _guardRepository = guardRepository,
       _userRepository = userRepository,
       super(AddPayrollState(args: args));

  final PayrollResponseData? args;
  final GuardRepository _guardRepository;
  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;

  Future<void> getGuardList() async {
    try {
      final result = await processRequest(
        () => _guardRepository.getGuardList(page: 1),
        loadingHandler: _loadingHandler.handleLoading,
      );
      emit(state.copyWith(guardList: result));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  bool isPayrollEdited() {
    final original = state.args;

    if (original == null) {
      return true;
    }
    final guardChanged = state.args?.guardDetails?.name != state.guard.value;

    final bank = original.bankDetails;

    final basicWageChanged = original.basicWage?.toString() != state.basicWage.value;

    final grossWageChanged = original.grossWage?.toString() != state.grossWage.value;

    final netWageChanged = original.netWage?.toString() != state.netWage.value;

    final hourlyWageChanged = original.hourlyWage?.toString() != state.hourlyWage.value;

    final overTimeWageChanged = original.overTimeWage?.toString() != state.overTimeWage.value;

    final accountNumberChanged = bank?.accountNumber != state.bankAccountNumber.value;

    final accountHolderChanged = bank?.accountHolderName != state.bankAccountHolderName.value;

    final bankNameChanged = bank?.bankName != state.bankName.value;

    final swiftCodeChanged = bank?.swiftCode != state.swiftCode.value;

    final result =
        guardChanged ||
        basicWageChanged ||
        grossWageChanged ||
        netWageChanged ||
        hourlyWageChanged ||
        overTimeWageChanged ||
        accountNumberChanged ||
        accountHolderChanged ||
        bankNameChanged ||
        swiftCodeChanged;

    return result;
  }

  void setData({
    required String guard,
    required String basicWage,
    required String grossWage,
    required String netWage,
    required String hourlyWage,
    required String overTimeWage,
    required String bankAccountNumber,
    required String bankAccountHolderName,
    required String bankName,
    required String swiftCode,
  }) {
    emit(
      state.copyWith(
        guard: ExtraInput.pure(guard),
        basicWage: ExtraInput.pure(basicWage, 1),
        grossWage: ExtraInput.pure(grossWage, 1),
        netWage: ExtraInput.pure(netWage, 1),
        hourlyWage: ExtraInput.pure(hourlyWage, 1),
        overTimeWage: ExtraInput.pure(overTimeWage, 1),
        bankAccountNumber: ExtraInput.pure(bankAccountNumber),
        bankAccountHolderName: ExtraInput.pure(bankAccountHolderName),
        bankName: ExtraInput.pure(bankName),
        swiftCode: ExtraInput.pure(swiftCode),
      ),
    );
  }

  void onGuardChanged(String value) {
    emit(state.copyWith(guard: ExtraInput.dirty(value)));
  }

  void onBasicWageChanged(String value) {
    emit(state.copyWith(basicWage: ExtraInput.dirty(value, minLength: 1)));
  }

  void onGrossWageChanged(String value) {
    emit(state.copyWith(grossWage: ExtraInput.dirty(value, minLength: 1)));
  }

  void onNetWageChanged(String value) {
    emit(state.copyWith(netWage: ExtraInput.dirty(value, minLength: 1)));
  }

  void onHourlyWageChanged(String value) {
    emit(state.copyWith(hourlyWage: ExtraInput.dirty(value, minLength: 1)));
  }

  void onOverTimeWageChanged(String value) {
    emit(state.copyWith(overTimeWage: ExtraInput.dirty(value, minLength: 1)));
  }

  void onBankAccountNumberChanged(String value) {
    emit(state.copyWith(bankAccountNumber: ExtraInput.dirty(value, minLength: 16)));
  }

  void onBankAccountHolderNameChanged(String value) {
    emit(state.copyWith(bankAccountHolderName: ExtraInput.dirty(value)));
  }

  void onBankNameChanged(String value) {
    emit(state.copyWith(bankName: ExtraInput.dirty(value)));
  }

  void onSwiftCodeChanged(String value) {
    emit(state.copyWith(swiftCode: ExtraInput.dirty(value, minLength: 8)));
  }

  Future<void> addPayroll() async {
    if (!state.isValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    final guardId = state.guardList.firstWhere((e) => e.name == state.guard.value).id;

    try {
      final result = await processRequest(
        () => _userRepository.addPayroll(
          guardId: guardId ?? '',
          basicWage: int.tryParse(state.basicWage.value.trim()) ?? 0,
          grossWage: int.tryParse(state.grossWage.value.trim()) ?? 0,
          netWage: int.tryParse(state.netWage.value.trim()) ?? 0,
          hourlyWage: int.tryParse(state.hourlyWage.value.trim()) ?? 0,
          overTimeWage: double.tryParse(state.overTimeWage.value.trim()) ?? 0.0,
          accountNumber: state.bankAccountNumber.value.trim(),
          accountHolderName: state.bankAccountHolderName.value.trim(),
          bankName: state.bankName.value.trim(),
          swiftCode: state.swiftCode.value.trim(),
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

  Future<void> updateTask() async {
    if (state.isNotValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));

    final guardId = state.guardList.firstWhere((e) => e.name == state.guard.value).id;

    if (isPayrollEdited()) {
      try {
        final result = await processRequest(
          () => _userRepository.updatePayroll(
            payrollSettingId: state.args?.id ?? '',
            guardId: guardId ?? '',
            basicWage: int.tryParse(state.basicWage.value.trim()) ?? 0,
            grossWage: int.tryParse(state.grossWage.value.trim()) ?? 0,
            netWage: int.tryParse(state.netWage.value.trim()) ?? 0,
            hourlyWage: int.tryParse(state.hourlyWage.value.trim()) ?? 0,
            overTimeWage: double.tryParse(state.overTimeWage.value.trim()) ?? 0.0,
            accountNumber: state.bankAccountNumber.value.trim(),
            accountHolderName: state.bankAccountHolderName.value.trim(),
            bankName: state.bankName.value.trim(),
            swiftCode: state.swiftCode.value.trim(),
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (result ?? false) {
          emit(state.copyWith(status: const ProgressStatus.success(true)));
        }
      } catch (error, stackTrace) {
        emit(state.copyWith(status: ProgressStatus.failed(error)));
        handleError(error, stackTrace);
      }
    } else {
      emit(state.copyWith(status: const ProgressStatus.success(true)));
    }
  }
}
