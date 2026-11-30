import 'package:equatable/equatable.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AddLegalDataState extends Equatable with FormzMixin {
  final ExtraInput legalData;
  final LegalDataRequest? args;
  final quill.QuillController legalDataQuillController;
  final bool isLoading;
  final ProgressStatus<bool> status;

  const AddLegalDataState({
    this.legalData = const ExtraInput.pure(),
    this.args,
    this.status = const ProgressStatus.initial(),
    required this.legalDataQuillController,
    this.isLoading = true,
  });

  @override
  List<Object?> get props => [legalData, status, args, legalDataQuillController, isLoading];

  @override
  List<FormzInput<Object, Object?>> get inputs => [legalData];

  AddLegalDataState copyWith({
    ExtraInput? legalData,
    LegalDataRequest? args,
    quill.QuillController? legalDataQuillController,
    ProgressStatus<bool>? status,
    bool? isLoading,
  }) {
    return AddLegalDataState(
      legalData: legalData ?? this.legalData,
      args: args ?? this.args,
      legalDataQuillController: legalDataQuillController ?? this.legalDataQuillController,
      status: status ?? this.status,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}
