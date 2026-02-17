import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/validator.dart';

enum UserNameInputError { required, invalidFormat }

class UserNameInput extends FormzInput<String, UserNameInputError> {
  const UserNameInput.pure([String? initialValue]) : super.pure(initialValue ?? '');

  const UserNameInput.dirty(super.value) : super.dirty();

  @override
  UserNameInputError? validator(String value) {
    if (value.isEmpty) return UserNameInputError.required;
    if (!AppConstants.namePatternRegExp.hasMatch(value.trim())) return UserNameInputError.invalidFormat;

    return null;
  }
}

extension UserNameInputExtension on UserNameInputError {
  String getErrorMessage(BuildContext context) {
    return switch (this) {
      UserNameInputError.required => AppLocalizations.current.errorExtraInputRequired,
      UserNameInputError.invalidFormat => AppLocalizations.current.errorInvalidFullName,
    };
  }
}

enum TextInputError { required, invalidFormat, validInput }

class ExtraTextInput extends FormzInput<String, TextInputError> {
  const ExtraTextInput.pure([String? initialValue]) : super.pure(initialValue ?? '');

  const ExtraTextInput.dirty(super.value) : super.dirty();

  @override
  TextInputError? validator(String value) {
    if (value.isEmpty) return TextInputError.required;
    if (value.length < 2) return TextInputError.invalidFormat;
    if (!hasAtleastOneLetter(value)) return TextInputError.validInput;

    return null;
  }
}

extension ExtraTextInputExtension on TextInputError {
  String getErrorMessage(BuildContext context) {
    return switch (this) {
      TextInputError.required => AppLocalizations.current.errorExtraInputRequired,
      TextInputError.invalidFormat => AppLocalizations.of(context).minimum2CharacterRequired,
      TextInputError.validInput => AppLocalizations.of(context).pleaseEnterAValidInput,
    };
  }
}

enum LeaveInputError { required, invalidFormat, dayFormat }

class LeaveInput extends FormzInput<String, LeaveInputError> {
  const LeaveInput.pure([String? initialValue]) : super.pure(initialValue ?? '');

  const LeaveInput.dirty(super.value) : super.dirty();

  @override
  LeaveInputError? validator(String value) {
    if (value.isEmpty) return LeaveInputError.required;
    if (!AppConstants.dayLeaveRegex.hasMatch(value.trim())) return LeaveInputError.invalidFormat;
    if ((value.trim().toInt()) > 365) return LeaveInputError.dayFormat;

    return null;
  }
}

extension LeaveInputExtension on LeaveInputError {
  String getErrorMessage(BuildContext context) {
    return switch (this) {
      LeaveInputError.required => AppLocalizations.current.errorExtraInputRequired,
      LeaveInputError.invalidFormat => AppLocalizations.current.pleaseEnterValidDay,
      LeaveInputError.dayFormat => AppLocalizations.current.pleaseEnterAValueLessThanTheMaximumNumberOf,
    };
  }
}
