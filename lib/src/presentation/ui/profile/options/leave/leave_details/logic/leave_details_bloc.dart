import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_state.dart';

base class LeaveDetailsBloc extends BaseBloc<LeaveDetailsEvent, LeaveDetailsState> {
  LeaveDetailsBloc({required LoadingHandler loadingHandler, required LeaveRepository leaveRepository})
    : _leaveRepository = leaveRepository,
      _loadingHandler = loadingHandler,
      super(const LeaveDetailsState()) {
    on<GetLeaveDetails>(_getLeaveDetails);
  }

  final LeaveRepository _leaveRepository;
  final LoadingHandler _loadingHandler;

  Future<void> _getLeaveDetails(GetLeaveDetails event, Emitter<LeaveDetailsState> emit) async {
    emit(state.copyWith(loadingHandler: true));
    try {
      final result = await processRequest(
        () => _leaveRepository.getLeaveDetails(leaveId: event.leaveId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(loadingHandler: false));

        emit(state.copyWith(leaveDetails: result));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(loadingHandler: false));
      handleError(error, stackTrace);
    }
  }
}
