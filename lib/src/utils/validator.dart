import 'package:security_saas/src/utils/constants.dart';

bool isOnlyDigit(String input) => AppConstants.isOnlyDigits.hasMatch(input);

bool hasAtleastOneLetter(String input) => AppConstants.containsAtLeastOneLetter.hasMatch(input);
