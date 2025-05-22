import 'package:flutter/material.dart';

Widget dateBox({required String title, required VoidCallback onTap}) {
  return Expanded(
    child: GestureDetector(
      onTap: onTap,
      child: Container(
        height: 60,
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
        decoration: BoxDecoration(border: Border.all(width: 1.0), borderRadius: BorderRadius.circular(8)),
        child: Center(child: Text(title)),
      ),
    ),
  );
}
int calculateDaysBetween(String? start, String? end) {
  if (start == null || end == null) return 0;

  try {
    final startDate = DateTime.parse(start);
    final endDate = DateTime.parse(end);

    return endDate.difference(startDate).inDays + 1;
  } catch (e) {
    return 0; // return 0 if parsing fails
  }
}