import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/penalty_model.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/data/services/network/request/penalty_request.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_detail_state.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';

base class PenaltyDetailCubit extends BaseCubit<PenaltyDetailState> {
  PenaltyDetailCubit({
    required PenaltyRepository repository,
    required LoadingHandler loadingHandler,
    PenaltyModel? initialDetail,
  })  : _repository = repository,
        _loadingHandler = loadingHandler,
        super(PenaltyDetailState(detail: initialDetail, loading: initialDetail == null));

  final PenaltyRepository _repository;
  final LoadingHandler _loadingHandler;

  Future<void> fetchDetail(String id) async {
    final hasCachedDetail = state.detail != null;
    if (!hasCachedDetail) {
      emit(state.copyWith(loading: true, error: null));
    }

    final result = await processRequest(
      () => _repository.getPenaltyDetail(id: id),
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

  Future<PenaltyModel?> approve({
    required String id,
    required num companyPenaltyAmount,
  }) async {
    emit(state.copyWith(actionStatus: const ProgressStatus.processing()));
    try {
      await processRequest(
        () => _repository.reviewPenalty(
          id: id,
          request: ReviewPenaltyRequest(
            status: 2,
            companyPenaltyAmount: companyPenaltyAmount,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      final updated = await _repository.getPenaltyDetail(id: id);
      emit(state.copyWith(detail: updated, actionStatus: const ProgressStatus.success(true), error: null));
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      return updated;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(actionStatus: ProgressStatus.failed(error)));
      return null;
    }
  }

  Future<PenaltyModel?> reject({
    required String id,
    required String rejectReason,
  }) async {
    emit(state.copyWith(actionStatus: const ProgressStatus.processing()));
    try {
      await processRequest(
        () => _repository.reviewPenalty(
          id: id,
          request: ReviewPenaltyRequest(
            status: 3,
            rejectReason: rejectReason,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      final updated = await _repository.getPenaltyDetail(id: id);
      emit(state.copyWith(detail: updated, actionStatus: const ProgressStatus.success(true), error: null));
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      return updated;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(actionStatus: ProgressStatus.failed(error)));
      return null;
    }
  }

  Future<PenaltyModel?> revoke({
    required String id,
    required String revokeReason,
    String? attendanceAction,
  }) async {
    emit(state.copyWith(actionStatus: const ProgressStatus.processing()));
    try {
      await processRequest(
        () => _repository.revokePenalty(
          id: id,
          request: RevokePenaltyRequest(
            revokeReason: revokeReason,
            attendanceAction: attendanceAction,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      final updated = await _repository.getPenaltyDetail(id: id);
      emit(state.copyWith(detail: updated, actionStatus: const ProgressStatus.success(true), error: null));
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      return updated;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(actionStatus: ProgressStatus.failed(error)));
      return null;
    }
  }
}
