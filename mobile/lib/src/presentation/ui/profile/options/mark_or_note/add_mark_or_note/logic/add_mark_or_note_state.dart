import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart' show ExtraInput;

final class AddMarkOrNoteState extends Equatable with FormzMixin {
  const AddMarkOrNoteState({
    this.moduleType = '',
    this.title = const ExtraInput.pure(),
    this.description = const ExtraInput.pure(),
    this.date = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
  });

  final String moduleType;
  final ExtraInput title;
  final ExtraInput description;
  final ExtraInput date;
  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => [title, description, date, moduleType, status];

  @override
  List<FormzInput<Object, Object?>> get inputs => [title, description, date];

  AddMarkOrNoteState copyWith({
    String? moduleType,
    ExtraInput? title,
    ExtraInput? description,
    ExtraInput? date,
    ProgressStatus<bool>? status,
  }) {
    return AddMarkOrNoteState(
      moduleType: moduleType ?? this.moduleType,
      title: title ?? this.title,
      description: description ?? this.description,
      date: date ?? this.date,
      status: status ?? this.status,
    );
  }
}
