import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/cupertino.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/services/network/request/leave_request.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

import 'apply_leave_state.dart';

base class LeaveCubit extends BaseCubit<LeaveState> {
  LeaveCubit({
    this.args,
    required LoadingHandler loadingHandler,
    required LeaveRepository leaveRepository,
    required UserRepository userRepository,
    required GuardRepository guardRepository,
    required CommonRepository commonRepository,
  }) : _userRepository = userRepository,
       _leaveRepository = leaveRepository,
       _loadingHandler = loadingHandler,
       _guardRepository = guardRepository,
       _commonRepository = commonRepository,
       super(
         LeaveState(
           args: args,
           fromCustomHalfDay: LeaveOptions.firstHalf.title,
           toCustomHalfDay: LeaveOptions.secondHalf.title,
         ),
       );
  final LeaveResponseData? args;
  final UserRepository _userRepository;
  final LeaveRepository _leaveRepository;
  final LoadingHandler _loadingHandler;
  final GuardRepository _guardRepository;
  final CommonRepository _commonRepository;

  void setData({
    required BuildContext context,
    required String guard,
    required String note,
    required String leaveStartDate,
    required String leaveEndDate,
    required double leaveDaysCount,
    required LeaveRequestType leaveType,
    required List<dynamic> selectImageList,
    required List<LeaveDate> leaveDate,
    required List<DocumentResponseModel> leaveDocuments,
    required TextEditingController leaveTypeController,
  }) {
    final timezone = _commonRepository.getCompanyTimeZone();
    final dailyDurations = <DateTime, String>{};

    for (final leave in leaveDate) {
      final date = DateTime.parse(leave.date.toString()).convertUtcToZone(timezone, 'yyy-MM-dd HH:mm:ss.SSS');
      final durationType = leave.durationType;
      final option = LeaveOptions.values.firstWhere((e) => e.value == durationType, orElse: () => LeaveOptions.fullDay);
      dailyDurations[DateTime.parse(date)] = option.getLocalizedValue();
    }

    final hasHalfDay = (leaveDate).any((e) => e.durationType != 3);

    final startDate = DateTime.parse(args?.leaveDate?[0].date ?? '').toCompanyTimeZone(timezone);
    final endDate = DateTime.parse(
      args?.leaveDate?[(args?.leaveDate?.length ?? 1) - 1].date ?? '',
    ).toCompanyTimeZone(timezone);
    final days = calculateDaysBetween(startDate.toString(), endDate.toString());

    setStartDate(startDate, leaveTypeController: leaveTypeController, context: context);
    setEndDate(endDate, days.toDouble(), leaveTypeController: leaveTypeController, context: context);

    emit(
      state.copyWith(
        guard: ExtraInput.pure(guard),
        selectImageList: selectImageList,
        leaveDocuments: leaveDocuments,
        note: ExtraInput.pure(note),
        leaveDaysCount: leaveDaysCount,
        leaveType: ExtraInput.pure(leaveType.name),
        startDate: ExtraInput.pure(leaveStartDate),
        endDate: ExtraInput.pure(leaveEndDate),
        selectedIndex: hasHalfDay ? 1 : 0,
        dailyDurations: dailyDurations,
      ),
    );
  }

  Future<void> getAvailableLeaves({String? guardId}) async {
    try {
      final result = await processRequest(
        () => _leaveRepository.getAvailableLeaves(guardId: guardId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(leaveTypeData: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getGuardList() async {
    try {
      final result = await processRequest(
        () => _guardRepository.getGuardList(page: 1),
        loadingHandler: _loadingHandler.handleLoading,
      );
      emit(state.copyWith(guardList: result));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void setGuardControllerData() {
    emit(state.copyWith(guard: const ExtraInput.pure('Guard ID')));
  }

  void onLeaveTypeChanged(String value) {
    emit(state.copyWith(leaveType: ExtraInput.dirty(value)));
  }

  void initDailyDurations(DateTime start, DateTime end, BuildContext context) {
    final days = getDateRange(start, end);
    final defaultMap = {for (final day in days) day: LeaveOptions.fullDay.getLocalizedValue()};
    emit(state.copyWith(dailyDurations: defaultMap));
  }

  List<DateTime> getDateRange(DateTime start, DateTime end) {
    return List.generate(end.difference(start).inDays + 1, (i) => DateTime(start.year, start.month, start.day + i));
  }

  void updateDailyDuration(DateTime date, String value, {required TextEditingController leaveTypeController}) {
    final updated = Map<DateTime, String>.from(state.dailyDurations)..[date] = value;
    emit(state.copyWith(dailyDurations: updated));
    recalculateLeaveDaysCount(leaveTypeController: leaveTypeController);
  }

  void onNoteChanged(String value) {
    emit(state.copyWith(note: ExtraInput.dirty(value, maxLength: 300, atleastOneLetter: true)));
  }

  void onGuardChanged(String value) {
    emit(state.copyWith(guard: ExtraInput.dirty(value)));
    if (state.leaveType.value.isNotEmpty) {
      emit(state.copyWith(leaveType: const ExtraInput.dirty('')));
    }
    final guardId = state.guardList.firstWhere((e) => e.name == value).id;

    getAvailableLeaves(guardId: guardId);
  }

  void removeFile(int index) {
    final photoList = List<dynamic>.from(state.selectImageList);
    if (photoList[index] is String) {
      final removeList = List<dynamic>.from(state.removeSelectImageList);
      removeList.add(photoList[index]);
      emit(state.copyWith(removeSelectImageList: removeList.cast<String>()));
    }

    photoList.removeAt(index);
    emit(state.copyWith(selectImageList: photoList));
  }

  void addToFiles(List<dynamic> paths) {
    if (state.selectImageList.isNotEmpty) {
      emit(state.copyWith(selectImageList: List.from(state.selectImageList)..addAll(paths)));
    } else {
      emit(state.copyWith(selectImageList: paths));
    }
  }

  void setStartDate(
    DateTime date, {
    required TextEditingController leaveTypeController,
    required BuildContext context,
  }) {
    emit(state.copyWith(startDate: ExtraInput.dirty(date.toString())));

    if (state.endDate.value.isNotEmpty) {
      initDailyDurations(DateTime.parse(state.startDate.value), DateTime.parse(state.endDate.value), context);
    } else {
      initDailyDurations(DateTime.parse(state.startDate.value), date, context);
    }
    if (leaveTypeController.text.isNotEmpty || state.leaveType.value.isNotEmpty) {
      recalculateLeaveDaysCount(leaveTypeController: leaveTypeController);
    }
  }

  void setEndDate(
    DateTime date,
    double days, {
    required TextEditingController leaveTypeController,
    required BuildContext context,
  }) {
    emit(state.copyWith(endDate: ExtraInput.dirty(date.toString()), leaveDaysCount: days));
    initDailyDurations(DateTime.parse(state.startDate.value), date, context);
    if (leaveTypeController.text.isNotEmpty || state.leaveType.value.isNotEmpty) {
      recalculateLeaveDaysCount(leaveTypeController: leaveTypeController);
    }
  }

  void onSelectedIndexChanged(int value, BuildContext context) {
    double newLeaveDaysCount = state.leaveDaysCount;
    String fromHalfDay = state.fromCustomHalfDay;
    String toHalfDay = state.toCustomHalfDay;

    // Handle full day selection
    if (value == LeaveType.fullDay.value) {
      newLeaveDaysCount = calculateDaysBetween(state.startDate.value, state.endDate.value).toDouble();
      if (state.endDate.value.isNotEmpty) {
        initDailyDurations(DateTime.parse(state.startDate.value), DateTime.parse(state.endDate.value), context);
      }
    }

    // Always reset half-day options when changing leave type
    fromHalfDay = LeaveOptions.firstHalf.title;
    toHalfDay = LeaveOptions.secondHalf.title;

    emit(
      state.copyWith(
        selectedIndex: value,
        leaveDaysCount: newLeaveDaysCount,
        fromCustomHalfDay: fromHalfDay,
        toCustomHalfDay: toHalfDay,
      ),
    );
  }

  void recalculateLeaveDaysCount({required TextEditingController leaveTypeController}) {
    final count = state.dailyDurations.entries.fold<double>(0.0, (sum, entry) {
      final type = entry.value;
      if (type == LeaveOptions.fullDay.title) return sum + 1.0;
      if (type == LeaveOptions.firstHalf.title || type == LeaveOptions.secondHalf.title) return sum + 0.5;
      return sum;
    });

    ///clear the controller and the leave type if the leave days exceed the leave available
    final leaveType = state.leaveType.value;
    final remainingMap = {
      LeaveRequestType.paid.name: state.leaveTypeData?.remaining?.annualPaidLeave ?? 0,
      LeaveRequestType.compOff.name: state.leaveTypeData?.remaining?.annualCompOffsLeave ?? 0,
      LeaveRequestType.floater.name: state.leaveTypeData?.remaining?.annualFloaterLeave ?? 0,
    };

    final allowed = remainingMap[leaveType] ?? 0;

    if (leaveType.isNotEmpty && count > allowed && leaveType != LeaveRequestType.unpaid.name) {
      emit(state.copyWith(leaveType: const ExtraInput.dirty('')));
      leaveTypeController.clear();
    }

    emit(state.copyWith(leaveDaysCount: count));
  }

  Future<void> uploadLeaveDocuments(List<dynamic> paths, {bool isEdit = false}) async {
    try {
      final result = await processRequest(
        () => _userRepository.uploadMultipleFiles(files: paths, type: 'document'),
        loadingHandler: _loadingHandler.handleLoading,
      );

      if (result != null) {
        emit(state.copyWith(leaveDocument: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> submitEntry() async {
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (state.selectImageList.isNotEmpty) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      await uploadLeaveDocuments(uploadList);
    }

    final matchedLeaveType = LeaveRequestType.values.firstWhere((e) => e.getLocalizedValue() == state.leaveType.value);

    final leaveDate = convertMapToLeaveDates(state.dailyDurations);
    try {
      final result = await processRequest(
        () => _leaveRepository.applyLeave(
          leaveType: matchedLeaveType.value,
          leaveDate: leaveDate,
          reason: state.note.value.trim(),
          attachments: state.leaveDocument ?? [],
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> applyCompanyLeave() async {
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (state.selectImageList.isNotEmpty) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      await uploadLeaveDocuments(uploadList);
    }

    final matchedLeaveType = LeaveRequestType.values.firstWhere((e) => e.getLocalizedValue() == state.leaveType.value);

    final guardId = state.guardList.firstWhere((e) => e.name == state.guard.value).id;

    final leaveDate = convertMapToLeaveDates(state.dailyDurations);
    try {
      final result = await processRequest(
        () => _leaveRepository.applyLeave(
          guardId: guardId,
          leaveType: matchedLeaveType.value,
          leaveDate: leaveDate,
          reason: state.note.value.trim(),
          attachments: state.leaveDocument ?? [],
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  List<LeaveDate> convertMapToLeaveDates(Map<DateTime, String> map) {
    final timezone = _commonRepository.getCompanyTimeZone();
    return map.entries.map((entry) {
      final date = entry.key;
      final durationLabel = entry.value;

      final matchingOption = LeaveOptions.values.firstWhere(
        (e) => e.getLocalizedValue() == durationLabel,
        orElse: () => LeaveOptions.fullDay,
      );

      return LeaveDate(date: date.convertUtcToZone(timezone, 'yyyy-MM-dd'), durationType: matchingOption.value);
    }).toList();
  }

  void removeImagesIdListUpdate() {
    final removeSelectedIds = state.leaveDocuments
        .where((doc) => state.removeSelectImageList.contains(doc.fileUrl))
        .map((doc) => doc.id)
        .toList();

    emit(state.copyWith(removeSelectImageList: removeSelectedIds));
  }

  bool isLeaveDataEdited() {
    final timezone = _commonRepository.getCompanyTimeZone();
    final original = state.args;
    if (original == null) return false;

    bool changed(bool condition) {
      return condition;
    }

    final bool noteChanged = changed(original.reason != state.note.value);
    final bool leaveTypeChanged = changed(original.leaveType?.name != state.leaveType.value);
    final bool leaveDaysCountChanged = changed(original.totalDays != state.leaveDaysCount);
    final bool leaveStartChanged = changed(
      DateTime.parse(original.leaveDate?.first.date ?? '').convertUtcToZone(timezone, 'yyyy-MM-dd HH:mm:ss.SSS') !=
          state.startDate.value,
    );
    final bool leaveEndChanged = changed(
      DateTime.parse(original.leaveDate?.last.date ?? '').convertUtcToZone(timezone, 'yyyy-MM-dd HH:mm:ss.SSS') !=
          state.endDate.value,
    );

    final bool documentsChanged = changed(
      state.selectImageList.any((e) => e is! String) ||
          state.selectImageList.length != (original.documents?.length ?? 0),
    );

    return noteChanged ||
        leaveTypeChanged ||
        leaveDaysCountChanged ||
        leaveStartChanged ||
        leaveEndChanged ||
        documentsChanged;
  }

  Future<void> updateCompanyLeave() async {
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (isLeaveDataEdited()) {
      final matchedLeaveType = LeaveRequestType.values.firstWhere(
        (e) => e.getLocalizedValue() == state.leaveType.value,
      );

      final guardId = state.guardList.firstWhere((e) => e.name == state.guard.value).id;

      final leaveDate = convertMapToLeaveDates(state.dailyDurations);

      if (state.selectImageList.isNotEmpty) {
        final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
        if (uploadList.isNotEmpty) {
          await uploadLeaveDocuments(uploadList);
        }
      }

      if (state.removeSelectImageList.isNotEmpty) {
        removeImagesIdListUpdate();
      }

      try {
        final result = await processRequest(
          () => _leaveRepository.updateLeave(
            id: args?.id ?? '',
            guardId: guardId,
            leaveType: matchedLeaveType.value,
            leaveDate: leaveDate,
            reason: state.note.value.trim(),
            attachments: state.leaveDocument ?? [],
            removeAttachments: state.removeSelectImageList,
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (result != null) {
          emit(state.copyWith(status: const ProgressStatus.success(true)));
        }
      } catch (error, stackTrace) {
        emit(state.copyWith(status: ProgressStatus.failed(error)));
        handleError(error, stackTrace);
      }
    } else {
      emit(state.copyWith(status: const ProgressStatus.success(true)));
    }
  }

  void clearDates() {
    emit(state.copyWith(endDate: const ExtraInput.dirty(''), startDate: const ExtraInput.dirty('')));
  }
}
