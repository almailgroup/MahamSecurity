import 'package:flutter/material.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/utils/constants.dart';

import '../../localization/generated/l10n.dart';

enum UserNameInputError { required,invalidFormat }

class UserNameInput extends FormzInput<String, UserNameInputError> {
  const UserNameInput.pure([String? initialValue]) : super.pure(initialValue ?? '');

  const UserNameInput.dirty(super.value) : super.dirty();

  @override
  UserNameInputError? validator(String value) {
    if (value.isEmpty) return UserNameInputError.required;
    if (!AppConstants.namePatternRegExp.hasMatch(value)) return UserNameInputError.invalidFormat;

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
