import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/settings/option/feedback/logic/feedback_state.dart';
import 'package:security_saas/src/utils/enum.dart';

base class FeedbackCubit extends BaseCubit<FeedbackState> {
  FeedbackCubit({required CommonRepository commonRepository, required LoadingHandler loadingHandler})
    : _commonRepository = commonRepository,
      _loadingHandler = loadingHandler,
      super(const FeedbackState());

  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;

  void selectTopic(FeedbackTopic topic) {
    emit(state.copyWith(selectedTopic: topic));
  }

  void selectRating(FeedbackRating rating) {
    emit(state.copyWith(selectedRating: rating));
  }

  void updateDescription(String value) {
    emit(state.copyWith(description: value));
  }

  Future<void> submitFeedback() async {
    if (!state.isValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));

    try {
      final request = FeedbackRequest(
        rating: state.selectedRating!,
        topic: state.selectedTopic!,
        description: state.description.trim(),
        date: DateFormat('yyyy-MM-dd').format(DateTime.now()),
      );

      await processRequest(
        () => _commonRepository.addFeedback(request),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );

      emit(state.copyWith(status: const ProgressStatus.success(true)));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(status: ProgressStatus.failed(error)));
    }
  }
}
