import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/presentation/components/multi_language_content_field.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class AddPenaltyOptionState extends Equatable {
  const AddPenaltyOptionState({
    required this.titles,
    this.amount = '',
    this.status = const ProgressStatus.initial(),
    this.isEditMode = false,
    this.isViewMode = false,
    this.optionId,
    this.showValidation = false,
  });

  final Map<String, ExtraInput> titles;
  final String amount;
  final ProgressStatus<bool> status;
  final bool isEditMode;
  final bool isViewMode;
  final String? optionId;
  final bool showValidation;

  bool get isTitlesValid => kFormLanguageCodes.every((code) => titles[code]?.isValid ?? false);

  bool get isAmountValid {
    final value = amount.trim();
    if (value.isEmpty) return true;
    final parsed = num.tryParse(value);
    return parsed != null && parsed > 0;
  }

  bool get isValid => isTitlesValid && isAmountValid;

  String? firstInvalidLanguage() {
    for (final code in kFormLanguageCodes) {
      if (!(titles[code]?.isValid ?? false)) return code;
    }
    return null;
  }

  AddPenaltyOptionState copyWith({
    Map<String, ExtraInput>? titles,
    String? amount,
    ProgressStatus<bool>? status,
    bool? isEditMode,
    bool? isViewMode,
    String? optionId,
    bool? showValidation,
  }) {
    return AddPenaltyOptionState(
      titles: titles ?? this.titles,
      amount: amount ?? this.amount,
      status: status ?? this.status,
      isEditMode: isEditMode ?? this.isEditMode,
      isViewMode: isViewMode ?? this.isViewMode,
      optionId: optionId ?? this.optionId,
      showValidation: showValidation ?? this.showValidation,
    );
  }

  @override
  List<Object?> get props => [titles, amount, status, isEditMode, isViewMode, optionId, showValidation];
}
