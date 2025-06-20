import 'package:flutter/material.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/utils/validator.dart';

import '../../localization/generated/l10n.dart';

enum ExtraInputError { required, minLength, validInput, maxLength }

class ExtraInput extends FormzInput<String, ExtraInputError> {
  final int minLength;
  final int maxLength;
  final bool atleastOneLetter;

  const ExtraInput.pure([String? initialValue, this.minLength = 2, this.maxLength = 500, this.atleastOneLetter = false])
    : super.pure(initialValue ?? '');

  const ExtraInput.dirty(super.value, {this.minLength = 2, this.maxLength = 500, this.atleastOneLetter = false})
    : super.dirty();

  @override
  ExtraInputError? validator(String value) {
    if (value.isEmpty) return ExtraInputError.required;
    if (value.trim().length < minLength) return ExtraInputError.minLength;
    if (value.trim().length > maxLength) return ExtraInputError.maxLength;
    if (!hasAtleastOneLetter(value) && atleastOneLetter) return ExtraInputError.validInput;

    return null;
  }

  String? getErrorMessage(BuildContext context) {
    if (isPure || error == null) return null;

    final localizations = AppLocalizations.of(context);
    return switch (error!) {
      ExtraInputError.required => localizations.errorExtraInputRequired,
      ExtraInputError.minLength => 'Minimum $minLength characters required.',
      ExtraInputError.maxLength => 'Maximum $maxLength characters only allowed.',
      ExtraInputError.validInput => 'Please enter a valid input.',
    };
  }
}

/*extension ExtraInputExtension on ExtraInputError {
  String getErrorMessage(BuildContext context) {
    return switch (this) {
      ExtraInputError.required => AppLocalizations.current.errorExtraInputRequired,
      ExtraInputError.tooShort => 'Minimum 2 characters required.'
    };
  }
}*/
