import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/penalty_option_model.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/presentation/components/multi_language_content_field.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_options/logic/add_penalty_option_state.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

base class AddPenaltyOptionCubit extends BaseCubit<AddPenaltyOptionState> {
  AddPenaltyOptionCubit({
    required PenaltyRepository repository,
    required LoadingHandler loadingHandler,
    PenaltyOptionModel? editOption,
    bool readOnly = false,
  }) : _repository = repository,
       _loadingHandler = loadingHandler,
       super(_buildInitialState(editOption, readOnly));

  final PenaltyRepository _repository;
  final LoadingHandler _loadingHandler;

  static AddPenaltyOptionState _buildInitialState(PenaltyOptionModel? option, bool readOnly) {
    final locked = option?.isLocked ?? false;
    final viewOnly = readOnly || locked;
    final titles = <String, ExtraInput>{
      for (final code in kFormLanguageCodes)
        code: ExtraInput.pure(option?.titleFor(code) ?? '', 2, 150),
    };
    return AddPenaltyOptionState(
      titles: titles,
      amount: option?.amount == null ? '' : option!.amount.toString(),
      isEditMode: option != null && !viewOnly,
      isViewMode: viewOnly,
      optionId: option?.id,
    );
  }

  void onTitleChanged(String languageCode, String value) {
    final titles = Map<String, ExtraInput>.from(state.titles);
    titles[languageCode] = ExtraInput.dirty(value, minLength: 2, maxLength: 150);
    emit(state.copyWith(titles: titles));
  }

  void onAmountChanged(String value) {
    emit(state.copyWith(amount: value));
  }

  Future<void> onSave() async {
    if (state.isViewMode) return;
    final titles = <String, ExtraInput>{
      for (final code in kFormLanguageCodes)
        code: ExtraInput.dirty(state.titles[code]?.value ?? '', minLength: 2, maxLength: 150),
    };
    emit(state.copyWith(titles: titles, showValidation: true));
    if (!state.copyWith(titles: titles, showValidation: true).isValid) return;

    try {
      emit(state.copyWith(status: const ProgressStatus.processing()));
      final titleMap = {
        for (final code in kFormLanguageCodes) code: titles[code]!.value.trim(),
      };
      final amountText = state.amount.trim();
      final amount = amountText.isEmpty ? null : num.tryParse(amountText);
      final request = CreatePenaltyOptionRequest(
        id: state.isEditMode ? state.optionId : null,
        title: titleMap,
        amount: amount,
      );
      await processRequest(
        () => state.isEditMode
            ? _repository.updatePenaltyOption(request: request)
            : _repository.createPenaltyOption(request: request),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      emit(state.copyWith(status: const ProgressStatusSuccess(true)));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(status: ProgressStatus.failed(error)));
    }
  }
}
