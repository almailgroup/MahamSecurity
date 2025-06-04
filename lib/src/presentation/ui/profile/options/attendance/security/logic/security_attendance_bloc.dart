import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/logic/security_attendance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/logic/security_attendance_state.dart';

base class SecurityAttendanceBloc extends BaseBloc<SecurityAttendanceEvent, SecurityAttendanceState> {
  SecurityAttendanceBloc({required GuardRepository guardRepository, required LoadingHandler loadingHandler})
    : _guardRepository = guardRepository,
      _loadingHandler = loadingHandler,
      super(const SecurityAttendanceState()) {
    on<MonthsList>(_monthsList, transformer: droppable());
    on<ChangeMonthTab>(_changeMonthTab);
    on<GuardAttendanceEvent>(getGuardAttendance);
  }

  final GuardRepository _guardRepository;
  final LoadingHandler _loadingHandler;

  void _changeMonthTab(ChangeMonthTab event, Emitter<SecurityAttendanceState> emit) {
    emit(state.copyWith(selectMonthTab: event.tabIndex));
  }

  List<DateTime> getLast30Days({required DateTime dateTime}) {
    return List.generate(30, (index) {
      return dateTime.subtract(Duration(days: index));
    });
  }

  void _monthsList(SecurityAttendanceEvent event, Emitter<SecurityAttendanceState> emit) {
    final monthList = ['30 DAYS'];
    DateTime now = DateTime.now();
    for (int i = 1; i < 7; i++) {
      DateTime month = DateTime(now.year, now.month - i, 1);
      String formatted = DateFormat('MMM').format(month);

      monthList.add(formatted.toUpperCase());
    }
    emit(state.copyWith(monthsList: monthList));
  }

  Future<void> getGuardAttendance(GuardAttendanceEvent event, Emitter<SecurityAttendanceState> emit) async {
    emit(state.copyWith(isLoading: true));
    try {
      final result = await processRequest(
        () => _guardRepository.getGuardAttendance(fromDate: event.fromDate, toDate: event.toDate),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(isLoading: false));

        emit(state.copyWith(guardAttendanceList: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(isLoading: false));
    }
  }
}
