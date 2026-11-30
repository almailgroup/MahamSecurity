import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class GuardChangePasswordState extends Equatable with FormzMixin {
  const GuardChangePasswordState({
    this.newPasswordInput = const PasswordInput.pure(),
    this.confirmPasswordInput = const ConfirmPasswordInput.pure(),
    this.status = const ProgressStatus.initial(),
  });

  final PasswordInput newPasswordInput;
  final ConfirmPasswordInput confirmPasswordInput;
  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => [newPasswordInput, confirmPasswordInput, status];

  @override
  List<FormzInput<Object, Object?>> get inputs => [newPasswordInput, confirmPasswordInput];

  bool get isPasswordsMatch => confirmPasswordInput.value == newPasswordInput.value;

  bool get canSubmit => isValid && isPasswordsMatch;

  GuardChangePasswordState copyWith({
    PasswordInput? newPasswordInput,
    ConfirmPasswordInput? confirmPasswordInput,
    ProgressStatus<bool>? status,
  }) {
    return GuardChangePasswordState(
      newPasswordInput: newPasswordInput ?? this.newPasswordInput,
      confirmPasswordInput: confirmPasswordInput ?? this.confirmPasswordInput,
      status: status ?? this.status,
    );
  }
}
