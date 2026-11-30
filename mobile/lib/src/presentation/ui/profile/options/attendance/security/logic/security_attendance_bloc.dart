import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/logic/security_attendance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/logic/security_attendance_state.dart';

import '../../../../../../../localization/localization.dart';

base class SecurityAttendanceBloc extends BaseBloc<SecurityAttendanceEvent, SecurityAttendanceState> {
  SecurityAttendanceBloc({
    required GuardRepository guardRepository,
    required LoadingHandler loadingHandler,
    required LocalStorageService localStorageService,
  }) : _guardRepository = guardRepository,
       super(const SecurityAttendanceState()) {
    on<MonthsList>(_monthsList, transformer: droppable());
    on<ChangeMonthTab>(_changeMonthTab);
    on<GuardAttendanceEvent>(getGuardAttendance);
    on<ChangeYear>(yearOnChanged);
    on<MonthYearEvent>(monthYearSelected);
  }

  final GuardRepository _guardRepository;

  void _changeMonthTab(ChangeMonthTab event, Emitter<SecurityAttendanceState> emit) {
    emit(state.copyWith(selectMonthTab: event.tabIndex));
  }

  List<DateTime> getLast30Days({required DateTime dateTime}) {
    return List.generate(30, (index) {
      return dateTime.subtract(Duration(days: index));
    });
  }

  void _monthsList(MonthsList event, Emitter<SecurityAttendanceState> emit) {
    final monthList = [AppLocalizations.of(event.context).thirtyDays];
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

    final result = await processRequest(
      () => _guardRepository.getGuardAttendance(fromDate: event.fromDate, toDate: event.toDate),
      errorHandler: (error, stackTrace) => emit(state.copyWith(isLoading: false, error: error)),
    );
    if (result != null) {
      emit(state.copyWith(guardAttendanceList: result, isLoading: false));
    }
  }

  void yearOnChanged(ChangeYear event, Emitter<SecurityAttendanceState> emit) {
    emit(state.copyWith(selectedYear: event.value));
  }

  void monthYearSelected(MonthYearEvent event, Emitter<SecurityAttendanceState> emit) {
    emit(state.copyWith(selectedYear: DateTime.now().year.toString()));
  }
}
