import 'package:flutter/material.dart';
import 'package:security_saas/src/utils/enum.dart';

class ReleaseSalaryArgs {
  final String? guardId;

  const ReleaseSalaryArgs({this.guardId});

  Map<String, dynamic> toMap() {
    return {'guardId': guardId};
  }

  factory ReleaseSalaryArgs.fromMap(Map<String, dynamic> map) {
    return ReleaseSalaryArgs(guardId: map['guardId'] as String);
  }
}

List<DropdownMenuItem<int>> getDropdownMonths(String joinDateString) {
  if (joinDateString.isEmpty) return [];

  DateTime? joinDate;
  try {
    joinDate = DateTime.parse(joinDateString);
  } catch (e) {
    debugPrint('Invalid date format: $joinDateString');
    return [];
  }

  final now = DateTime.now();

  if (joinDate.year != now.year) return [];

  return Month.values
      .where((month) => month.value >= (joinDate?.month ?? 0) && month.value <= now.month)
      .map((month) => DropdownMenuItem<int>(value: month.value, child: Text(month.label)))
      .toList();
}
