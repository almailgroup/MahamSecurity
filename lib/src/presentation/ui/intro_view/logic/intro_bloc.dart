import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/resources/assets.dart';
import 'intro_event.dart';
import 'intro_state.dart';

base class IntroBloc extends BaseBloc<IntroEvent, IntroState> {
  IntroBloc() : super(const IntroState()) {
    on<SetIntroList>(_onSetIntroList);
    on<PageChanged>(_onPageChanged);
    on<SkippedPressed>(_onSkippedPressed);
  }

  FutureOr<void> _onSetIntroList(SetIntroList event, Emitter<IntroState> emit) {
    final list = [
      IntroModel(
        title: 'Your Smart Security Companion',
        subtitle: 'Stay connected, organized, and in control with powerful tools designed for today’s security personnel.',
        bgImage: AppImages.intro1,
      ),
      IntroModel(
        title: 'Track & Manage Your Duty',
        subtitle: 'Clock in and out with precision, manage your daily shifts, and maintain a flawless attendance record with real-time GPS.',
        bgImage: AppImages.intro2,
      ),
      IntroModel(
        title: 'Secure Every Entry',
        subtitle: 'Log and monitor visitor check-ins digitally. Keep detailed records with instant access and accountability.',
        bgImage: AppImages.intro3,
      ),
    ];
    emit(state.copyWith(introList: list));
  }

  FutureOr<void> _onPageChanged(PageChanged event, Emitter<IntroState> emit) {
    emit(state.copyWith(pageChange: event.index));
  }

  FutureOr<void> _onSkippedPressed(SkippedPressed event, Emitter<IntroState> emit) {
    emit(state.copyWith(isSkipped: true));
  }
}
