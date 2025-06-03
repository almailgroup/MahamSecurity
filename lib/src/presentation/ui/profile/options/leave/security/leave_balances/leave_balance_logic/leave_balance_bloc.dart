import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/leave_balance_logic/leave_balance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/leave_balance_logic/leave_balance_state.dart';

base class LeaveBalanceBloc extends BaseBloc<LeaveBalanceEvent, LeaveBalanceState> {
  final LeaveRepository leaveRepository;
  final LoadingHandler loadingHandler;

  LeaveBalanceBloc({required this.leaveRepository, required this.loadingHandler}) : super(const LeaveBalanceState()) {
    on<LeaveBalanceData>(_leaveBalanceData, transformer: droppable());
  }

  Future<void> _leaveBalanceData(LeaveBalanceData event, Emitter<LeaveBalanceState> emit) async {
    try {
      final result = await processRequest(
        leaveRepository.getAvailableLeaves,
        loadingHandler: loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(leaveData: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
