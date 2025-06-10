import 'package:flutter/material.dart';
import 'package:formz/formz.dart';

import '../../localization/generated/l10n.dart';

enum ExtraInputError { required, tooShort }

class ExtraInput extends FormzInput<String, ExtraInputError> {
  final int minLength;

  const ExtraInput.pure([String? initialValue, this.minLength = 2])
      : super.pure(initialValue ?? '');

  const ExtraInput.dirty(super.value, {this.minLength = 2})
      : super.dirty();

  @override
  ExtraInputError? validator(String value) {
    if (value.isEmpty) return ExtraInputError.required;
    if (value.trim().length < minLength) return ExtraInputError.tooShort;
    return null;
  }
  String? getErrorMessage(BuildContext context) {
    if (isPure || error == null) return null;

    final localizations = AppLocalizations.of(context);
    return switch (error!) {
      ExtraInputError.required => localizations.errorExtraInputRequired,
      ExtraInputError.tooShort => 'Minimum $minLength characters required.',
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
