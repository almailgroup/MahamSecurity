import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';

class EditProfileState extends Equatable with FormzMixin {
  final String selectedImage;
  final EmailAddressInput emailInput;
  final MobileInput mobileInput;
  final bool isLoading;
  final UserNameInput firstName;
  final UserNameInput lastName;
  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => [selectedImage, isLoading, emailInput, mobileInput, firstName, lastName, status];

  const EditProfileState({
    this.selectedImage = '',
    this.isLoading = false,
    this.emailInput = const EmailAddressInput.pure(),
    this.mobileInput = const MobileInput.pure(),
    this.firstName = const UserNameInput.pure(),
    this.lastName = const UserNameInput.pure(),
    this.status = const ProgressStatus.initial(),
  });

  @override
  List<FormzInput<Object, Object?>> get inputs => [emailInput, mobileInput, firstName, lastName];

  EditProfileState copyWith({
    String? selectedImage,
    EmailAddressInput? emailInput,
    MobileInput? mobileInput,
    bool? isLoading,
    UserNameInput? firstName,
    UserNameInput? lastName,
    ProgressStatus<bool>? status,
  }) {
    return EditProfileState(
      selectedImage: selectedImage ?? this.selectedImage,
      emailInput: emailInput ?? this.emailInput,
      mobileInput: mobileInput ?? this.mobileInput,
      isLoading: isLoading ?? this.isLoading,
      firstName: firstName ?? this.firstName,
      lastName: lastName ?? this.lastName,
      status: status ?? this.status,
    );
  }
}
