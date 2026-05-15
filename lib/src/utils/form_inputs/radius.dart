import 'package:flutter/material.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';

enum RadiusInputError { required, invalidFormat, rangeError }

class RadiusInput extends FormzInput<String, RadiusInputError> {
  const RadiusInput.pure([String? initialValue]) : super.pure(initialValue ?? '');

  const RadiusInput.dirty(super.value) : super.dirty();

  @override
  RadiusInputError? validator(String value) {
    if (value.isEmpty) return RadiusInputError.required;
    final radius = double.tryParse(value);
    if (radius == null) return RadiusInputError.invalidFormat;
    if (radius < 0.001 || radius > 100) return RadiusInputError.rangeError;

    return null;
  }
}

extension RadiusInputExtension on RadiusInputError {
  String getErrorMessage(BuildContext context) {
    return switch (this) {
      RadiusInputError.required => AppLocalizations.current.errorExtraInputRequired,
      RadiusInputError.invalidFormat => 'Please enter a valid number',
      RadiusInputError.rangeError => 'Enter a valid radius between 0.001 km and 100 km',
    };
  }
}
