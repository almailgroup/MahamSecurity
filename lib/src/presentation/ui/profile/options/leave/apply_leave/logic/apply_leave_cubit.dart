import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/services/network/request/leave_request.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

import 'apply_leave_state.dart';

base class LeaveCubit extends BaseCubit<LeaveState> {
  LeaveCubit({
    required LoadingHandler loadingHandler,
    required UserRepository userRepository,
    required LeaveRepository leaveRepository,
    required GuardRepository guardRepository,
  }) : _userRepository = userRepository,
       _leaveRepository = leaveRepository,
       _loadingHandler = loadingHandler,
       _guardRepository = guardRepository,
       super(
         LeaveState(fromCustomHalfDay: LeaveOptions.firstHalf.title, toCustomHalfDay: LeaveOptions.secondHalf.title),
       );

  final UserRepository _userRepository;
  final LeaveRepository _leaveRepository;
  final GuardRepository _guardRepository;
  final LoadingHandler _loadingHandler;

  Future<void> getAvailableLeaves() async {
    try {
      final result = await processRequest(
        _leaveRepository.getAvailableLeaves,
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
      final result = await _guardRepository.getGuardList(page: 1);
      emit(state.copyWith(guardList: result));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void setGuardControllerData(){
    emit(state.copyWith(guard: const ExtraInput.pure('Guard ID')));
  }

  void onLeaveTypeChanged(String value) {
    emit(state.copyWith(leaveType: ExtraInput.dirty(value)));
  }

  void initDailyDurations(DateTime start, DateTime end) {
    final days = getDateRange(start, end);
    final defaultMap = {for (final day in days) day: LeaveOptions.fullDay.title};
    emit(state.copyWith(dailyDurations: defaultMap));
  }

  List<DateTime> getDateRange(DateTime start, DateTime end) {
    return List.generate(end.difference(start).inDays + 1, (i) => DateTime(start.year, start.month, start.day + i));
  }

  void updateDailyDuration(DateTime date, String value) {
    final updated = Map<DateTime, String>.from(state.dailyDurations)..[date] = value;
    emit(state.copyWith(dailyDurations: updated));
    recalculateLeaveDaysCount();
  }

  void onNoteChanged(String value) {
    emit(state.copyWith(note: ExtraInput.dirty(value)));
  }

  void onGuardChanged(String value) {
    emit(state.copyWith(guard: ExtraInput.dirty(value)));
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

  void setDate({DateTime? startDate, DateTime? endDate}) {
    emit(
      state.copyWith(startDate: ExtraInput.dirty(startDate.toString()), endDate: ExtraInput.dirty(endDate.toString())),
    );
  }

  void addToFiles(List<dynamic> paths) {
    if (state.selectImageList.isNotEmpty) {
      emit(state.copyWith(selectImageList: List.from(state.selectImageList)..addAll(paths)));
    } else {
      emit(state.copyWith(selectImageList: paths));
    }
  }

  void setStartDate(DateTime date) {
    emit(state.copyWith(startDate: ExtraInput.dirty(date.toString())));

    if (state.endDate.value.isNotEmpty) {
      initDailyDurations(DateTime.parse(state.startDate.value), DateTime.parse(state.endDate.value));
    } else {
      initDailyDurations(DateTime.parse(state.startDate.value), date);
    }
  }

  void setLeaveDaysCount(double days) {
    emit(state.copyWith(leaveDaysCount: days));
  }

  void setEndDate(DateTime date, double days) {
    emit(state.copyWith(endDate: ExtraInput.dirty(date.toString()), leaveDaysCount: days));
    initDailyDurations(DateTime.parse(state.startDate.value), date);
  }

  void onSelectedIndexChanged(int value) {
    double newLeaveDaysCount = state.leaveDaysCount;
    String fromHalfDay = state.fromCustomHalfDay;
    String toHalfDay = state.toCustomHalfDay;

    // Handle full day selection
    if (value == LeaveType.fullDay.value) {
      newLeaveDaysCount = calculateDaysBetween(state.startDate.value, state.endDate.value).toDouble();
    }
    // Handle custom day selection when count is 1
    else if (state.leaveDaysCount == 1 && value == LeaveType.custom.value) {
      newLeaveDaysCount = 0.5;
    }

    // Always reset half-day options when changing leave type
    fromHalfDay = LeaveOptions.firstHalf.title;
    toHalfDay = LeaveOptions.secondHalf.title;

    // Single state emission with all changes
    emit(
      state.copyWith(
        selectedIndex: value,
        leaveDaysCount: newLeaveDaysCount,
        fromCustomHalfDay: fromHalfDay,
        toCustomHalfDay: toHalfDay,
      ),
    );
  }

  void recalculateLeaveDaysCount() {
    final count = state.dailyDurations.entries.fold<double>(0.0, (sum, entry) {
      final type = entry.value;
      if (type == LeaveOptions.fullDay.title) return sum + 1.0;
      if (type == LeaveOptions.firstHalf.title || type == LeaveOptions.secondHalf.title) return sum + 0.5;
      return sum;
    });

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

    final matchedLeaveType = LeaveRequestType.values.firstWhere((e) => e.name == state.leaveType.value);

    final leaveDate = convertMapToLeaveDates(state.dailyDurations);
    try {
      final result = await processRequest(
        () => _leaveRepository.applyLeave(
          leaveType: matchedLeaveType.value,
          leaveDate: leaveDate,
          reason: state.note.value,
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

    final matchedLeaveType = LeaveRequestType.values.firstWhere((e) => e.name == state.leaveType.value);

    final guardId = state.guardList.firstWhere((e) => e.name == state.guard.value).id;

    final leaveDate = convertMapToLeaveDates(state.dailyDurations);
    try {
      final result = await processRequest(
        () => _leaveRepository.applyLeave(
          guardId: guardId,
          leaveType: matchedLeaveType.value,
          leaveDate: leaveDate,
          reason: state.note.value,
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
    return map.entries.map((entry) {
      final date = entry.key;
      final durationLabel = entry.value;

      final matchingOption = LeaveOptions.values.firstWhere(
        (e) => e.title == durationLabel,
        orElse: () => LeaveOptions.fullDay,
      );

      return LeaveDate(date: date, durationType: matchingOption.value);
    }).toList();
  }

  void clearEndDate() {
    emit(state.copyWith(endDate: const ExtraInput.dirty('')));
  }
}
