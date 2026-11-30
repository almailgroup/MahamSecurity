import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';

base class LeaveDetailsBloc extends BaseBloc<LeaveDetailsEvent, LeaveDetailsState> {
  LeaveDetailsBloc({required LoadingHandler loadingHandler, required LeaveRepository leaveRepository})
    : _leaveRepository = leaveRepository,
      _loadingHandler = loadingHandler,
      super(const LeaveDetailsState()) {
    on<GetLeaveDetails>(_getLeaveDetails);
    on<CancelLeave>(_cancelLeave);
    on<ApproveLeave>(_approveLeave);
    on<RejectLeave>(_rejectLeave);
  }

  final LeaveRepository _leaveRepository;
  final LoadingHandler _loadingHandler;

  Future<void> _getLeaveDetails(GetLeaveDetails event, Emitter<LeaveDetailsState> emit) async {
    emit(state.copyWith(loading: true));
    final result = await processRequest(
      () => _leaveRepository.getLeaveDetails(leaveId: event.leaveId),
      errorHandler: (error, stackTrace) => emit(state.copyWith(loading: false, error: error)),
    );
    if (result != null) {
      emit(state.copyWith(loading: false, leaveDetails: result, error: null));
    } else if (state.error == null) {
      emit(state.copyWith(loading: false));
    }
  }

  Future<void> _cancelLeave(CancelLeave event, Emitter<LeaveDetailsState> emit) async {
    try {
      await processRequest(
        () => _leaveRepository.cancelLeave(leaveId: event.leaveId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (state.leaveDetails != null) {
        emit(
          state.copyWith(
            leaveDetails: state.leaveDetails!.copyWith(
              status: LeaveRequestStatus.cancelled,
              isCancelled: true,
              siteStatus: LeaveRequestStatus.rejected,
              companyStatus: LeaveRequestStatus.rejected,
            ),
          ),
        );
      }
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      event.onSuccess();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _approveLeave(ApproveLeave event, Emitter<LeaveDetailsState> emit) async {
    try {
      await processRequest(
        () => _leaveRepository.approveLeave(leaveId: event.leaveId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (state.leaveDetails != null) {
        final current = state.leaveDetails!;
        final isSite = event.actorType == UserType.siteSupervisor;
        emit(
          state.copyWith(
            leaveDetails: current.copyWith(
              status: isSite ? current.status : LeaveRequestStatus.approved,
              companyStatus: isSite ? current.companyStatus : LeaveRequestStatus.approved,
              siteStatus: isSite ? LeaveRequestStatus.approved : current.siteStatus,
            ),
          ),
        );
      }
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      event.onSuccess();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _rejectLeave(RejectLeave event, Emitter<LeaveDetailsState> emit) async {
    try {
      final success = await processRequest(
        () => _leaveRepository.rejectLeave(leaveId: event.leaveId, rejectionReason: event.reason),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (success ?? false) {
        if (state.leaveDetails != null) {
          final current = state.leaveDetails!;
          final isSite = event.actorType == UserType.siteSupervisor;
          emit(
            state.copyWith(
              leaveDetails: current.copyWith(
                status: isSite ? current.status : LeaveRequestStatus.rejected,
                companyStatus: isSite ? current.companyStatus : LeaveRequestStatus.rejected,
                siteStatus: isSite ? LeaveRequestStatus.rejected : current.siteStatus,
                rejectionReason: event.reason,
              ),
            ),
          );
        }
        EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
        event.onSuccess();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
