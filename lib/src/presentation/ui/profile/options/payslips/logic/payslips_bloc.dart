import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/logic/payslips_event.dart';

import 'payslips_state.dart';

base class PayslipsBloc extends BaseBloc<PayslipsEvent, PayslipsState> {
  PayslipsBloc() : super(const PayslipsState());
}
