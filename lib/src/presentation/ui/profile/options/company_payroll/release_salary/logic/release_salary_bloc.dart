import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';

base class ReleaseSalaryBloc extends BaseBloc<ReleaseSalaryEvent, ReleaseSalaryState> {
  ReleaseSalaryBloc({required UserRepository userRepository, required LoadingHandler loadingHandler, this.args})
    : _userRepository = userRepository,
      _loadingHandler = loadingHandler,
      super(ReleaseSalaryState(args: args)) {
    on<GetMonthlyPayrollEvent>(getMonthlyPayroll);
  }

  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;
  final ReleaseSalaryArgs? args;

  Future<void> getMonthlyPayroll(GetMonthlyPayrollEvent event, Emitter<ReleaseSalaryState> emit) async {
    try {
      final result = await processRequest(
        () => _userRepository.monthlyPayrollSummary(
          guardId: args?.guardId,
          year: DateTime.now().year,
          month: DateTime.now().month,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(monthlyPayrollSummaryData: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
