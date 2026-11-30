import 'package:common_extensions/common_extensions.dart';
import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';

import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class LeaveState extends Equatable with FormzMixin {
  const LeaveState({
    this.args,
    this.leaveType = const ExtraInput.pure(),
    this.note = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.startDate = const ExtraInput.pure(),
    this.endDate = const ExtraInput.pure(),
    this.guard = const ExtraInput.pure(),
    this.fromCustomHalfDay = '',
    this.toCustomHalfDay = '',
    this.selectedIndex = 0,
    this.leaveDaysCount = 0.0,
    this.leaveDocuments = const [],
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.leaveDocument = const [],
    this.guardList = const [],
    this.siteSupervisorList = const [],
    this.assigneeUserType = 5,
    this.dailyDurations = const {},
    this.leaveTypeData,
    this.leaveTypesList = const [],
    this.isLoading = false,
    this.selectedWeekOffDays = const [],
    this.holidays = const [],
    this.selectedJoinDate,
    this.subjectSchedules = const [],
    this.subjectSchedulesLoaded = false,
  });

  final LeaveResponseData? args;
  final ExtraInput leaveType;
  final ExtraInput note;
  final ExtraInput startDate;
  final ExtraInput endDate;
  final ExtraInput guard;
  final String fromCustomHalfDay;
  final String toCustomHalfDay;
  final int selectedIndex;
  final double leaveDaysCount;
  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final List<DocumentResponseModel> leaveDocuments;
  final List<UploadFileResponse>? leaveDocument;
  final Map<DateTime, String> dailyDurations;
  final LeaveData? leaveTypeData;
  final List<GuardResponseData> guardList;
  final List<SiteSupervisorListItem> siteSupervisorList;

  /// Employee is 5, matching [UserType.guard]. A const constructor cannot read the enum.
  final int assigneeUserType;
  final ProgressStatus<bool> status;
  final List<LeaveTypeData> leaveTypesList;
  final bool isLoading;
  final List<int> selectedWeekOffDays;
  final List<HolidayResponseData> holidays;
  final DateTime? selectedJoinDate;
  final List<ScheduleResponseData> subjectSchedules;
  final bool subjectSchedulesLoaded;

  @override
  List<Object?> get props => [
    args,
    leaveType,
    note,
    status,
    startDate,
    endDate,
    selectedIndex,
    leaveDaysCount,
    fromCustomHalfDay,
    toCustomHalfDay,
    selectImageList,
    removeSelectImageList,
    leaveDocuments,
    leaveDocument,
    dailyDurations,
    leaveTypeData,
    guard,
    guardList,
    siteSupervisorList,
    assigneeUserType,
    leaveTypesList,
    isLoading,
    selectedWeekOffDays,
    holidays,
    selectedJoinDate,
    subjectSchedules,
    subjectSchedulesLoaded,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [leaveType, note, startDate, endDate, guard];

  bool get requiresDocument {
    final selected = leaveTypesList.firstWhereOrNull((e) => e.leaveName == leaveType.value);
    return selected?.medicalDocumentRequired == true;
  }

  bool get isDocumentMissing => requiresDocument && selectImageList.isEmpty;

  /// Matched advance-notice tier when the selected dates do not meet it.
  /// Uses the highest rule whose leave days are still within the requested duration.
  /// If the request is shorter than every tier, the smallest tier applies.
  ({int leaveDays, int applyBeforeDays})? advanceNoticeViolation(DateTime today) {
    final selected = leaveTypesList.firstWhereOrNull((e) => e.leaveName == leaveType.value);
    if (selected == null || !selected.advanceNoticeRequired) return null;

    final rules = selected.advanceNoticeDays;
    if (rules == null || rules.isEmpty || leaveDaysCount <= 0) return null;

    final normalized = rules.where((rule) => rule.leaveDays > 0 && rule.applyBeforeDays > 0).toList()
      ..sort((a, b) => b.leaveDays.compareTo(a.leaveDays));
    if (normalized.isEmpty) return null;

    AdvanceNoticeDaysData? matched;
    for (final rule in normalized) {
      if (rule.leaveDays <= leaveDaysCount) {
        matched = rule;
        break;
      }
    }
    matched ??= normalized.last;

    final earliest = _earliestLeaveDay;
    if (earliest == null) return null;

    final todayDay = DateTime(today.year, today.month, today.day);
    final daysUntilLeave = earliest.difference(todayDay).inDays;
    if (daysUntilLeave >= matched.applyBeforeDays) return null;
    return (leaveDays: matched.leaveDays, applyBeforeDays: matched.applyBeforeDays);
  }

  DateTime? get _earliestLeaveDay {
    if (dailyDurations.isNotEmpty) {
      DateTime? earliest;
      for (final day in dailyDurations.keys) {
        final normalized = DateTime(day.year, day.month, day.day);
        if (earliest == null || normalized.isBefore(earliest)) earliest = normalized;
      }
      return earliest;
    }
    final start = DateTime.tryParse(startDate.value);
    if (start == null) return null;
    return DateTime(start.year, start.month, start.day);
  }

  LeaveState copyWith({
    LeaveResponseData? args,
    ExtraInput? leaveType,
    ExtraInput? note,
    ExtraInput? startDate,
    ExtraInput? endDate,
    ExtraInput? guard,
    String? fromCustomHalfDay,
    String? toCustomHalfDay,
    int? selectedIndex,
    double? leaveDaysCount,
    List<dynamic>? selectImageList,
    List<dynamic>? removeSelectImageList,
    List<DocumentResponseModel>? leaveDocuments,
    List<UploadFileResponse>? leaveDocument,
    Map<DateTime, String>? dailyDurations,
    LeaveData? leaveTypeData,
    List<GuardResponseData>? guardList,
    List<SiteSupervisorListItem>? siteSupervisorList,
    int? assigneeUserType,
    ProgressStatus<bool>? status,
    List<LeaveTypeData>? leaveTypesList,
    bool? isLoading,
    List<int>? selectedWeekOffDays,
    List<HolidayResponseData>? holidays,
    DateTime? selectedJoinDate,
    bool clearSelectedJoinDate = false,
    bool clearLeaveTypeData = false,
    List<ScheduleResponseData>? subjectSchedules,
    bool? subjectSchedulesLoaded,
  }) {
    return LeaveState(
      args: args ?? this.args,
      leaveType: leaveType ?? this.leaveType,
      note: note ?? this.note,
      startDate: startDate ?? this.startDate,
      endDate: endDate ?? this.endDate,
      guard: guard ?? this.guard,
      fromCustomHalfDay: fromCustomHalfDay ?? this.fromCustomHalfDay,
      toCustomHalfDay: toCustomHalfDay ?? this.toCustomHalfDay,
      selectedIndex: selectedIndex ?? this.selectedIndex,
      leaveDaysCount: leaveDaysCount ?? this.leaveDaysCount,
      selectImageList: selectImageList ?? this.selectImageList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      leaveDocuments: leaveDocuments ?? this.leaveDocuments,
      leaveDocument: leaveDocument ?? this.leaveDocument,
      dailyDurations: dailyDurations ?? this.dailyDurations,
      leaveTypeData: clearLeaveTypeData ? null : (leaveTypeData ?? this.leaveTypeData),
      guardList: guardList ?? this.guardList,
      siteSupervisorList: siteSupervisorList ?? this.siteSupervisorList,
      assigneeUserType: assigneeUserType ?? this.assigneeUserType,
      status: status ?? this.status,
      leaveTypesList: leaveTypesList ?? this.leaveTypesList,
      isLoading: isLoading ?? this.isLoading,
      selectedWeekOffDays: selectedWeekOffDays ?? this.selectedWeekOffDays,
      holidays: holidays ?? this.holidays,
      selectedJoinDate: clearSelectedJoinDate ? null : (selectedJoinDate ?? this.selectedJoinDate),
      subjectSchedules: subjectSchedules ?? this.subjectSchedules,
      subjectSchedulesLoaded: subjectSchedulesLoaded ?? this.subjectSchedulesLoaded,
    );
  }
}
