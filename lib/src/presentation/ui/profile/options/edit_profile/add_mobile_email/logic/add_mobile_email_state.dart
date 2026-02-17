import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/utils/form_inputs/email_mobile.dart';

final class AddMobileEmailState extends Equatable with FormzMixin {
  final EmailMobileInput emailMobileInput;

  @override
  List<Object?> get props => [emailMobileInput];

  const AddMobileEmailState({this.emailMobileInput = const EmailMobileInput.pure()});

  AddMobileEmailState copyWith({EmailMobileInput? emailMobileInput}) {
    return AddMobileEmailState(emailMobileInput: emailMobileInput ?? this.emailMobileInput);
  }

  @override
  List<FormzInput<Object, Object?>> get inputs => [emailMobileInput];
}
