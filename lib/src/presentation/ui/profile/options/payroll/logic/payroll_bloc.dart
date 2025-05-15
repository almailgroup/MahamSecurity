import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payroll/logic/payroll_event.dart';

import 'payroll_state.dart';

base class PayrollBloc extends BaseBloc<PayrollEvent, PayrollState> {
  PayrollBloc() : super(const PayrollState());
}
