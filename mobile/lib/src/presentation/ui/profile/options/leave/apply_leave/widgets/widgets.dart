import 'package:common_extensions/common_extensions.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/utils/enum.dart';

int toApiWeekDay(DateTime date) => date.weekday == DateTime.sunday ? 0 : date.weekday;

bool isWeekOffDay(DateTime date, List<int> weekOffDays) {
  if (weekOffDays.isEmpty) return false;
  return weekOffDays.contains(toApiWeekDay(date));
}

int calculateDaysBetween(String? start, String? end, {List<int> weekOffDays = const []}) {
  if (start == null || end == null) return 0;

  try {
    final startDate = DateTime.parse(start);
    final endDate = DateTime.parse(end);
    final rangeStart = DateTime(startDate.year, startDate.month, startDate.day);
    final rangeEnd = DateTime(endDate.year, endDate.month, endDate.day);

    if (weekOffDays.isEmpty) {
      return rangeEnd.difference(rangeStart).inDays + 1;
    }

    var count = 0;
    var current = rangeStart;
    while (!current.isAfter(rangeEnd)) {
      if (!isWeekOffDay(current, weekOffDays)) count++;
      current = current.add(const Duration(days: 1));
    }
    return count;
  } catch (e) {
    return 0;
  }
}

List<DateTime> getWorkingDateRange(DateTime start, DateTime end, {List<int> weekOffDays = const []}) {
  final rangeStart = DateTime(start.year, start.month, start.day);
  final rangeEnd = DateTime(end.year, end.month, end.day);

  if (weekOffDays.isEmpty) {
    return List.generate(rangeEnd.difference(rangeStart).inDays + 1, (i) {
      return DateTime(rangeStart.year, rangeStart.month, rangeStart.day + i);
    });
  }

  final days = <DateTime>[];
  var current = rangeStart;
  while (!current.isAfter(rangeEnd)) {
    if (!isWeekOffDay(current, weekOffDays)) {
      days.add(current);
    }
    current = current.add(const Duration(days: 1));
  }
  return days;
}

sealed class LeaveRangeEntry {}

class LeaveWorkingDay extends LeaveRangeEntry {
  LeaveWorkingDay(this.date);

  final DateTime date;
}

class LeaveNonWorkingSpan extends LeaveRangeEntry {
  LeaveNonWorkingSpan({required this.start, required this.end, required this.label});

  final DateTime start;
  final DateTime end;
  final String label;
}

/// Working days stay selectable. Consecutive week offs or holidays with the same label collapse into one notice.
List<LeaveRangeEntry> buildLeaveRangeEntries({
  required DateTime start,
  required DateTime end,
  required String? Function(DateTime day) nonWorkingLabel,
}) {
  final rangeStart = DateTime(start.year, start.month, start.day);
  final rangeEnd = DateTime(end.year, end.month, end.day);
  if (rangeEnd.isBefore(rangeStart)) return const [];

  final entries = <LeaveRangeEntry>[];
  DateTime? spanStart;
  DateTime? spanEnd;
  String? spanLabel;

  void flushSpan() {
    if (spanStart == null || spanEnd == null || spanLabel == null) return;
    entries.add(LeaveNonWorkingSpan(start: spanStart!, end: spanEnd!, label: spanLabel!));
    spanStart = null;
    spanEnd = null;
    spanLabel = null;
  }

  var current = rangeStart;
  while (!current.isAfter(rangeEnd)) {
    final label = nonWorkingLabel(current);
    if (label == null || label.isEmpty) {
      flushSpan();
      entries.add(LeaveWorkingDay(current));
    } else if (spanLabel == label && spanEnd != null && current.difference(spanEnd!).inDays == 1) {
      spanEnd = current;
    } else {
      flushSpan();
      spanStart = current;
      spanEnd = current;
      spanLabel = label;
    }
    current = current.add(const Duration(days: 1));
  }
  flushSpan();
  return entries;
}

bool hasOnlyNonWorkingDaysInRange({
  required String? start,
  required String? end,
  required List<int> weekOffDays,
}) {
  if (start == null || end == null || start.isEmpty || end.isEmpty) return false;
  if (weekOffDays.isEmpty) return false;

  try {
    final startDate = DateTime.parse(start);
    final endDate = DateTime.parse(end);
    final rangeStart = DateTime(startDate.year, startDate.month, startDate.day);
    final rangeEnd = DateTime(endDate.year, endDate.month, endDate.day);
    if (rangeEnd.isBefore(rangeStart)) return false;

    var hasAnyDay = false;
    var current = rangeStart;
    while (!current.isAfter(rangeEnd)) {
      hasAnyDay = true;
      if (!isWeekOffDay(current, weekOffDays)) return false;
      current = current.add(const Duration(days: 1));
    }
    return hasAnyDay;
  } catch (_) {
    return false;
  }
}

class LeaveScheduleConflict {
  const LeaveScheduleConflict({required this.workingDays, required this.noActiveSchedule});

