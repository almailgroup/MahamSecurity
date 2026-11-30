import 'package:flutter/material.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/validator.dart';

enum ExtraInputError { required, minLength, validInput, maxLength, passportFormat, alphanumericFormat, minNumericValue, maxNumericValue }

/// Regex for passport numbers: uppercase letters and digits, 5–20 chars.
final _passportRegex = RegExp(r'^[A-Z0-9]{5,20}$');

/// Regex for driving licence: uppercase letters, digits, hyphens and spaces, 5–20 chars.
final _drivingLicenceRegex = RegExp(r'^[A-Z0-9\- ]{5,20}$');

class ExtraInput extends FormzInput<String, ExtraInputError> {
  final int minLength;
  final int maxLength;
  final bool atleastOneLetter;
  final bool isRequired;
  final bool validatePassportFormat;
  final bool validateDrivingLicenceFormat;
  final int? minNumericValue;
  final int? maxNumericValue;
  final bool isMinutes;

  const ExtraInput.pure([
    String? initialValue,
    this.minLength = 2,
    this.maxLength = 10000,
    this.atleastOneLetter = false,
    this.isRequired = true,
    this.validatePassportFormat = false,
    this.validateDrivingLicenceFormat = false,
    this.minNumericValue,
    this.isMinutes = true,
    this.maxNumericValue,
  ]) : super.pure(initialValue ?? '');

  const ExtraInput.dirty(super.value, {
    this.minLength = 2,
    this.maxLength = 500,
    this.atleastOneLetter = false,
    this.isRequired = true,
    this.validatePassportFormat = false,
    this.validateDrivingLicenceFormat = false,
    this.minNumericValue,
    this.isMinutes = true,
    this.maxNumericValue,
  }) : super.dirty();

  @override
  ExtraInputError? validator(String value) {
    if (value.isEmpty) {
      return isRequired ? ExtraInputError.required : null;
    }
    if (minNumericValue != null || maxNumericValue != null) {
      final parsed = int.tryParse(value.trim());
      if (minNumericValue != null && (parsed == null || parsed < minNumericValue!)) {
        return ExtraInputError.minNumericValue;
      }
      if (maxNumericValue != null && parsed != null && parsed > maxNumericValue!) {
        return ExtraInputError.maxNumericValue;
      }
    }
    if (value.trim().length < minLength) return ExtraInputError.minLength;
    if (value.trim().length > maxLength) return ExtraInputError.maxLength;
    if (!hasAtleastOneLetter(value) && atleastOneLetter) return ExtraInputError.validInput;

    // Passport format: uppercase alphanumeric, 5–20 chars
    if (validatePassportFormat) {
      final upper = value.trim().toUpperCase();
      if (!_passportRegex.hasMatch(upper)) return ExtraInputError.passportFormat;
    }

    // Driving licence format: alphanumeric + hyphen + space, 5–20 chars
    if (validateDrivingLicenceFormat) {
      final upper = value.trim().toUpperCase();
      if (!_drivingLicenceRegex.hasMatch(upper)) return ExtraInputError.alphanumericFormat;
    }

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
      ExtraInputError.passportFormat => localizations.pleaseEnterAValidPassportNumber,
      ExtraInputError.alphanumericFormat => localizations.pleaseEnterAValidInput,
      ExtraInputError.minNumericValue => isMinutes
          ? localizations.minimumMinutesRequired(minNumericValue ?? 0)
          : localizations.minimumValueRequired(minNumericValue ?? 0),
      ExtraInputError.maxNumericValue => isMinutes
          ? localizations.maximumMinutesAllowed(maxNumericValue ?? 0)
          : localizations.maximumValueAllowed(maxNumericValue ?? 0),
    };
  }
}
