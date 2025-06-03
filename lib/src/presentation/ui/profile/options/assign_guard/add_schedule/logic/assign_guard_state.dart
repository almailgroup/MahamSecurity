import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AssignGuardState extends Equatable with FormzMixin {
  final ExtraInput site;
  final ExtraInput shift;
  final ExtraInput guard;
  final ExtraInput fromDate;
  final ExtraInput toDate;
  final ExtraInput instruction;
  final List<SiteData> siteList;
  final List<InstructionResponse> instructionList;
  final List<String> selectedInstructionList;
  final List<GuardResponseData> guardList;
  final List<ShiftingModel> shiftList;
  final ScheduleResponseData? args;
  final ProgressStatus<bool> status;

  const AssignGuardState({
    this.site = const ExtraInput.pure(),
    this.shift = const ExtraInput.pure(),
    this.guard = const ExtraInput.pure(),
    this.fromDate = const ExtraInput.pure(),
    this.toDate = const ExtraInput.pure(),
    this.instruction = const ExtraInput.pure(),
    this.siteList = const [],
    this.instructionList = const [],
    this.selectedInstructionList = const [],
    this.guardList = const [],
    this.shiftList = const [],
    this.args,
    this.status = const ProgressStatus.initial(),
  });

  @override
  // TODO: implement props
  List<Object?> get props => [
    site,
    shift,
    guard,
    status,
    fromDate,
    toDate,
    siteList,
    guardList,
    shiftList,
    instruction,
    instructionList,
    selectedInstructionList,
    args,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [site, shift, guard, fromDate, toDate];

  AssignGuardState copyWith({
    ExtraInput? site,
    ExtraInput? shift,
    ExtraInput? guard,
    ExtraInput? fromDate,
    ExtraInput? toDate,
    ExtraInput? instruction,
    List<SiteData>? siteList,
    List<InstructionResponse>? instructionList,
    List<String>? selectedInstructionList,
    List<GuardResponseData>? guardList,
    List<ShiftingModel>? shiftList,
    ScheduleResponseData? args,
    ProgressStatus<bool>? status,
  }) {
    return AssignGuardState(
      site: site ?? this.site,
      shift: shift ?? this.shift,
      guard: guard ?? this.guard,
      fromDate: fromDate ?? this.fromDate,
      toDate: toDate ?? this.toDate,
      instruction: instruction ?? this.instruction,
      siteList: siteList ?? this.siteList,
      instructionList: instructionList ?? this.instructionList,
      selectedInstructionList: selectedInstructionList ?? this.selectedInstructionList,
      guardList: guardList ?? this.guardList,
      shiftList: shiftList ?? this.shiftList,
      args: args ?? this.args,
      status: status ?? this.status,
    );
  }
}
