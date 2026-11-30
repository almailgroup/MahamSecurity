import 'package:flutter/services.dart';

class UpperCaseTextFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    return newValue.copyWith(text: newValue.text.toUpperCase());
  }
}

/// Bonus amounts: up to 5 digits, with an optional 2-digit decimal.
class BonusAmountInputFormatter extends TextInputFormatter {
  static final RegExp _pattern = RegExp(r'^\d{1,5}(\.\d{0,2})?$');

  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    final text = newValue.text;
    if (text.isEmpty || _pattern.hasMatch(text)) return newValue;
    return oldValue;
  }
}

class DecimalTextInputFormatter extends TextInputFormatter {
  DecimalTextInputFormatter({this.decimalRange = 2}) : assert(decimalRange >= 0);

  final int decimalRange;

  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    String text = newValue.text;
    if (text == '') return newValue;

    final regex = RegExp('^\\d*\\.?\\d{0,$decimalRange}');
    if (regex.stringMatch(text) != text) {
      return oldValue;
    }
    return newValue;
  }
}
