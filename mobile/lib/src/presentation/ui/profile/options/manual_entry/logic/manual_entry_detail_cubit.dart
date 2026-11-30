import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/logic/manual_entry_detail_state.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';

base class ManualEntryDetailCubit extends BaseCubit<ManualEntryDetailState> {
  ManualEntryDetailCubit({
    required AttendanceApprovalRepository repository,
    required LoadingHandler loadingHandler,
    AttendanceApprovalModel? initialDetail,
  })  : _repository = repository,
        _loadingHandler = loadingHandler,
        super(ManualEntryDetailState(detail: initialDetail, loading: initialDetail == null));

  final AttendanceApprovalRepository _repository;
  final LoadingHandler _loadingHandler;

  AttendanceApprovalRepository get repository => _repository;

  Future<void> fetchDetail(String requestId) async {
    final hasCachedDetail = state.detail != null;
    if (!hasCachedDetail) {
      emit(state.copyWith(loading: true, error: null));
    }

    final result = await processRequest(
      () => _repository.getManualEntryDetail(requestId: requestId),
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

  Future<bool> approve({
    required String requestId,
    int? appliedActionType,
    String? appliedCheckInTime,
    String? appliedCheckOutTime,
    num? appliedPenaltyAmount,
  }) async {
    emit(state.copyWith(actionStatus: const ProgressStatus.processing()));
    try {
      await processRequest(
        () => _repository.approveManualEntry(
          requestId: requestId,
          appliedActionType: appliedActionType,
          appliedCheckInTime: appliedCheckInTime,
          appliedCheckOutTime: appliedCheckOutTime,
          appliedPenaltyAmount: appliedPenaltyAmount,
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

  Future<bool> reject({
    required String requestId,
    required String rejectionReason,
  }) async {
    emit(state.copyWith(actionStatus: const ProgressStatus.processing()));
    try {
      await processRequest(
        () => _repository.rejectManualEntry(
          requestId: requestId,
          rejectionReason: rejectionReason,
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

  Future<bool> cancel({required String requestId}) async {
    emit(state.copyWith(actionStatus: const ProgressStatus.processing()));
    try {
      await processRequest(
        () => _repository.cancelManualEntry(requestId: requestId),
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
    required String requestId,
    required String revokeReason,
    String? attendanceAction,
  }) async {
    emit(state.copyWith(actionStatus: const ProgressStatus.processing()));
    try {
      await processRequest(
        () => _repository.revokeManualEntryPenalty(
          requestId: requestId,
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
