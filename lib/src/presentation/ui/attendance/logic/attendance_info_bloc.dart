import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';
import 'attendance_info_event.dart';
import 'attendance_info_state.dart';

base class AttendanceInfoBloc extends BaseBloc<AttendanceInfoEvent, AttendanceInfoState> {
  AttendanceInfoBloc({
    required GuardRepository guardRepository,
    required LoadingHandler loadingHandler,
    required this.id,
  }) : _guardRepository = guardRepository,
       // _loadingHandler = loadingHandler,
       super(AttendanceInfoState(args: AttendanceArgs(attendanceId: id))) {
    on<GuardAttendanceInfoEvent>(getGuardAttendance);
  }

  final GuardRepository _guardRepository;
  // final LoadingHandler _loadingHandler;
  final String id;

  Future<void> getGuardAttendance(GuardAttendanceInfoEvent event, Emitter<AttendanceInfoState> emit) async {
    emit(state.copyWith(isLoading: true));
    try {
      final result = await processRequest(
        () => _guardRepository.getOneGuardAttendance(attendanceId: state.args?.attendanceId),
        // loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(guardAttendanceInfoList: result));
        emit(state.copyWith(isLoading: false));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(isLoading: false));
      handleError(error, stackTrace);
    }
  }
}
