import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/logic/attendance_approval_detail_state.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';

base class AttendanceApprovalDetailCubit extends BaseCubit<AttendanceApprovalDetailState> {
  AttendanceApprovalDetailCubit({
    required AttendanceApprovalRepository repository,
    required LoadingHandler loadingHandler,
    AttendanceApprovalModel? initialDetail,
  })  : _repository = repository,
        _loadingHandler = loadingHandler,
        super(AttendanceApprovalDetailState(detail: initialDetail, loading: initialDetail == null));

  final AttendanceApprovalRepository _repository;
  final LoadingHandler _loadingHandler;

  AttendanceApprovalRepository get repository => _repository;

  Future<void> fetchDetail(String approvalRequestId) async {
    final hasCachedDetail = state.detail != null;
    if (!hasCachedDetail) {
      emit(state.copyWith(loading: true, error: null));
    }

    final result = await processRequest(
      () => _repository.getApprovalDetail(approvalRequestId: approvalRequestId),
      errorHandler: (error, stackTrace) {
        if (!hasCachedDetail) {
          emit(state.copyWith(loading: false, error: error));
        }
      },
    );

    if (result != null) {
      emit(state.copyWith(loading: false, detail: result, error: null));
    } else if (!hasCachedDetail) {
      emit(state.copyWith(loading: false));
    }
  }

  Future<bool> approve(String approvalRequestId) async {
    emit(state.copyWith(actionStatus: const ProgressStatus.processing()));
    try {
      await processRequest(
        () => _repository.approveRequest(approvalRequestId: approvalRequestId),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      emit(state.copyWith(actionStatus: const ProgressStatus.success(true)));
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(actionStatus: ProgressStatus.failed(error)));
      return false;
    }
  }

  Future<bool> reject({
    required String approvalRequestId,
    required String rejectionReason,
    required int rejectionActionType,
    num? penaltyAmount,
    String? penaltyOptionId,
  }) async {
    emit(state.copyWith(actionStatus: const ProgressStatus.processing()));
    try {
      await processRequest(
        () => _repository.rejectRequest(
          approvalRequestId: approvalRequestId,
          rejectionReason: rejectionReason,
          rejectionActionType: rejectionActionType,
          penaltyAmount: penaltyAmount,
          penaltyOptionId: penaltyOptionId,
        ),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      emit(state.copyWith(actionStatus: const ProgressStatus.success(true)));
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(actionStatus: ProgressStatus.failed(error)));
      return false;
    }
  }

  Future<bool> revokePenalty({
    required String approvalRequestId,
    required String revokeReason,
    String? attendanceAction,
  }) async {
    emit(state.copyWith(actionStatus: const ProgressStatus.processing()));
    try {
      await processRequest(
        () => _repository.revokeAttendancePenalty(
          approvalRequestId: approvalRequestId,
          revokeReason: revokeReason,
          attendanceAction: attendanceAction,
        ),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      emit(state.copyWith(actionStatus: const ProgressStatus.success(true)));
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(actionStatus: ProgressStatus.failed(error)));
      return false;
    }
  }

  void resetActionStatus() {
    emit(state.copyWith(actionStatus: const ProgressStatus.initial()));
  }
}
