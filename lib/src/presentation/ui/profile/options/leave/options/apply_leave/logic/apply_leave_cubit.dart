import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/log.dart';

import 'apply_leave_state.dart';

base class LeaveCubit extends BaseCubit<LeaveState> {
  LeaveCubit({
    // required LeaveRepository visitorRepository,
    required LoadingHandler loadingHandler,
  }) : /*_visitorRepository = visitorRepository,*/
       _loadingHandler = loadingHandler,
       super(const LeaveState());

  // final LeaveRepository _visitorRepository;
  final LoadingHandler _loadingHandler;

  void onLeaveTypeChanged(String value) {
    emit(state.copyWith(leaveType: ExtraInput.dirty(value)));
  }

  void onNoteChanged(String value) {
    emit(state.copyWith(note: ExtraInput.dirty(value)));
  }

  void setDate({DateTime? startDate, DateTime? endDate}) {
    Log.debug('start Date >>>> ${startDate.toString()}');
    emit(state.copyWith(startDate: ExtraInput.dirty(startDate.toString()), endDate: ExtraInput.dirty(endDate.toString())));
  }
  void setStartDate(DateTime date) {
    emit(state.copyWith(startDate: ExtraInput.dirty(date.toString())));
  }

  void setEndDate(DateTime date) {
    emit(state.copyWith(endDate: ExtraInput.dirty(date.toString())));
  }

  Future<void> submitEntry() async {
    if (state.isNotValid) return;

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
