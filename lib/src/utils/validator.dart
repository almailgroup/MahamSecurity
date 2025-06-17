import 'package:security_saas/src/utils/constants.dart';

class Validators {
  static String? validateEmail(String? value) {
    if (value == null || value.isEmpty) {
      return 'Email cannot be empty';
    } else if (!RegExp(r'^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$').hasMatch(value)) {
      return 'Please enter a valid email';
    }
    return null;
  }

  static String? validatePassword(String? value) {
    if (value == null || value.isEmpty) {
      return 'Password cannot be empty';
    } else if (value.length < 6) {
      return 'Password must be at least 6 characters';
    }
    return null;
  }
}

bool isOnlyDigit(String input) => AppConstants.isOnlyDigits.hasMatch(input);

bool hasAtleastOneLetter(String input) => AppConstants.containsAtLeastOneLetter.hasMatch(input);
