import 'package:flutter/material.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';

enum AddressInputError { required, minLength }

class AddressInput extends FormzInput<String, AddressInputError> {
  const AddressInput.pure([String? initialValue]) : super.pure(initialValue ?? '');

  const AddressInput.dirty(super.value) : super.dirty();

  @override
  AddressInputError? validator(String value) {
    if (value.isEmpty) return AddressInputError.required;
    if (value.length < 3) return AddressInputError.minLength;
    return null;
  }
}

extension AddressInputExtension on AddressInputError {
  String getErrorMessage(BuildContext context) {
    return switch (this) {
      AddressInputError.required => AppLocalizations.current.errorExtraInputRequired,
      AddressInputError.minLength => AppLocalizations.current.errorAddressInputMinLength,
    };
  }
}
