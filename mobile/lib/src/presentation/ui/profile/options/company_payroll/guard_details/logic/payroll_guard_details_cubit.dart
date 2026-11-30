import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/guard_details/logic/payroll_guard_details_state.dart';

base class PayrollGuardDetailsCubit extends BaseCubit<PayrollGuardDetailsState> {
  PayrollGuardDetailsCubit({required UserRepository userRepository, required String guardId})
    : _userRepository = userRepository,
      super(PayrollGuardDetailsState(guardId: guardId)) {
    fetchPayrollHistory();
  }

  final UserRepository _userRepository;

  Future<void> fetchPayrollHistory() async {
    final guardId = state.guardId;
    if (guardId == null || guardId.isEmpty) {
      emit(state.copyWith(loading: false));
      return;
    }

    emit(state.copyWith(loading: true));
    try {
      final result = await processRequest(() => _userRepository.getPayrollSettingHistory(guardId: guardId));
      if (result != null) {
        emit(state.copyWith(loading: false, history: result.records, guardDetails: result.employee));
      } else {
        emit(state.copyWith(loading: false));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(loading: false));
      handleError(error, stackTrace);
    }
  }
}