  final List<DateTime> workingDays;
  final bool noActiveSchedule;
}

/// Dates that would show the site-schedule error on apply leave.
/// Returns null while schedules are still loading, and when the range is allowed.
LeaveScheduleConflict? leaveScheduleConflict({
  required bool showWarnings,
  required bool isEdit,
  required bool schedulesLoaded,
  required List<ScheduleResponseData> schedules,
  required String? startValue,
  required String? endValue,
  required List<int> weekOffDays,
  required String timezone,
}) {
  if (!showWarnings || isEdit || !schedulesLoaded) return null;
  final workingDays = _workingDaysInLeaveRange(startValue, endValue, weekOffDays);
  if (workingDays.isEmpty) return null;

  final windows = <({DateTime start, DateTime end})>[];
  for (final schedule in schedules) {
    if (schedule.isCancel != null && schedule.isCancel != CancelStatus.active.value) continue;
    final windowStart = _scheduleCalendarDay(schedule.fromDate, timezone);
    final windowEnd = _scheduleCalendarDay(schedule.toDate, timezone);
    if (windowStart == null || windowEnd == null || windowEnd.isBefore(windowStart)) continue;
    windows.add((start: windowStart, end: windowEnd));
  }

  final uncovered = workingDays.where((day) {
    return !windows.any((window) => !day.isBefore(window.start) && !day.isAfter(window.end));
  }).toList();
  if (uncovered.isEmpty) return null;
  return LeaveScheduleConflict(workingDays: uncovered, noActiveSchedule: windows.isEmpty);
}

/// True when Apply must stay disabled: a schedule error is showing, or dates are
/// selected and the schedule check has not finished yet.
bool leaveScheduleBlocksApply({
  required bool showWarnings,
  required bool isEdit,
  required bool schedulesLoaded,
  required List<ScheduleResponseData> schedules,
  required String? startValue,
  required String? endValue,
  required List<int> weekOffDays,
  required String timezone,
}) {
  if (!showWarnings || isEdit) return false;
  if (_workingDaysInLeaveRange(startValue, endValue, weekOffDays).isEmpty) return false;
  if (!schedulesLoaded) return true;
  return leaveScheduleConflict(
        showWarnings: showWarnings,
        isEdit: isEdit,
        schedulesLoaded: schedulesLoaded,
        schedules: schedules,
        startValue: startValue,
        endValue: endValue,
        weekOffDays: weekOffDays,
        timezone: timezone,
      ) !=
      null;
}

List<DateTime> _workingDaysInLeaveRange(String? startValue, String? endValue, List<int> weekOffDays) {
  final start = DateTime.tryParse(startValue ?? '');
  final end = DateTime.tryParse(endValue ?? '');
  if (start == null || end == null) return const [];

  final rangeStart = DateTime(start.year, start.month, start.day);
  final rangeEnd = DateTime(end.year, end.month, end.day);
  if (rangeEnd.isBefore(rangeStart)) return const [];

  final workingDays = <DateTime>[];
  var current = rangeStart;
  while (!current.isAfter(rangeEnd)) {
    if (!isWeekOffDay(current, weekOffDays)) workingDays.add(current);
    current = current.add(const Duration(days: 1));
  }
  return workingDays;
}

DateTime? _scheduleCalendarDay(DateTime? value, String timezone) {
  if (value == null) return null;
  if (timezone.isNotEmpty) {
    final formatted = value.convertUtcToZone(timezone, 'yyyy-MM-dd');
    final parsed = DateTime.tryParse(formatted);
    if (parsed != null) return DateTime(parsed.year, parsed.month, parsed.day);
  }
  final local = value.toLocal();
  return DateTime(local.year, local.month, local.day);
}

bool hasZeroLeaveBalance({
  required bool isEdit,
  required bool isLoading,
  required bool hasSelectedPerson,
  required LeaveData? leaveTypeData,
}) {
  if (isEdit || isLoading || !hasSelectedPerson || leaveTypeData == null) return false;
  final balances = leaveTypeData.leaveBalancesRaw ?? const <dynamic>[];
  if (balances.isEmpty) return true;

  var sawBalance = false;
  var maxRemaining = 0.0;
  for (final item in balances) {
    if (item is! Map) continue;
    sawBalance = true;
    final remaining = _balanceNumber(item['remaining'] ?? item['remainingDays']);
    final allocated = _balanceNumber(item['allocatedDays'] ?? item['allowed']) ?? 0;
    final taken = _balanceNumber(item['takenDays'] ?? item['consumed']) ?? 0;
    final value = remaining ?? (allocated - taken);
    if (value > maxRemaining) maxRemaining = value;
  }
  if (!sawBalance) return true;
  return maxRemaining <= 0;
}

double? _balanceNumber(dynamic value) {
  if (value is num) return value.toDouble();
  if (value == null) return null;
  return double.tryParse(value.toString());
}
