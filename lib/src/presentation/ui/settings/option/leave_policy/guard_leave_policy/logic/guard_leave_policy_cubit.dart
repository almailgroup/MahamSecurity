import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/guard_leave_policy/logic/guard_leave_policy_state.dart';

base class GuardLeavePolicyCubit extends BaseCubit<GuardLeavePolicyState> {
  GuardLeavePolicyCubit({required LeaveRepository leaveRepository})
    : _leaveRepository = leaveRepository,
      super(const GuardLeavePolicyState());

  final LeaveRepository _leaveRepository;

  Future<void> load() async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        _leaveRepository.getAvailableLeaves,
        throwOnError: true,
      );
      emit(state.copyWith(leaveData: result, status: const ProgressStatus.success(true)));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(status: ProgressStatus.failed(error)));
    }
  }
}
