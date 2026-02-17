import 'package:country_picker/country_picker.dart';
import 'package:equatable/equatable.dart';
import 'package:flutter/material.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/validator.dart';

enum MobileInputError { required, invalidMobileFormat }

class MobileInput extends FormzInput<String, MobileInputError> with EquatableMixin {
  final PhoneDetail? phoneDetail;

  const MobileInput.pure([super.value = '', this.phoneDetail]) : super.pure();

  const MobileInput.dirty(super.value, this.phoneDetail) : super.dirty();

  @override
  MobileInputError? validator(String value) {
    final trimmedValue = value.trim();
    final phoneDetail = this.phoneDetail;

    if (trimmedValue.isEmpty) {
      return MobileInputError.required;
    }

    if (phoneDetail != null && isOnlyDigit(trimmedValue)) {
      String phone = trimmedValue.replaceAll(' ', '');
      // Ignore leading 0 for length validation
      if (phone.startsWith('0')) {
        phone = phone.substring(1);
      }
      if (phone.length < phoneDetail.minLength || phone.length > phoneDetail.maxLength) {
        return MobileInputError.invalidMobileFormat;
      }
      return null;
    }

    return MobileInputError.invalidMobileFormat; // fallback for non-digit or null phoneDetail
  }

  @override
  List<Object?> get props => [value, phoneDetail];
}

extension MobileInputExtension on MobileInputError {
  String getErrorMessage(BuildContext context) {
    return switch (this) {
      MobileInputError.required => AppLocalizations.current.pleaseEnterMobileNumber,
      MobileInputError.invalidMobileFormat => AppLocalizations.current.errorMobileInvalidFormat,
    };
  }
}
