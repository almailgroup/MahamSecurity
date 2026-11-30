import 'package:flutter/material.dart';
import 'package:formz/formz.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';

enum ExpiryDateValidationError { empty, pastDate }

class ExpiryDateInput extends FormzInput<String, ExpiryDateValidationError> {
  final bool isRequired;

  const ExpiryDateInput.pure({this.isRequired = true}) : super.pure('');
  const ExpiryDateInput.dirty(super.value, {this.isRequired = true}) : super.dirty();

  @override
  ExpiryDateValidationError? validator(String value) {
    if (isRequired && value.trim().isEmpty) {
      return ExpiryDateValidationError.empty;
    }
    
    if (value.trim().isNotEmpty) {
      try {
        final parsedDate = DateFormat('yyyy-MM-dd').parse(value);
        final now = DateTime.now();
        final today = DateTime(now.year, now.month, now.day);
        
        // If the date is strictly before today, it's invalid.
        if (parsedDate.isBefore(today)) {
          return ExpiryDateValidationError.pastDate;
        }
      } catch (_) {
        // If it's improperly formatted, we can just return empty or pastDate for now
      }
    }
    
    return null;
  }

  String? getErrorMessage(BuildContext context, {String fieldName = 'Expiry Date'}) {
    if (isPure || isValid) return null;
    
    final localizations = AppLocalizations.of(context);
    
    if (error == ExpiryDateValidationError.empty) {
      return localizations.errorExpiryDateRequired(fieldName);
    } else if (error == ExpiryDateValidationError.pastDate) {
      return localizations.errorExpiryDatePastDate(fieldName);
    }
    return null;
  }
}
