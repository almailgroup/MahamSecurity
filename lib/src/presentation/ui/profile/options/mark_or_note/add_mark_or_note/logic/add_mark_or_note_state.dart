import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart' show ExtraInput;

final class AddMarkOrNoteState extends Equatable with FormzMixin {
  const AddMarkOrNoteState({
    this.moduleType = '',
    this.title = const ExtraInput.pure(),
    this.description = const ExtraInput.pure(),
    this.date = const ExtraInput.pure(),
  });

  final String moduleType;
  final ExtraInput title;
  final ExtraInput description;
  final ExtraInput date;

  @override
  List<Object?> get props => [title, description, date, moduleType];

  @override
  List<FormzInput<Object, Object?>> get inputs => [title, description, date];

  AddMarkOrNoteState copyWith({String? moduleType, ExtraInput? title, ExtraInput? description, ExtraInput? date}) {
    return AddMarkOrNoteState(
      title: title ?? this.title,
      description: description ?? this.description,
      date: date ?? this.date,
      moduleType: moduleType ?? this.moduleType,
    );
  }
}
