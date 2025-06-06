import 'package:flutter/material.dart';
import 'package:formz/formz.dart';

import '../../localization/generated/l10n.dart';

enum ExtraInputError { required ,tooShort}

class ExtraInput extends FormzInput<String, ExtraInputError> {
  const ExtraInput.pure([String? initialValue]) : super.pure(initialValue ?? '');

  const ExtraInput.dirty(super.value) : super.dirty();

  @override
  ExtraInputError? validator(String value) {
    if (value.isEmpty) return ExtraInputError.required;
    if (value.trim().length < 2) return ExtraInputError.tooShort;
    return null;
  }
}

extension ExtraInputExtension on ExtraInputError {
  String getErrorMessage(BuildContext context) {
    return switch (this) {
      ExtraInputError.required => AppLocalizations.current.errorExtraInputRequired,
      ExtraInputError.tooShort => 'Minimum 2 characters required.'
    };
  }
}
