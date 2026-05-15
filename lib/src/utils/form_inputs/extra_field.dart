import 'package:flutter/material.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/validator.dart';

enum ExtraInputError { required, minLength, validInput, maxLength }

class ExtraInput extends FormzInput<String, ExtraInputError> {
  final int minLength;
  final int maxLength;
  final bool atleastOneLetter;
  final bool isRequired;

  const ExtraInput.pure([
    String? initialValue,
    this.minLength = 2,
    this.maxLength = 10000,
    this.atleastOneLetter = false,
    this.isRequired = true,
  ]) : super.pure(initialValue ?? '');

  const ExtraInput.dirty(super.value, {
    this.minLength = 2, 
    this.maxLength = 500, 
    this.atleastOneLetter = false,
    this.isRequired = true,
  }) : super.dirty();

  @override
  ExtraInputError? validator(String value) {
    if (value.isEmpty) {
      return isRequired ? ExtraInputError.required : null;
    }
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
      ExtraInputError.minLength => AppLocalizations.of(context).minimumMinlengthCharactersRequired(minLength),
      ExtraInputError.maxLength => AppLocalizations.of(context).maximumMaxlengthCharactersOnlyAllowed(maxLength),
      ExtraInputError.validInput => AppLocalizations.of(context).pleaseEnterAValidInput,
    };
  }
}
