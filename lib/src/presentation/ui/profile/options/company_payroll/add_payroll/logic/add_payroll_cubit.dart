import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/add_payroll/logic/add_payroll_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/guard_selection.dart';

base class AddPayrollCubit extends BaseCubit<AddPayrollState> {
  AddPayrollCubit({
    this.args,
    required GuardRepository guardRepository,
    required SiteSupervisorRepository siteSupervisorRepository,
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _guardRepository = guardRepository,
       _siteSupervisorRepository = siteSupervisorRepository,
       _userRepository = userRepository,
       super(
         AddPayrollState(
           args: args,
           assigneeUserType: args?.employeeUserType == UserType.siteSupervisor.value
               ? UserType.siteSupervisor.value
               : UserType.guard.value,
         ),
       );

  final PayrollResponseData? args;
  final GuardRepository _guardRepository;
  final SiteSupervisorRepository _siteSupervisorRepository;
  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;

  bool get _isSiteSupervisor => state.assigneeUserType == UserType.siteSupervisor.value;

  Future<void> getGuardList() async {
    try {
      final List<GuardResponseData> guards;
      if (_isSiteSupervisor) {
        final result = await processRequest(
          () => _siteSupervisorRepository.fetchList(page: 0, limit: 0, isActive: ActiveStatus.active.value),
          loadingHandler: _loadingHandler.handleLoading,
        );
        final supervisors = result ?? const <SiteSupervisorListItem>[];
        guards = [
          for (final item in supervisors)
            if (item.id.isNotEmpty)
              GuardResponseData(id: item.id, name: item.name, email: item.email, isActive: item.isActive),
        ];
      } else {
        final result = await processRequest(
          () => _guardRepository.getGuardList(page: 0),
          loadingHandler: _loadingHandler.handleLoading,
        );
        guards = result ?? const <GuardResponseData>[];
      }
      final guardLabel = refreshedGuardLabel(
        guards: guards,
        currentLabel: state.guard.value,
        originalId: state.args?.guard,
        originalName: state.args?.guardDetails?.name,
      );
      emit(
        state.copyWith(
          guardList: guards,
          guard: guardLabel == null ? state.guard : ExtraInput.pure(guardLabel),
        ),
      );
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  bool isPayrollEdited() {
    final original = state.args;

    if (original == null) {
      return true;
    }
    final guardChanged = state.args?.guard != _selectedGuardId();

    final bank = original.bankDetails;

    final basicWageChanged = original.basicWage?.toString() != state.basicWage.value;

    final grossWageChanged = original.grossWage?.toString() != state.grossWage.value;

    final netWageChanged = original.netWage?.toString() != state.netWage.value;

    final effectiveDateChanged = original.effectedDate?.toString() != state.effectiveDate.value;

    final accountNumberChanged = bank?.accountNumber != state.bankAccountNumber.value;

    final accountHolderChanged = bank?.accountHolderName != state.bankAccountHolderName.value;

    final bankNameChanged = bank?.bankName != state.bankName.value;

    final swiftCodeChanged = bank?.swiftCode != state.swiftCode.value;

    final result =
        guardChanged ||
        basicWageChanged ||
        grossWageChanged ||
        netWageChanged ||
        effectiveDateChanged ||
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
    required String effectiveDate,
    required String bankAccountNumber,
    required String bankAccountHolderName,
    required String bankName,
    required String swiftCode,
  }) {
    final guardLabel = refreshedGuardLabel(
      guards: state.guardList,
      currentLabel: guard,
      originalId: state.args?.guard,
      originalName: state.args?.guardDetails?.name,
    );
    emit(
      state.copyWith(
        guard: ExtraInput.pure(guardLabel ?? guard),
        basicWage: ExtraInput.pure(basicWage, 1),
        grossWage: ExtraInput.pure(grossWage, 1),
        netWage: ExtraInput.pure(netWage, 1),
        effectiveDate: ExtraInput.pure(effectiveDate, 1),
        bankAccountNumber: ExtraInput.pure(bankAccountNumber),
        bankAccountHolderName: ExtraInput.pure(bankAccountHolderName),
        bankName: ExtraInput.pure(bankName),
        swiftCode: ExtraInput.pure(swiftCode),
      ),
    );
  }

  void onGuardChanged(String value) {
    final selected = findGuardBySelection(state.guardList, value);
    if (selected?.id == null || selected!.id!.isEmpty) {
      handleError(
        _isSiteSupervisor ? AppLocalizations.current.selectSiteSupervisor : AppLocalizations.current.selectEmployee,
        StackTrace.current,
      );
      return;
    }
    emit(state.copyWith(guard: ExtraInput.dirty(guardSelectionLabel(selected, state.guardList))));
  }

  String? _selectedGuardId() {
    return resolveSelectedGuardId(
      guards: state.guardList,
      selectedLabel: state.guard.value,
      originalId: state.args?.guard,
      originalName: state.args?.guardDetails?.name,
    );
  }

  void onEffectiveDateChanged(String value) {
    emit(state.copyWith(effectiveDate: ExtraInput.dirty(value)));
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
    final guardId = _selectedGuardId();
    if (guardId == null || guardId.isEmpty) {
      final error = _isSiteSupervisor
          ? AppLocalizations.current.selectSiteSupervisor
          : AppLocalizations.current.selectEmployee;
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, StackTrace.current);
      return;
    }

    try {
      final result = await processRequest(
        () => _userRepository.addPayroll(
          guardId: guardId,
          basicWage: int.tryParse(state.basicWage.value.trim()) ?? 0,
          grossWage: int.tryParse(state.grossWage.value.trim()) ?? 0,
          netWage: int.tryParse(state.netWage.value.trim()) ?? 0,
          effectiveDate: state.effectiveDate.value.trim(),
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

    final guardId = _selectedGuardId();
    if (guardId == null || guardId.isEmpty) {
      final error = _isSiteSupervisor
          ? AppLocalizations.current.selectSiteSupervisor
          : AppLocalizations.current.selectEmployee;
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, StackTrace.current);
      return;
    }

    if (isPayrollEdited()) {
      try {
        final result = await processRequest(
          () => _userRepository.updatePayroll(
            payrollSettingId: state.args?.id ?? '',
            guardId: guardId,
            basicWage: int.tryParse(state.basicWage.value.trim()) ?? 0,
            grossWage: int.tryParse(state.grossWage.value.trim()) ?? 0,
            netWage: int.tryParse(state.netWage.value.trim()) ?? 0,
            effectiveDate: state.effectiveDate.value.trim(),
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
