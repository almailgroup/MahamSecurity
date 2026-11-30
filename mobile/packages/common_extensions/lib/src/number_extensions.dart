import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

extension NumberExtensions on num? {
  String formattedAmount([int? decimalDigits]) {
    final NumberFormat numberFormat = NumberFormat.currency(locale: 'en', customPattern: '##,###.##', decimalDigits: decimalDigits ?? 2);
    final String amountString = numberFormat.format(this ?? 0);
    return amountString;
  }

  num get toRound => ((this ?? 0) % 1 == 0 ? this?.round() : this) ?? 0;


  String? toAmountString() {
    return (this ?? 0) % 1 == 0 ? this?.round().toString() : this?.toStringAsFixed(2);
  }
}

String formatHourMin([int? minute]) {
  int hours = (minute ?? 0) ~/ 60;
  int minutes = (minute ?? 0) % 60;
  return '${hours.toString().padLeft(2, '0')}h ${minutes.toString().padLeft(2, '0')}m';
}

extension LocalizedInt on int {
  String localized(BuildContext context) {
    final locale = Localizations.localeOf(context).languageCode;
    return NumberFormat.decimalPattern(locale).format(this);
  }
}
