import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

import 'apply_leave_state.dart';

base class LeaveCubit extends BaseCubit<LeaveState> {
  LeaveCubit({
    // required LeaveRepository visitorRepository,
    required LoadingHandler loadingHandler,
    required UserRepository userRepository,
  }) : /*_visitorRepository = visitorRepository,*/
       _userRepository = userRepository,

       _loadingHandler = loadingHandler,
       super(
         LeaveState(
           fromCustomHalfDay: HalfLeaveOption.firstHalf.title,
           toCustomHalfDay: HalfLeaveOption.secondHalf.title,
         ),
       );

  // final LeaveRepository _visitorRepository;
  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;

  void onLeaveTypeChanged(String value) {
    emit(state.copyWith(leaveType: ExtraInput.dirty(value)));
  }

  void onNoteChanged(String value) {
    emit(state.copyWith(note: ExtraInput.dirty(value)));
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
  }

  void setLeaveDaysCount(double days) {
    emit(state.copyWith(leaveDaysCount: days));
  }

  void setEndDate(DateTime date, double days) {
    emit(state.copyWith(endDate: ExtraInput.dirty(date.toString()), leaveDaysCount: days));
  }

  /*void onSelectedIndexChanged(int value) {
    if (value == LeaveType.fullDay.value) {
      final days = calculateDaysBetween(state.startDate.value, state.endDate.value);
      emit(state.copyWith(leaveDaysCount: days.toDouble()));
    }
    if (state.leaveDaysCount == 1 && value == LeaveType.custom.value) {
      emit(state.copyWith(leaveDaysCount: 0.5));
    }
    emit(
      state.copyWith(
        selectedIndex: value,
        fromCustomHalfDay: HalfLeaveOption.firstHalf.title,
        toCustomHalfDay: HalfLeaveOption.secondHalf.title,
      ),
    );
  }*/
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
    fromHalfDay = HalfLeaveOption.firstHalf.title;
    toHalfDay = HalfLeaveOption.secondHalf.title;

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

  void onFromHalfDayChanged(String value) {
    if (state.fromCustomHalfDay == value) return;

    final bool isChangingToFirstHalf = value == HalfLeaveOption.firstHalf.title;
    final double daysAdjustment = isChangingToFirstHalf ? 0.5 : -0.5;

    // When changing to first half, check if we need to add 0.5 days
    if (isChangingToFirstHalf) {
      final days = calculateDaysBetween(state.startDate.value, state.endDate.value);
      if (state.leaveDaysCount < days) {
        emit(state.copyWith(fromCustomHalfDay: value, leaveDaysCount: state.leaveDaysCount + daysAdjustment));
        return;
      }
    } else {
      // When changing from first half, subtract 0.5 days
      emit(state.copyWith(fromCustomHalfDay: value, leaveDaysCount: state.leaveDaysCount + daysAdjustment));
      return;
    }

    // If we just need to update half day without count changes
    emit(state.copyWith(fromCustomHalfDay: value));
  }

  void onToHalfDayChanged(String value) {
    if (state.toCustomHalfDay == value) return;

    final bool isChangingToSecondHalf = value == HalfLeaveOption.secondHalf.title;
    final double daysAdjustment = isChangingToSecondHalf ? 0.5 : -0.5;

    // When changing to second half, check if we need to add 0.5 days
    if (isChangingToSecondHalf) {
      final days = calculateDaysBetween(state.startDate.value, state.endDate.value);
      if (state.leaveDaysCount < days) {
        emit(state.copyWith(toCustomHalfDay: value, leaveDaysCount: state.leaveDaysCount + daysAdjustment));
        return;
      }
    } else {
      // When changing from second half, subtract 0.5 days
      emit(state.copyWith(toCustomHalfDay: value, leaveDaysCount: state.leaveDaysCount + daysAdjustment));
      return;
    }

    // If we just need to update half day without count changes
    emit(state.copyWith(toCustomHalfDay: value));
  }

  Future<void> uploadLeaveDocuments(List<dynamic> paths, {bool isEdit = false}) async {
    // emit(state.copyWith(loadingStatus: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _userRepository.uploadMultipleFiles(files: paths, type: 'document'),
        loadingHandler: _loadingHandler.handleLoading,
      );

      if (result != null) {
        emit(state.copyWith(leaveDocument: result));
        // updateProfile(result.first.path);
      }
    } catch (error, stackTrace) {
      // emit(state.copyWith(loadingStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> submitEntry() async {
    if (state.isNotValid) return;
    if (state.selectImageList.isNotEmpty) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      await uploadLeaveDocuments(uploadList);
    }
    /* await handleLoading(
      handler: _loadingHandler,
      emit: emit,
      future: () async {
        final visitorData = LeaveData(

        );
        await _visitorRepository.submitLeave(visitorData);
        return visitorData;
      },
      onSuccess: (data) => state.copyWith(status: ProgressStatus.success(data)),
      onFailure: (e) => state.copyWith(status: ProgressStatus.failure(e)),
    );*/
  }
}
