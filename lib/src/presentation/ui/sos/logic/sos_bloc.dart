import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_event.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_state.dart';

base class SosBloc extends BaseBloc<SosEvent, SosState> {
  SosBloc() : super(SosState());
}
