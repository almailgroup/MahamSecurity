import 'package:security_saas/src/core/base/base_bloc.dart';
import 'attendance_info_event.dart';
import 'attendance_info_state.dart';

base class AttendanceInfoBloc extends BaseBloc<AttendanceInfoEvent, AttendanceInfoState> {
  AttendanceInfoBloc() : super(AttendanceInfoState());
}
