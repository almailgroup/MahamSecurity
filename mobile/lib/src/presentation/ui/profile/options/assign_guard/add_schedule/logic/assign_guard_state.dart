import 'package:common_extensions/common_extensions.dart';
import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AssignGuardState extends Equatable with FormzMixin {
  final ExtraInput site;
  final ExtraInput shift;
  final ExtraInput guard;
  final ExtraInput assigneeType;
  final ExtraInput fromDate;
  final ExtraInput toDate;
  final ExtraInput instruction;
  final List<SiteData> siteList;
  final List<InstructionResponse> instructionList;
  final List<String> selectedInstructionList;
  final List<GuardResponseData> guardList;
  final List<SiteSupervisorListItem> siteSupervisorList;
  final List<ShiftingModel> shiftList;
  final ScheduleResponseData? args;
  final ProgressStatus<bool> status;
  final bool guardListLoaded;
  final bool siteSupervisorListLoaded;
  final bool siteListLoaded;
  final bool shiftListLoaded;

  TaskAssigneeType? get selectedAssigneeType => TaskAssigneeType.fromLabel(assigneeType.value);

  bool get isSiteSupervisorAssignee => selectedAssigneeType == TaskAssigneeType.site;

  bool get hasActiveEmployees => guardList.any((e) => e.isActive == ActiveStatus.active.value);

  bool get hasActiveSiteSupervisors => siteSupervisorList.isNotEmpty;

  bool get hasActiveAssignees => isSiteSupervisorAssignee ? hasActiveSiteSupervisors : hasActiveEmployees;

  bool get hasActiveSite => siteList.any((e) => e.isActive == ActiveStatus.active.value);

  bool get hasInactiveAssignedSite {
    final siteId = args?.site?.id;
    if (siteId.isNullOrEmpty) return false;
    final assignedSite = siteList.firstWhereOrNull((e) => e.id == siteId);
    return assignedSite == null || assignedSite.isActive != ActiveStatus.active.value;
  }

  bool get hasActiveShiftsForSelectedSite => shiftList.any((e) => e.isActive == ActiveStatus.active.value);

  bool get prerequisitesLoaded => guardListLoaded && siteSupervisorListLoaded && siteListLoaded;

  bool get hasMissingShiftsForSelectedSite =>
      site.value.isNotEmpty && shiftListLoaded && !hasActiveShiftsForSelectedSite;

  bool get hasMissingPrerequisites {
    if (!prerequisitesLoaded) return false;
    if (!hasActiveAssignees) return true;
    if (!hasActiveSite || hasInactiveAssignedSite) return true;
    if (hasMissingShiftsForSelectedSite) return true;
    return false;
  }

  const AssignGuardState({
    this.site = const ExtraInput.pure(),
    this.shift = const ExtraInput.pure(),
    this.guard = const ExtraInput.pure(),
    this.assigneeType = const ExtraInput.pure(),
    this.fromDate = const ExtraInput.pure(),
    this.toDate = const ExtraInput.pure(),
    this.instruction = const ExtraInput.pure(),
    this.siteList = const [],
    this.instructionList = const [],
    this.selectedInstructionList = const [],
    this.guardList = const [],
    this.siteSupervisorList = const [],
    this.shiftList = const [],
    this.args,
    this.status = const ProgressStatus.initial(),
    this.guardListLoaded = false,
    this.siteSupervisorListLoaded = false,
    this.siteListLoaded = false,
    this.shiftListLoaded = false,
  });

  @override
  List<Object?> get props => [
    site,
    shift,
    guard,
    assigneeType,
    status,
    fromDate,
    toDate,
    siteList,
    guardList,
    siteSupervisorList,
    shiftList,
    instruction,
    instructionList,
    selectedInstructionList,
    args,
    guardListLoaded,
    siteSupervisorListLoaded,
    siteListLoaded,
    shiftListLoaded,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [assigneeType, site, shift, guard, fromDate, toDate];

  AssignGuardState copyWith({
    ExtraInput? site,
    ExtraInput? shift,
    ExtraInput? guard,
    ExtraInput? assigneeType,
    ExtraInput? fromDate,
    ExtraInput? toDate,
    ExtraInput? instruction,
    List<SiteData>? siteList,
    List<InstructionResponse>? instructionList,
    List<String>? selectedInstructionList,
    List<GuardResponseData>? guardList,
    List<SiteSupervisorListItem>? siteSupervisorList,
    List<ShiftingModel>? shiftList,
    ScheduleResponseData? args,
    ProgressStatus<bool>? status,
    bool? guardListLoaded,
    bool? siteSupervisorListLoaded,
    bool? siteListLoaded,
    bool? shiftListLoaded,
  }) {
    return AssignGuardState(
      site: site ?? this.site,
      shift: shift ?? this.shift,
      guard: guard ?? this.guard,
      assigneeType: assigneeType ?? this.assigneeType,
      fromDate: fromDate ?? this.fromDate,
      toDate: toDate ?? this.toDate,
      instruction: instruction ?? this.instruction,
      siteList: siteList ?? this.siteList,
      instructionList: instructionList ?? this.instructionList,
      selectedInstructionList: selectedInstructionList ?? this.selectedInstructionList,
      guardList: guardList ?? this.guardList,
      siteSupervisorList: siteSupervisorList ?? this.siteSupervisorList,
      shiftList: shiftList ?? this.shiftList,
      args: args ?? this.args,
      status: status ?? this.status,
      guardListLoaded: guardListLoaded ?? this.guardListLoaded,
      siteSupervisorListLoaded: siteSupervisorListLoaded ?? this.siteSupervisorListLoaded,
      siteListLoaded: siteListLoaded ?? this.siteListLoaded,
      shiftListLoaded: shiftListLoaded ?? this.shiftListLoaded,
    );
  }
}
