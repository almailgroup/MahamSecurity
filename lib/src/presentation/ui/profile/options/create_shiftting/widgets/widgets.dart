import 'package:flutter/material.dart';

Future<TimeOfDay?> onTimePickerOpen(BuildContext context) async {
  final TimeOfDay now = TimeOfDay.now();
  return await showTimePicker(context: context, initialTime: now, initialEntryMode: TimePickerEntryMode.dialOnly);
}
