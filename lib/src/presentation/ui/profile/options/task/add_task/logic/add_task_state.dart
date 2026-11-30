import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

String siteSupervisorPickerLabel(SiteSupervisorListItem item) {
  final name = item.name?.trim() ?? '';
  final email = item.email?.trim() ?? '';
  if (name.isNotEmpty && email.isNotEmpty) return '$name ($email)';
  return name.isNotEmpty ? name : email;
}

final class AddTaskState extends Equatable with FormzMixin {
  final ExtraInput title;
  final ExtraInput taskType;
  final ExtraInput assigneeType;
  final ExtraInput assignee;
  final ExtraInput schedule;
  final ExtraInput fromDate;
  final ExtraInput toDate;
  final ExtraInput priority;
  final ExtraInput description;
  final List<GuardResponseData> guardList;
  final List<SiteSupervisorListItem> siteList;
  final List<ActiveScheduleResponse> scheduleList;
  final ActiveScheduleResponse? selectedSchedule;
  final String selectedScheduleId;
  final List<int> daysOfWeek;
  final bool isGuardListLoading;
  final bool isSiteListLoading;
  final bool isScheduleListLoading;
  final TaskResponseData? args;
  final ProgressStatus<bool> status;
  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final List<DocumentResponseModel> taskDocuments;
  final List<UploadFileResponse>? taskDocument;

  const AddTaskState({
    this.title = const ExtraInput.pure(),
    this.taskType = const ExtraInput.pure(),
    this.assigneeType = const ExtraInput.pure(),
    this.assignee = const ExtraInput.pure(),
    this.schedule = const ExtraInput.pure('', 2, 10000, false, false),
    this.fromDate = const ExtraInput.pure(),
    this.toDate = const ExtraInput.pure('', 2, 10000, false, false),
    this.priority = const ExtraInput.pure(),
    this.description = const ExtraInput.pure(),
    this.guardList = const [],
    this.siteList = const [],
    this.scheduleList = const [],
    this.selectedSchedule,
    this.selectedScheduleId = '',
    this.daysOfWeek = const [],
    this.isGuardListLoading = false,
    this.isSiteListLoading = false,
    this.isScheduleListLoading = false,
    this.args,
    this.status = const ProgressStatus.initial(),
    this.taskDocuments = const [],
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.taskDocument = const [],
  });

  TaskType? get selectedTaskType => TaskType.fromLocalizedLabel(taskType.value);

  TaskAssigneeType? get selectedAssigneeType => TaskAssigneeType.fromLabel(assigneeType.value);

  bool get isEmployeeAssignee => selectedAssigneeType == TaskAssigneeType.employee;

  bool get isSiteAssignee => selectedAssigneeType == TaskAssigneeType.site;

  bool get showEndDate {
    final type = selectedTaskType;
    return type == TaskType.daily || type == TaskType.weekly;
  }

  bool get showRepeatOn => selectedTaskType == TaskType.weekly;

  bool get showSchedule =>
      (isEmployeeAssignee || isSiteAssignee) &&
      assignee.value.isNotEmpty &&
      args?.moduleType != FormActionType.edit.value;

  bool get isEditMode => args?.moduleType == FormActionType.edit.value;

  bool get isSubmitting => status is ProgressStatusProcessing<bool>;

  bool get isEndDateBeforeStartDate {
    if (fromDate.value.isEmpty || toDate.value.isEmpty) return false;
    try {
      final from = DateFormat('yyyy-MM-dd').parse(fromDate.value);
      final to = DateFormat('yyyy-MM-dd').parse(toDate.value);
      return to.isBefore(from);
    } catch (_) {
      return false;
    }
  }

  /// Returns a required version of [toDate] when end date is mandatory (daily/weekly).
  ExtraInput get effectiveToDate {
    if (!showEndDate) return toDate;
    // Re-wrap current value as required so Formz treats an empty value as invalid.
    if (toDate.isPure) {
      return ExtraInput.pure(toDate.value, 2, 10000, false, true);
    }
    return ExtraInput.dirty(toDate.value, isRequired: true);
  }

  @override
  List<FormzInput<Object, Object?>> get inputs {
    final fields = <FormzInput<Object, Object?>>[
      title,
      taskType,
      assigneeType,
      assignee,
      priority,
      description,
      fromDate,
    ];
    if (showEndDate) {
      fields.add(effectiveToDate);
    }
    return fields;
  }

  @override
  bool get isValid {
    if (isSubmitting) return false;
    if (!Formz.validate(inputs)) return false;
    if (showSchedule && selectedScheduleId.isEmpty) {
      return false;
    }
    if (showEndDate && isEndDateBeforeStartDate) return false;
    if (showRepeatOn && daysOfWeek.isEmpty) return false;
    return true;
  }

  @override
  List<Object?> get props => [
    title,
    taskType,
    assigneeType,
    assignee,
    schedule,
    status,
    fromDate,
    toDate,
    priority,
    guardList,
    siteList,
    scheduleList,
    selectedSchedule,
    selectedScheduleId,
    daysOfWeek,
    isGuardListLoading,
    isSiteListLoading,
    isScheduleListLoading,
    description,
    args,
    selectImageList,
    removeSelectImageList,
    taskDocuments,
    taskDocument,
  ];

  AddTaskState copyWith({
    ExtraInput? title,
    ExtraInput? taskType,
    ExtraInput? assigneeType,
    ExtraInput? assignee,
    ExtraInput? schedule,
    ExtraInput? fromDate,
    ExtraInput? toDate,
    ExtraInput? priority,
    ExtraInput? description,
    List<GuardResponseData>? guardList,
    List<SiteSupervisorListItem>? siteList,
    List<ActiveScheduleResponse>? scheduleList,
    ActiveScheduleResponse? selectedSchedule,
    bool clearSelectedSchedule = false,
    String? selectedScheduleId,
    List<int>? daysOfWeek,
    bool? isGuardListLoading,
    bool? isSiteListLoading,
    bool? isScheduleListLoading,
    TaskResponseData? args,
    ProgressStatus<bool>? status,
    List<dynamic>? selectImageList,
    List<dynamic>? removeSelectImageList,
    List<DocumentResponseModel>? taskDocuments,
    List<UploadFileResponse>? taskDocument,
  }) {
    return AddTaskState(
      title: title ?? this.title,
      taskType: taskType ?? this.taskType,
      assigneeType: assigneeType ?? this.assigneeType,
      assignee: assignee ?? this.assignee,
      schedule: schedule ?? this.schedule,
      fromDate: fromDate ?? this.fromDate,
      toDate: toDate ?? this.toDate,
      priority: priority ?? this.priority,
      description: description ?? this.description,
      guardList: guardList ?? this.guardList,
      siteList: siteList ?? this.siteList,
      scheduleList: scheduleList ?? this.scheduleList,
      selectedSchedule: clearSelectedSchedule ? null : (selectedSchedule ?? this.selectedSchedule),
      selectedScheduleId: selectedScheduleId ?? this.selectedScheduleId,
      daysOfWeek: daysOfWeek ?? this.daysOfWeek,
      isGuardListLoading: isGuardListLoading ?? this.isGuardListLoading,
      isSiteListLoading: isSiteListLoading ?? this.isSiteListLoading,
      isScheduleListLoading: isScheduleListLoading ?? this.isScheduleListLoading,
      args: args ?? this.args,
      status: status ?? this.status,
      selectImageList: selectImageList ?? this.selectImageList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      taskDocuments: taskDocuments ?? this.taskDocuments,
      taskDocument: taskDocument ?? this.taskDocument,
    );
  }
}
