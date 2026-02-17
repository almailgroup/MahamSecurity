import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';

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
    this.dailyDurations = const {},
    this.leaveTypeData,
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
  final ProgressStatus<bool> status;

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
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [leaveType, note, startDate, endDate, guard];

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
    ProgressStatus<bool>? status,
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
      leaveTypeData: leaveTypeData ?? this.leaveTypeData,
      guardList: guardList ?? this.guardList,
      status: status ?? this.status,
    );
  }
}
